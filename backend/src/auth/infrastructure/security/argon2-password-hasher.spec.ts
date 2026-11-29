import {
  describe,
  it,
  expect,
  beforeEach,
} from '@jest/globals';

import { Argon2PasswordHasher } from './argon2-password-hasher.js';

describe('Argon2PasswordHasher', () => {
  let passwordHasher: Argon2PasswordHasher;

  const password = 'QikDemoPassword123';

  beforeEach(() => {
    passwordHasher = new Argon2PasswordHasher();
  });

  it('debe generar un hash seguro de la contraseña', async () => {
    const hash = await passwordHasher.hash(password);

    expect(hash).not.toBe(password);
    expect(hash).toContain('$argon2id$');
  });

  it('debe verificar una contraseña correcta', async () => {
    const hash = await passwordHasher.hash(password);

    const result = await passwordHasher.verify(
      password,
      hash,
    );

    expect(result).toBe(true);
  });

  it('debe rechazar una contraseña incorrecta', async () => {
    const hash = await passwordHasher.hash(password);

    const result = await passwordHasher.verify(
      'incorrect-password',
      hash,
    );

    expect(result).toBe(false);
  });

  it('debe generar hashes diferentes para la misma contraseña', async () => {
    const firstHash = await passwordHasher.hash(password);
    const secondHash = await passwordHasher.hash(password);

    expect(firstHash).not.toBe(secondHash);
  });
});