import {
  describe,
  it,
  expect,
  beforeEach,
} from '@jest/globals';

import { HealthResolver } from './health.resolver.js';

describe('HealthResolver', () => {
  let resolver: HealthResolver;

  beforeEach(() => {
    resolver = new HealthResolver();
  });

  it('debe retornar el estado saludable de la API', () => {
    const result = resolver.health();

    expect(result).toBe('OK');
  });
});