import type { NextFunction, Response } from 'express';
import type { GenerateReplyRequest } from '../../../shared/src/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  clearReplyHistory,
  generateEmailReply,
  getReplyHistory,
} from '../services/replyService.js';

export async function generateReplyController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const requestBody = req.body as GenerateReplyRequest;
    const result = await generateEmailReply({
      userId: req.user.userId,
      userName: req.user.name,
      userEmail: req.user.email,
      request: requestBody,
    });

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getReplyHistoryController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const limit = Number(req.query.limit) || 25;
    const history = await getReplyHistory(req.user.userId, limit);
    res.status(200).json(history);
  } catch (error) {
    next(error);
  }
}

export async function clearReplyHistoryController(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const result = await clearReplyHistory(req.user.userId);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
