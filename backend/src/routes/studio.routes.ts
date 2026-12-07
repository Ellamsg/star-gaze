import { Router } from "express";

import {
  getStudioSettings,
  updateStudioSettings,
} from "../controllers/studio.controller";
import { asyncHandler } from "../lib/async-handler";
import { requireAuth, requirePermission } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { updateStudioSettingsSchema } from "../validators/studio.schema";

/** Public studio profile — contact details shown on the booking pages. */
export const studioRouter = Router();

studioRouter.get("/", asyncHandler(getStudioSettings));

/** Admin-only edit route. */
export const adminStudioRouter = Router();

adminStudioRouter.put(
  "/",
  requireAuth,
  requirePermission("settings:write"),
  validate({ body: updateStudioSettingsSchema }),
  asyncHandler(updateStudioSettings)
);
