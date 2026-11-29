import {
  describe,
  it,
  expect,
} from '@jest/globals';

import { User } from './user.entity.js';
import { InvalidUserError } from '../errors/invalid-user.error.js';

describe('User', () => {
  const validProps = {
    email: 'client@example.com',
    passwordHash: 'simulated-password-hash',
  };

  describe('Creación de usuarios', () => {
    it('debe crear un usuario válido', () => {
      const user = User.create(validProps);

      expect(user.id).toBeDefined();
      expect(user.email).toBe(validProps.email);
      expect(user.passwordHash).toBe(
        validProps.passwordHash,
      );
      expect(user.createdAt).toBeInstanceOf(Date);
    });

    it('debe generar identificadores únicos', () => {
      const first = User.create(validProps);
      const second = User.create(validProps);

      expect(first.id).not.toBe(second.id);
    });

    it('debe normalizar el correo electrónico', () => {
      const user = User.create({
        ...validProps,
        email: '  CLIENT@EXAMPLE.COM  ',
      });

      expect(user.email).toBe('client@example.com');
    });

    it.each([
      '',
      'invalid-email',
      'client@',
      '@example.com',
      'client @example.com',
    ])('debe rechazar el correo inválido "%s"', (email) => {
      expect(() =>
        User.create({
          ...validProps,
          email,
        }),
      ).toThrow(InvalidUserError);
    });

    it('debe rechazar un hash vacío', () => {
      expect(() =>
        User.create({
          ...validProps,
          passwordHash: '',
        }),
      ).toThrow(InvalidUserError);
    });

    it('debe rechazar un hash demasiado largo', () => {
      expect(() =>
        User.create({
          ...validProps,
          passwordHash: 'a'.repeat(256),
        }),
      ).toThrow(InvalidUserError);
    });
  });

  describe('Rehidratación de usuarios', () => {
    it('debe conservar la identidad y fecha originales', () => {
      const original = User.create(validProps);

      const restored = User.rehydrate({
        id: original.id,
        email: original.email,
        passwordHash: original.passwordHash,
        createdAt: original.createdAt,
      });

      expect(restored.id).toBe(original.id);
      expect(restored.email).toBe(original.email);
      expect(restored.passwordHash).toBe(
        original.passwordHash,
      );
      expect(restored.createdAt).toEqual(
        original.createdAt,
      );
    });

    it('debe proteger la fecha de modificaciones externas', () => {
      const user = User.create(validProps);

      const originalDate = user.createdAt;
      const exposedDate = user.createdAt;

      exposedDate.setFullYear(2000);

      expect(user.createdAt).toEqual(originalDate);
    });
  });
});