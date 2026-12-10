import type { NextFunction, Request, Response } from 'express';
import type { GoogleAuthRequest } from '../../../shared/src/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { authenticateWithGoogle, getCurrentUserProfile } from '../services/authService.js';

export async function googleLoginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as GoogleAuthRequest;
    const authResult = await authenticateWithGoogle(body);
    res.status(200).json(authResult);
  } catch (error) {
    next(error);
  }
}

export async function getMeController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }
    const profile = await getCurrentUserProfile(req.user.userId);
    res.status(200).json(profile);
  } catch (error) {
    next(error);
  }
}
