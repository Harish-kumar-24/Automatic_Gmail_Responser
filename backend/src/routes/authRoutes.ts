import { Router } from 'express';
import { getMeController, googleLoginController } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { googleAuthSchema } from '../validators/schemas.js';

export const authRoutes = Router();

authRoutes.post(
  '/google',
  authRateLimiter,
  validateBody(googleAuthSchema),
  googleLoginController,
);

authRoutes.get('/me', requireAuth, getMeController);
