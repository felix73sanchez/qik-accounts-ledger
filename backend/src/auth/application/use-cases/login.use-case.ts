import { Inject, Injectable } from '@nestjs/common';

import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../../users/domain/repositories/user.repository.js';

import {
  PASSWORD_HASHER,
  type PasswordHasher,
} from '../ports/password-hasher.port.js';

import {
  TOKEN_SERVICE,
  type TokenService,
} from '../ports/token-service.port.js';

import { InvalidCredentialsError } from '../errors/invalid-credentials.error.js';

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
}

@Injectable()
export class LoginUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepository,

    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasher,

    @Inject(TOKEN_SERVICE)
    private readonly tokenService: TokenService,
  ) {}

  async execute(input: LoginInput): Promise<LoginResult> {
    const email = input.email.trim().toLowerCase();

    // Recupera el usuario mediante su correo electrónico.
    const user =
      await this.userRepository.findByEmail(email);

    if (!user) {
      throw new InvalidCredentialsError();
    }

    // Comprueba que la contraseña sea correcta.
    const isValidPassword =
      await this.passwordHasher.verify(
        input.password,
        user.passwordHash,
      );

    if (!isValidPassword) {
      throw new InvalidCredentialsError();
    }

    // Genera el token únicamente cuando las credenciales son válidas.
    const accessToken =
      await this.tokenService.generateAccessToken(user.id);

    return {
      accessToken,
      tokenType: 'Bearer',
    };
  }
}