import type { Request, Response } from "express";

import { prisma } from "../lib/prisma";
import type { UpdateStudioSettingsInput } from "../validators/studio.schema";

const SETTINGS_ID = "default";

/**
 * Values used only if the row is missing (for example a fresh database where
 * the migration seed was skipped). The migration normally creates it.
 */
const FALLBACK_SETTINGS = {
  name: "Stargaze",
  suffix: "Nails and lashes studio",
  tagline: "Nails and lashes, booked in one minute. No account, no stress.",
  address: "14 Arden Lane, Studio 3",
  city: "Lekki, Lagos",
  phone: "+234 801 234 5678",
  whatsapp: "+234 801 234 5678",
  email: "hello@petalandlash.studio",
  instagram: "https://instagram.com",
};

/** "@stargaze" or "stargaze" -> "https://instagram.com/stargaze". */
function normalizeInstagram(value: string | null): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;

  if (/^(www\.)?instagram\.com\//i.test(value)) {
    return `https://${value.replace(/^www\./i, "")}`;
  }

  const handle = value.replace(/^@/, "").trim();
  return handle ? `https://instagram.com/${handle}` : null;
}

function studioDto(settings: {
  name: string;
  suffix: string | null;
  tagline: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagram: string | null;
  updatedAt: Date;
}) {
  return {
    name: settings.name,
    suffix: settings.suffix,
    tagline: settings.tagline,
    address: settings.address,
    city: settings.city,
    phone: settings.phone,
    whatsapp: settings.whatsapp,
    email: settings.email,
    instagram: settings.instagram,
    updatedAt: settings.updatedAt.toISOString(),
  };
}

async function readSettings() {
  return prisma.studioSettings.upsert({
    where: { id: SETTINGS_ID },
    update: {},
    create: { id: SETTINGS_ID, ...FALLBACK_SETTINGS },
  });
}

/* ----------------------- GET /api/studio (public) ----------------------- */

export async function getStudioSettings(
  _req: Request,
  res: Response
): Promise<void> {
  const settings = await readSettings();
  res.json({ data: studioDto(settings) });
}

/* ------------------- PUT /api/admin/studio (admin only) ------------------ */

export async function updateStudioSettings(
  req: Request,
  res: Response
): Promise<void> {
  const input = req.body as UpdateStudioSettingsInput;

  const data = {
    name: input.name,
    suffix: input.suffix,
    tagline: input.tagline,
    address: input.address,
    city: input.city,
    phone: input.phone,
    whatsapp: input.whatsapp,
    email: input.email,
    instagram: normalizeInstagram(input.instagram),
  };

  const settings = await prisma.studioSettings.upsert({
    where: { id: SETTINGS_ID },
    update: data,
    create: { id: SETTINGS_ID, ...data },
  });

  res.json({ data: studioDto(settings) });
}
