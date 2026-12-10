import type { NextFunction, Response } from 'express';
import type { UserSettings } from '../../../shared/src/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getUserSettings, updateUserSettings } from '../services/settingsService.js';

export async function getSettingsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const settings = await getUserSettings(req.user.userId);
    res.status(200).json(settings);
  } catch (error) {
    next(error);
  }
}

export async function updateSettingsController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const payload = req.body as UserSettings;
    const updated = await updateUserSettings(req.user.userId, payload);
    res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
}
