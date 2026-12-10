import { Router } from 'express';
import {
  getSettingsController,
  updateSettingsController,
} from '../controllers/settingsController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { updateSettingsSchema } from '../validators/schemas.js';

export const settingsRoutes = Router();

settingsRoutes.use(requireAuth);

settingsRoutes.get('/', getSettingsController);
settingsRoutes.put('/', validateBody(updateSettingsSchema), updateSettingsController);
