import { describe, expect, it } from '@jest/globals';
import { getIntrospectionQuery, getOperationAST, parse } from 'graphql';

import {
  analyzeOperation,
  LoginRateLimit,
} from './graphql-operation-policy.js';

function analyze(source: string, development = false) {
  const document = parse(source);
  const operation = getOperationAST(document);
  if (!operation) throw new Error('Falta una operación de prueba');
  return analyzeOperation(document, operation, development);
}

describe('Límites de operaciones GraphQL', () => {
  it('expande fragmentos y cuenta aliases de login como intentos distintos', () => {
    expect(
      analyze(
        'mutation { ...A b: login { accessToken } } fragment A on Mutation { a: login { tokenType } }',
      ).logins,
    ).toBe(2);
  });

  it('rechaza demasiados campos costosos o anidamiento excesivo', () => {
    const aliases = Array.from(
      { length: 12 },
      (_, i) => `q${i}: accounts { id }`,
    ).join(' ');
    expect(() => analyze(`{ ${aliases} }`)).toThrow(
      'La consulta GraphQL excede el límite permitido',
    );
    const deep = 'x { '.repeat(10) + 'leaf' + ' }'.repeat(10);
    expect(() => analyze(`{ ${deep} }`)).toThrow(
      'La consulta GraphQL excede el límite permitido',
    );
  });

  it('permite la consulta estándar de introspección de GraphiQL en desarrollo', () => {
    expect(analyze(getIntrospectionQuery(), true)).toEqual({ logins: 0 });
  });

  it('limita por origen, cuenta cada intento y vuelve a admitir al terminar la ventana', () => {
    const limiter = new LoginRateLimit(3, 60_000);
    expect(limiter.allow('origin-a', 2, 100)).toBe(true);
    expect(limiter.allow('origin-a', 2, 101)).toBe(false);
    expect(limiter.allow('origin-b', 3, 101)).toBe(true);
    expect(limiter.allow('origin-a', 3, 60_100)).toBe(true);
  });
});
