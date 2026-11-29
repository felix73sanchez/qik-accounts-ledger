import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

import {
  TOKEN_SERVICE,
  type TokenService,
} from '../../application/ports/token-service.port.js';
import type { GraphQLContext } from '../../../shared/infrastructure/graphql/types/graphql-context.type.js';

@Injectable()
export class GraphqlAuthGuard implements CanActivate {
  constructor(
    @Inject(TOKEN_SERVICE) private readonly tokenService: TokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const graphql =
      GqlExecutionContext.create(context).getContext<GraphQLContext>();
    const header = graphql.req.headers.authorization;
    const token = header?.match(/^Bearer +([^\s,]+)$/i)?.[1];

    if (!token) {
      throw new UnauthorizedException('Credenciales de acceso inválidas');
    }

    try {
      graphql.currentUser = await this.tokenService.verifyAccessToken(token);
    } catch {
      throw new UnauthorizedException('Credenciales de acceso inválidas');
    }

    return true;
  }
}
