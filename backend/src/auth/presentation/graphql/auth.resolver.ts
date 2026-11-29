import { UnauthorizedException } from '@nestjs/common';
import { Args, Mutation, Resolver } from '@nestjs/graphql';

import { InvalidCredentialsError } from '../../application/errors/invalid-credentials.error.js';
import { LoginUseCase } from '../../application/use-cases/login.use-case.js';
import { AuthPayload } from './auth.payload.js';
import { LoginInput } from './login.input.js';

@Resolver()
export class AuthResolver {
  constructor(private readonly loginUseCase: LoginUseCase) {}

  @Mutation(() => AuthPayload)
  async login(@Args('input') input: LoginInput): Promise<AuthPayload> {
    try {
      const { accessToken, tokenType } = await this.loginUseCase.execute(input);
      return { accessToken, tokenType };
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        throw new UnauthorizedException(error.message);
      }
      throw error;
    }
  }
}
