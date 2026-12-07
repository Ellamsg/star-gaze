"use client";

import { useStudio } from "@/components/studio-provider";
import { telHref, whatsappHref } from "@/types/studio";

/**
 * Contact strip on /booking, driven by the same studio settings the admin
 * edits. Hidden entirely when no contact details are configured.
 */
export function BookingContact() {
  const studio = useStudio();
  const phone = telHref(studio.phone);
  const whatsapp = whatsappHref(studio.whatsapp);

  if (!studio.phone && !studio.whatsapp && !studio.email && !studio.address) {
    return null;
  }

  return (
    <section className="mx-auto w-full max-w-[760px] px-5 pb-16 sm:px-8">
      <div className="rounded-3xl border border-white/8 bg-surface/60 px-5 py-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
          Questions before booking?
        </p>
        <p className="mt-1 text-[14px] text-cream">
          Reach {studio.name} directly.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {studio.phone && phone ? (
            <a
              href={phone}
              className="inline-flex h-9 items-center rounded-full border border-white/15 px-4 text-[13px] text-cream transition hover:border-pink/50 hover:text-pink"
            >
              Call {studio.phone}
            </a>
          ) : null}
          {studio.whatsapp && whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center rounded-full border border-white/15 px-4 text-[13px] text-cream transition hover:border-pink/50 hover:text-pink"
            >
              WhatsApp
            </a>
          ) : null}
          {studio.email ? (
            <a
              href={`mailto:${studio.email}`}
              className="inline-flex h-9 max-w-full items-center rounded-full border border-white/15 px-4 text-[13px] text-cream transition hover:border-pink/50 hover:text-pink"
            >
              <span className="truncate">Email us</span>
            </a>
          ) : null}
          {studio.instagram ? (
            <a
              href={studio.instagram}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center rounded-full border border-white/15 px-4 text-[13px] text-cream transition hover:border-pink/50 hover:text-pink"
            >
              Instagram
            </a>
          ) : null}
        </div>

        {studio.address || studio.city ? (
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            {studio.address}
            {studio.address && studio.city ? ", " : null}
            {studio.city}
          </p>
        ) : null}
      </div>
    </section>
  );
}
