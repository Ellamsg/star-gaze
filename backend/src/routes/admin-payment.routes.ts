import { Router } from "express";

import {
  listAdminPayments,
  resendAdminReceipt,
  syncAdminPayment,
} from "../controllers/admin-payment.controller";
import { asyncHandler } from "../lib/async-handler";
import { requireAuth, requirePermission } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  adminPaymentIdParam,
  adminPaymentsQuery,
} from "../validators/admin-payment.schema";

export const adminPaymentRouter = Router();

adminPaymentRouter.get(
  "/",
  requireAuth,
  requirePermission("payments:read"),
  validate({ query: adminPaymentsQuery }),
  asyncHandler(listAdminPayments)
);

adminPaymentRouter.post(
  "/:id/sync",
  requireAuth,
  requirePermission("payments:write"),
  validate({ params: adminPaymentIdParam }),
  asyncHandler(syncAdminPayment)
);

adminPaymentRouter.post(
  "/:id/resend-receipt",
  requireAuth,
  requirePermission("payments:write"),
  validate({ params: adminPaymentIdParam }),
  asyncHandler(resendAdminReceipt)
);
