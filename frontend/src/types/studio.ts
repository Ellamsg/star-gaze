import { studio } from "@/data/site";

/** Public studio profile returned by GET /api/studio. */
export type StudioSettings = {
  name: string;
  suffix: string | null;
  tagline: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagram: string | null;
  updatedAt: string;
};

/** Body sent to PUT /api/admin/studio. */
export type UpdateStudioSettingsPayload = Omit<StudioSettings, "updatedAt">;

/** Shown before the API responds, or if the studio API is unavailable. */
export const defaultStudioSettings: StudioSettings = {
  name: studio.name,
  suffix: studio.suffix,
  tagline: studio.tagline,
  address: studio.address,
  city: studio.city,
  phone: studio.phone,
  whatsapp: null,
  email: studio.email,
  instagram: studio.instagram,
  updatedAt: "",
};

/** "0801 234 5678" -> "08012345678" for wa.me links. */
export function whatsappHref(number: string | null): string | null {
  if (!number) return null;
  const digits = number.replace(/[^0-9]/g, "");
  return digits ? `https://wa.me/${digits}` : null;
}

/** Strip spaces and punctuation for tel: links while keeping the leading +. */
export function telHref(phone: string | null): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^0-9+]/g, "");
  return cleaned ? `tel:${cleaned}` : null;
}
