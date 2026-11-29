import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import { User } from '../../../users/domain/entities/user.entity.js';

import type { UserRepository } from '../../../users/domain/repositories/user.repository.js';

import type { PasswordHasher } from '../ports/password-hasher.port.js';

import type { TokenService } from '../ports/token-service.port.js';

import { InvalidCredentialsError } from '../errors/invalid-credentials.error.js';

import { LoginUseCase } from './login.use-case.js';

describe('LoginUseCase', () => {
  let loginUseCase: LoginUseCase;
  let user: User;

  const userRepository = {
    findById: jest.fn<UserRepository['findById']>(),
    findByEmail: jest.fn<UserRepository['findByEmail']>(),
    save: jest.fn<UserRepository['save']>(),
  } satisfies UserRepository;

  const passwordHasher = {
    hash: jest.fn<PasswordHasher['hash']>(),
    verify: jest.fn<PasswordHasher['verify']>(),
  } satisfies PasswordHasher;

  const tokenService = {
    generateAccessToken:
      jest.fn<TokenService['generateAccessToken']>(),

    verifyAccessToken:
      jest.fn<TokenService['verifyAccessToken']>(),
  } satisfies TokenService;

  const input = {
    email: 'client@example.com',
    password: 'QikDemoPassword123',
  };

  beforeEach(() => {
    jest.resetAllMocks();

    user = User.create({
      email: input.email,
      passwordHash: 'simulated-password-hash',
    });

    loginUseCase = new LoginUseCase(
      userRepository,
      passwordHasher,
      tokenService,
    );
  });

  it('debe autenticar al usuario con credenciales válidas', async () => {
    userRepository.findByEmail.mockResolvedValue(user);

    passwordHasher.verify.mockResolvedValue(true);

    tokenService.generateAccessToken.mockResolvedValue(
      'simulated-jwt',
    );

    const result = await loginUseCase.execute(input);

    expect(result).toEqual({
      accessToken: 'simulated-jwt',
      tokenType: 'Bearer',
    });

    expect(
      passwordHasher.verify,
    ).toHaveBeenCalledWith(
      input.password,
      user.passwordHash,
    );

    expect(
      tokenService.generateAccessToken,
    ).toHaveBeenCalledWith(user.id);
  });

  it('debe rechazar las credenciales cuando el usuario no existe', async () => {
    userRepository.findByEmail.mockResolvedValue(null);

    await expect(
      loginUseCase.execute(input),
    ).rejects.toThrow(InvalidCredentialsError);

    expect(passwordHasher.verify).not.toHaveBeenCalled();

    expect(
      tokenService.generateAccessToken,
    ).not.toHaveBeenCalled();
  });

  it('debe rechazar una contraseña incorrecta', async () => {
    userRepository.findByEmail.mockResolvedValue(user);

    passwordHasher.verify.mockResolvedValue(false);

    await expect(
      loginUseCase.execute(input),
    ).rejects.toThrow(InvalidCredentialsError);

    expect(
      tokenService.generateAccessToken,
    ).not.toHaveBeenCalled();
  });

  it('debe normalizar el correo antes de buscar el usuario', async () => {
    userRepository.findByEmail.mockResolvedValue(user);

    passwordHasher.verify.mockResolvedValue(true);

    tokenService.generateAccessToken.mockResolvedValue(
      'simulated-jwt',
    );

    await loginUseCase.execute({
      ...input,
      email: ' CLIENT@EXAMPLE.COM ',
    });

    expect(
      userRepository.findByEmail,
    ).toHaveBeenCalledWith('client@example.com');
  });

  it('debe propagar los errores de infraestructura', async () => {
    userRepository.findByEmail.mockRejectedValue(
      new Error('Error de conexión'),
    );

    await expect(
      loginUseCase.execute(input),
    ).rejects.toThrow('Error de conexión');

    expect(
      tokenService.generateAccessToken,
    ).not.toHaveBeenCalled();
  });
});