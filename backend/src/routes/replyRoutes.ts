import { Router } from 'express';
import {
  clearReplyHistoryController,
  generateReplyController,
  getReplyHistoryController,
} from '../controllers/replyController.js';
import { requireAuth } from '../middleware/auth.js';
import { generateReplyRateLimiter } from '../middleware/rateLimit.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { generateReplySchema, historyQuerySchema } from '../validators/schemas.js';

export const replyRoutes = Router();

replyRoutes.use(requireAuth);

replyRoutes.post(
  '/generate',
  generateReplyRateLimiter,
  validateBody(generateReplySchema),
  generateReplyController,
);

replyRoutes.get('/history', validateQuery(historyQuerySchema), getReplyHistoryController);

replyRoutes.delete('/history', clearReplyHistoryController);
