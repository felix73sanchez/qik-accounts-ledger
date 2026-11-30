import { getDefaultConfig } from 'expo/metro-config';

const config = getDefaultConfig(import.meta.dirname);

config.resolver.resolveRequest = (context, name, platform) => {
  // Evita el punto de entrada híbrido de tslib al renderizar web en Node.
  const isWebServer = platform === 'web' && context.customResolverOptions?.environment === 'node';
  const moduleName = isWebServer && name === 'tslib' ? 'tslib/tslib.es6.mjs' : name;
  return context.resolveRequest(context, moduleName, platform);
};

export default config;
