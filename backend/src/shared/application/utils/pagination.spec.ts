import {
  describe,
  it,
  expect,
} from '@jest/globals';

import {
  normalizePagination,
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
} from './pagination.js';

import { InvalidPaginationError } from '../errors/invalid-pagination.error.js';

describe('normalizePagination', () => {
  it('debe utilizar los valores predeterminados', () => {
    const result = normalizePagination({});

    expect(result).toEqual({
      page: DEFAULT_PAGE,
      limit: DEFAULT_LIMIT,
    });
  });

  it('debe conservar los parámetros proporcionados', () => {
    const result = normalizePagination({
      page: 3,
      limit: 50,
    });

    expect(result).toEqual({
      page: 3,
      limit: 50,
    });
  });

  it('debe utilizar el límite predeterminado cuando no se proporciona', () => {
    const result = normalizePagination({
      page: 2,
    });

    expect(result).toEqual({
      page: 2,
      limit: DEFAULT_LIMIT,
    });
  });

  it('debe utilizar la página predeterminada cuando no se proporciona', () => {
    const result = normalizePagination({
      limit: 10,
    });

    expect(result).toEqual({
      page: DEFAULT_PAGE,
      limit: 10,
    });
  });

  it('debe permitir el límite máximo', () => {
    const result = normalizePagination({
      limit: MAX_LIMIT,
    });

    expect(result.limit).toBe(MAX_LIMIT);
  });

  it('debe permitir el límite mínimo', () => {
    const result = normalizePagination({
      page: 1,
      limit: 1,
    });

    expect(result).toEqual({
      page: 1,
      limit: 1,
    });
  });

  it.each([
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
  ])('debe rechazar la página inválida %s', (page) => {
    expect(() =>
      normalizePagination({ page }),
    ).toThrow(InvalidPaginationError);
  });

  it.each([
    0,
    -1,
    1.5,
    101,
    NaN,
    Infinity,
  ])('debe rechazar el límite inválido %s', (limit) => {
    expect(() =>
      normalizePagination({ limit }),
    ).toThrow(InvalidPaginationError);
  });

  it('debe rechazar un desplazamiento superior al rango seguro', () => {
    expect(() =>
      normalizePagination({
        page: Number.MAX_SAFE_INTEGER,
        limit: MAX_LIMIT,
      }),
    ).toThrow(InvalidPaginationError);
  });
});