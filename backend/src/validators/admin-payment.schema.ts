import { z } from "zod";

const dateKey = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date");

export const adminPaymentsQuery = z
  .object({
    search: z.string().trim().max(120).default(""),
    status: z
      .enum(["all", "open", "succeeded", "failed", "refunded", "review"])
      .default("all"),
    from: dateKey.optional(),
    to: dateKey.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    sort: z
      .enum(["date_desc", "date_asc", "amount_desc", "amount_asc"])
      .default("date_desc"),
  })
  .refine(
    (value) => !value.from || !value.to || value.from <= value.to,
    {
      message: "The start date must be before the end date",
      path: ["to"],
    }
  );

export const adminPaymentIdParam = z.object({
  id: z.string().trim().min(1),
});

export type AdminPaymentsQuery = z.infer<typeof adminPaymentsQuery>;
