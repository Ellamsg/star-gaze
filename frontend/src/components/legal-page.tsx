import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export type LegalSection = {
  id: string;
  heading: string;
  body: ReactNode;
};

type LegalPageProps = {
  eyebrow: string;
  title: string;
  intro: string;
  updated: string;
  sections: LegalSection[];
};

/**
 * Shared shell for the privacy policy and terms pages.
 * Both pages use the same dark marketing theme as the rest of the site.
 */
export function LegalPage({
  eyebrow,
  title,
  intro,
  updated,
  sections,
}: LegalPageProps) {
  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-hairline bg-[radial-gradient(90%_140%_at_15%_0%,#3a272d_0%,#201618_62%)]">
          <div className="mx-auto w-full max-w-[1100px] px-5 pb-14 pt-14 sm:px-8 sm:pb-16 sm:pt-20">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-pink">
              {eyebrow}
            </p>
            <h1 className="mt-4 max-w-3xl font-display text-[clamp(2.5rem,6vw,4.5rem)] uppercase leading-[0.95] text-cream">
              {title}
            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-cream/75">
              {intro}
            </p>
            <p className="mt-6 text-[12px] uppercase tracking-[0.14em] text-muted">
              Last updated {updated}
            </p>
          </div>
        </section>

        <div className="mx-auto grid w-full max-w-[1100px] gap-10 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-[210px_1fr] md:gap-14">
          <nav aria-label="On this page" className="md:sticky md:top-28 md:self-start">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
              On this page
            </p>
            <ul className="mt-4 flex flex-col gap-2.5 text-[13px]">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex gap-3 text-cream/70 underline-offset-4 transition-colors hover:text-pink hover:underline"
                  >
                    <span className="tabular-nums text-muted">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {section.heading}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-10">
            {sections.map((section, index) => (
              <section key={section.id} id={section.id}>
                <h2 className="flex items-baseline gap-3 font-display text-[22px] uppercase leading-none text-cream sm:text-[26px]">
                  <span className="text-[13px] tracking-[0.12em] text-pink">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {section.heading}
                </h2>
                <div className="mt-4 flex flex-col gap-3 text-[15px] leading-relaxed text-cream/75">
                  {section.body}
                </div>
              </section>
            ))}

            <div className="rounded-2xl border border-hairline bg-surface/70 p-6 sm:p-7">
              <p className="font-serif text-[19px] italic leading-snug text-cream/85">
                Questions about this page? Call the studio or email us — a real
                person will answer.
              </p>
              <p className="mt-3 text-[13px] text-cream/60">
                This summary is written for our booking flow. If anything here
                is unclear, ask us before you book and we will walk you through
                it.
              </p>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-pink/70">{children}</ul>
  );
}
