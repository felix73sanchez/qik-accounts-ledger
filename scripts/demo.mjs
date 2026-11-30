import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv, parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const backend = fileURLToPath(new URL('../backend/', import.meta.url));
const frontend = fileURLToPath(new URL('../frontend/', import.meta.url));
const children = new Set();
let stopping = false;

function stop() {
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
}

process.once('SIGINT', stop);
process.once('SIGTERM', stop);

function run(label, command, args, cwd, env) {
  if (stopping) throw new Error('Demo interrumpida.');
  console.log(`\n==> ${label}`);
  const result = spawnSync(command, args, { cwd, env, stdio: 'inherit' });
  if (result.error || result.status !== 0) throw new Error(`Falló: ${label}.`);
}

function start(command, args, cwd, env) {
  const child = spawn(command, args, { cwd, env, stdio: 'inherit' });
  children.add(child);
  const done = new Promise((resolve) => {
    child.once('error', (error) => resolve({ error }));
    child.once('exit', (code) => resolve({ code }));
  }).finally(() => children.delete(child));
  return { child, done };
}

function checkPort(port, host) {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(new Error(`El puerto ${port} no está disponible. Detén el proceso que lo ocupa y vuelve a intentar.`)));
    probe.listen(port, host, () => probe.close(resolve));
  });
}

async function waitForHealth(origin, server) {
  const deadline = Date.now() + 30_000;
  while (!stopping && Date.now() < deadline) {
    if (server.exitCode !== null || server.signalCode !== null) break;
    try {
      const res = await fetch(`${origin}/health`, { signal: AbortSignal.timeout(1000) });
      if (res.ok && (await res.json()).status === 'ok') return;
    } catch {
      // El servidor todavía no está listo.
    }
    await delay(300);
  }
  throw new Error(`Nest no respondió en ${origin}/health.`);
}

async function main() {
  const { values } = parseArgs({ options: {
    help: { type: 'boolean', short: 'h' },
    web: { type: 'boolean' },
    host: { type: 'string' },
    mobile: { type: 'boolean' },
  } });
  if (values.help) {
    console.log([
      'npm run demo -- --web       Navegador en http://localhost:8081 (modo predeterminado)',
      'npm run demo -- --mobile    Expo Go por red local; inicia sesión primero en Expo',
      'Añade --host <IP> a --mobile si hay varias conexiones de red.',
    ].join('\n'));
    return;
  }

  if (values.web && values.mobile) throw new Error('Elige solo uno de los modos: --web o --mobile.');
  const mobile = values.mobile === true;
  if (!mobile && values.host) throw new Error('Usa --host solo con --mobile.');
  for (const [directory, entry] of [[backend, 'node_modules/@nestjs/cli/bin/nest.js'], [frontend, 'node_modules/expo/bin/cli']]) {
    if (!existsSync(directory + entry)) throw new Error('Faltan dependencias. Ejecuta npm --prefix backend ci y npm --prefix frontend ci.');
  }

  const addresses = Object.entries(networkInterfaces()).flatMap(([name, records]) =>
    (records ?? []).filter(({ family, internal }) => family === 'IPv4' && !internal)
      .map(({ address }) => ({ name, address })),
  );
  const candidates = addresses.filter(({ name }) => !/^(docker|br-|veth|virbr|tun|tailscale|wg)/.test(name));
  const host = mobile ? values.host ?? (candidates.length === 1 ? candidates[0].address : undefined) : 'localhost';
  if (mobile && (!host || !isIPv4(host) || !addresses.some(({ address }) => address === host))) {
    throw new Error('No se pudo elegir la IP de esta PC. Ejecuta npm run demo -- --mobile --host <IP-de-esta-PC>.');
  }

  const webPort = 8081;
  const path = `${root}.env`;
  if (!existsSync(path)) {
    const template = readFileSync(`${root}.env.example`, 'utf8');
    const generated = template
      .replace(/^DB_PASSWORD=.*$/m, `DB_PASSWORD=${randomBytes(16).toString('hex')}`)
      .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${randomBytes(32).toString('hex')}`)
      .replace(/^DEMO_USER_PASSWORD=.*$/m, `DEMO_USER_PASSWORD=${randomBytes(16).toString('hex')}`);
    writeFileSync(path, generated, { flag: 'wx', mode: 0o600 });
    console.log('Se creó .env con credenciales locales. No lo compartas.');
  }
  const config = parseEnv(readFileSync(path, 'utf8'));
  if (![config.DB_HOST, config.REDIS_HOST].every((value) => value === '127.0.0.1' || value === 'localhost') ||
      !config.DB_NAME || config.DB_NAME === 'qik_ledger_test') {
    throw new Error('La demo requiere PostgreSQL y Redis locales y una base distinta de qik_ledger_test.');
  }
  const port = Number(config.PORT ?? '3000');
  if (!Number.isInteger(port) || port < 1 || port > 65535 || port === webPort) throw new Error('PORT no es válido para esta demo.');
  for (const key of ['DB_PASSWORD', 'JWT_SECRET', 'DEMO_USER_EMAIL', 'DEMO_USER_PASSWORD']) {
    const value = config[key];
    if (!value || value.startsWith('replace_with_') || value === 'change_me') {
      throw new Error(`Completa ${key} en .env antes de arrancar.`);
    }
  }

  await checkPort(port, '::');
  await checkPort(webPort, '::');
  const cors = new Set((config.CORS_ALLOWED_ORIGINS ?? '').split(',').map((value) => value.trim()).filter(Boolean));
  if (!mobile) cors.add(`http://localhost:${webPort}`);
  const env = {
    ...process.env, ...config, NODE_ENV: 'development', PORT: String(port),
    CORS_ALLOWED_ORIGINS: [...cors].join(','),
  };
  const socket = ['/var/run/docker.sock', `/run/user/${process.getuid?.()}/docker.sock`].find(existsSync);
  if (!socket) throw new Error('No se encontró un socket local de Docker. Inicia Docker y vuelve a intentar.');

  run('Iniciar PostgreSQL y Redis', 'docker',
    ['--host', `unix://${socket}`, 'compose', 'up', '-d', '--wait', '--wait-timeout', '45', '--pull', 'never', 'postgres', 'redis'], root, env);
  run('Aplicar migraciones pendientes', 'npm', ['run', 'migration:run'], backend, env);
  run('Preparar el usuario de demostración y compilar Nest', 'npm', ['run', 'seed:user'], backend, env);

  const origin = `http://${host}:${port}`;
  const api = start(process.execPath, ['dist/main.js'], backend, env);
  await Promise.race([
    waitForHealth(origin, api.child),
    api.done.then(() => { throw new Error('Nest se cerró antes de estar listo.'); }),
  ]);
  console.log(`\nBackend listo: ${origin}/health`);
  console.log('Usa DEMO_USER_EMAIL y DEMO_USER_PASSWORD de .env. Ctrl+C detiene Nest y Expo; Docker queda activo.');
  const expoEnv = {
    ...process.env, EXPO_PUBLIC_GRAPHQL_URL: `${origin}/graphql`,
    ...(mobile ? { REACT_NATIVE_PACKAGER_HOSTNAME: host } : {}),
  };
  if (mobile) {
    delete expoEnv.EXPO_OFFLINE;
  } else {
    expoEnv.EXPO_OFFLINE = '1';
  }
  const expo = start(process.execPath, ['node_modules/expo/bin/cli', 'start',
    ...(mobile ? ['--go', '--lan'] : ['--web', '--localhost']), '--port', String(webPort)], frontend, expoEnv);
  const { name, result } = await Promise.race([
    api.done.then((result) => ({ name: 'Nest', result })),
    expo.done.then((result) => ({ name: 'Expo', result })),
  ]);
  if (!stopping && !(name === 'Expo' && result.code === 0)) {
    throw new Error(result.error?.message ?? `${name} se cerró (código ${result.code}).`);
  }
}

try {
  await main();
} catch (error) {
  if (!stopping) {
    console.error(error.message);
    process.exitCode = 1;
  }
} finally {
  stop();
}
