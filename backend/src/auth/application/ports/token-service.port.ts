export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');

export interface AuthenticatedUser {
  userId: string;
}

export interface TokenService {
  generateAccessToken(userId: string): Promise<string>;

  verifyAccessToken(
    token: string,
  ): Promise<AuthenticatedUser>;
}