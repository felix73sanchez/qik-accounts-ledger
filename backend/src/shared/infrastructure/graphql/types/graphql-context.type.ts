import type { Request, Response } from 'express';
import type { AuthenticatedUser } from '../../../../auth/application/ports/token-service.port.js';

export interface GraphQLContext {
  req: Request;
  res: Response;
  currentUser?: AuthenticatedUser;
}
