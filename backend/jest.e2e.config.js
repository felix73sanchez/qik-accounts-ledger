import baseConfig from './jest.config.js';

export default {
  ...baseConfig,

  testRegex: '.*\\.e2e-spec\\.ts$',

  testTimeout: 30000,

  maxWorkers: 1,
};