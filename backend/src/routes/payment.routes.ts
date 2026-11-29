import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  createCheckout,
  getPaymentStatus,
  handleBachsWebhook,
} from "../controllers/payment.controller";
import { asyncHandler } from "../lib/async-handler";
import { validate } from "../middleware/validate";
import {
  createCheckoutSchema,
  paymentStatusParams,
  paymentStatusQuery,
} from "../validators/payment.schema";

export const paymentRouter = Router();

const checkoutLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many payment attempts. Please wait a minute." },
});

paymentRouter.post(
  "/checkout",
  checkoutLimiter,
  validate({ body: createCheckoutSchema }),
  asyncHandler(createCheckout)
);

paymentRouter.get(
  "/status/:id",
  validate({ params: paymentStatusParams, query: paymentStatusQuery }),
  asyncHandler(getPaymentStatus)
);

/** Mounted before express.json() so the raw body survives for verification. */
export const webhookRouter = Router();

webhookRouter.post("/bachs", asyncHandler(handleBachsWebhook));
