import assert from 'node:assert/strict';
import { test } from 'node:test';

import config from '../metro.config.js';

test('Limita la resolución de tslib al servidor web', () => {
  for (const [platform, environment, name, expected] of [
    ['web', 'node', 'tslib', 'tslib/tslib.es6.mjs'],
    ['web', 'client', 'tslib', 'tslib'],
    ['ios', 'node', 'tslib', 'tslib'],
    ['android', 'node', 'tslib', 'tslib'],
    ['web', 'node', 'graphql', 'graphql'],
    ['web', undefined, 'tslib', 'tslib'],
  ]) {
    const context = {
      customResolverOptions: { environment },
      resolveRequest: (_context, moduleName) => moduleName,
    };
    assert.equal(config.resolver.resolveRequest(context, name, platform), expected);
  }
});
