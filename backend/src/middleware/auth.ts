import type { NextFunction, Request, Response } from 'express';
import { verifyJwtToken } from '../services/authService.js';
import { AppError } from './errorHandler.js';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  name: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header.'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new AppError(401, 'UNAUTHORIZED', 'Bearer token is empty.'));
    return;
  }

  try {
    const payload = verifyJwtToken(token);
    req.user = {
      userId: payload.sub,
      email: payload.email,
      name: payload.name,
    };
    next();
  } catch {
    next(new AppError(401, 'INVALID_TOKEN', 'Session token is invalid or expired.'));
  }
}
