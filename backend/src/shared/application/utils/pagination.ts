import { InvalidPaginationError } from '../errors/invalid-pagination.error.js';

export interface PaginationInput {
  page?: number;
  limit?: number;
}

export interface PaginationOptions {
  page: number;
  limit: number;
}

export const DEFAULT_PAGE = 1;

export const DEFAULT_LIMIT = 20;

export const MAX_LIMIT = 100;

// Normaliza y valida los parámetros de paginación.
export function normalizePagination(
  input: PaginationInput,
): PaginationOptions {
  const page = input.page ?? DEFAULT_PAGE;

  const limit = input.limit ?? DEFAULT_LIMIT;

  if (
    !Number.isSafeInteger(page) ||
    page < 1
  ) {
    throw new InvalidPaginationError(
      'La página debe ser un número entero mayor o igual a uno',
    );
  }

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > MAX_LIMIT
  ) {
    throw new InvalidPaginationError(
      `El límite debe ser un número entero entre 1 y ${MAX_LIMIT}`,
    );
  }

  const offset = (page - 1) * limit;

  if (!Number.isSafeInteger(offset)) {
    throw new InvalidPaginationError(
      'El desplazamiento de la paginación no es válido',
    );
  }

  return {
    page,
    limit,
  };
}