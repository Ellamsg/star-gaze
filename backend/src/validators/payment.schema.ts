import { z } from "zod";

export const createCheckoutSchema = z.object({
  appointmentId: z.string().trim().min(1),
  manageToken: z.string().trim().min(10),
  idempotencyKey: z.string().uuid("Use a UUID for the idempotency key"),
});

export const paymentStatusParams = z.object({
  id: z.string().trim().min(1),
});

export const paymentStatusQuery = z.object({
  token: z.string().trim().min(10),
});

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;
