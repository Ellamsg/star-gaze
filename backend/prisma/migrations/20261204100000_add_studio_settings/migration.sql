-- Studio profile edited from the admin settings page and read by the public site.
CREATE TABLE "studio_settings" (
  "id" VARCHAR(20) NOT NULL DEFAULT 'default',
  "name" VARCHAR(120) NOT NULL,
  "suffix" VARCHAR(160),
  "tagline" TEXT,
  "address" VARCHAR(240),
  "city" VARCHAR(120),
  "phone" VARCHAR(40),
  "whatsapp" VARCHAR(40),
  "email" VARCHAR(320),
  "instagram" VARCHAR(240),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "studio_settings_pkey" PRIMARY KEY ("id")
);

-- Seed with the values the site used before this table existed, so nothing
-- changes until the owner edits them.
INSERT INTO "studio_settings" (
  "id", "name", "suffix", "tagline", "address", "city", "phone",
  "whatsapp", "email", "instagram", "updatedAt"
) VALUES (
  'default',
  'Stargaze',
  'Nails and lashes studio',
  'Nails and lashes, booked in one minute. No account, no stress.',
  '14 Arden Lane, Studio 3',
  'Lekki, Lagos',
  '+234 801 234 5678',
  '+234 801 234 5678',
  'hello@petalandlash.studio',
  'https://instagram.com',
  CURRENT_TIMESTAMP
);
