import baseConfig from './jest.config.js';

export default {
  ...baseConfig,

  testRegex: '.*\\.integration-spec\\.ts$',

  testTimeout: 30000,

  maxWorkers: 1,
};