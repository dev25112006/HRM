import type { Request } from 'express';
import { JwtPayload } from './crypto';

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}
