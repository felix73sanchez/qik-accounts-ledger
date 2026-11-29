import {
  createParamDecorator,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

import type { AuthenticatedUser } from '../../application/ports/token-service.port.js';
import type { GraphQLContext } from '../../../shared/infrastructure/graphql/types/graphql-context.type.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const { currentUser } =
      GqlExecutionContext.create(context).getContext<GraphQLContext>();
    if (!currentUser) {
      throw new UnauthorizedException('Credenciales de acceso inválidas');
    }
    return currentUser;
  },
);
