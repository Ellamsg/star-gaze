import { z } from "zod";

/** Empty optional fields are stored as NULL, not "". */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer`)
    .nullable()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

const optionalEmail = z
  .string()
  .trim()
  .max(320)
  .nullable()
  .optional()
  .refine(
    (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    "Enter a valid email address"
  )
  .transform((value) => (value && value.length > 0 ? value : null));

export const updateStudioSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Studio name is required")
    .max(120, "Use 120 characters or fewer"),
  suffix: optionalText(160),
  tagline: optionalText(2000),
  address: optionalText(240),
  city: optionalText(120),
  phone: optionalText(40),
  whatsapp: optionalText(40),
  email: optionalEmail,
  instagram: optionalText(240),
});

export type UpdateStudioSettingsInput = z.infer<
  typeof updateStudioSettingsSchema
>;
