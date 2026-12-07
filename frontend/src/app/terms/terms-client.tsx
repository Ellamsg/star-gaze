"use client";

import { LegalList, LegalPage } from "@/components/legal-page";
import { useStudio } from "@/components/studio-provider";
import { telHref } from "@/types/studio";

export function TermsClient() {
  const studio = useStudio();
  const phone = telHref(studio.phone);

  return (
    <LegalPage
      eyebrow="Terms and conditions"
      title="The simple version of booking"
      intro="These terms apply when you book a treatment through this website. They are written to be read, not to hide anything. If something is not clear, contact the studio before you pay."
      updated="1 December 2026"
      sections={[
        {
          id: "booking",
          heading: "Booking a visit",
          body: (
            <>
              <p>
                You can book without an account. You give us your name, phone
                number and email address, pick your treatments and choose an
                available time. The details you see at checkout are the details
                we rely on, so check the date, time and treatments before you pay.
              </p>
              <p>
                A booking is confirmed only when we have received and matched
                your payment. A success message in the payment window is a good
                sign, but it is not the confirmation itself — the studio&rsquo;s
                records are. If anything goes wrong, we will contact you using
                the phone number you gave us.
              </p>
              <p>
                You must be 18 or older to book for yourself. A minor may be
                booked by a parent or guardian, who should attend the
                appointment.
              </p>
            </>
          ),
        },
        {
          id: "prices",
          heading: "Prices and payment",
          body: (
            <>
              <p>
                Prices are shown in Nigerian naira (₦) and include the treatments
                listed at checkout. The total you see is the total you pay for
                those treatments — there are no hidden booking fees.
              </p>
              <p>
                Payment is taken online at the time of booking through{" "}
                <strong>Bachs</strong>, our payment provider. We do not store
                your card details. If a payment cannot be completed, the booking
                is not confirmed and the slot is released.
              </p>
              <p>
                If you add treatments or change your service at the studio, the
                difference is payable on the day.
              </p>
            </>
          ),
        },
        {
          id: "holding-your-slot",
          heading: "Holding your slot",
          body: (
            <p>
              While you are paying, we hold your chosen slot for a short period
              (currently 30 minutes). If payment is not confirmed within that
              window, the slot is released automatically so someone else can
              book it. If that happens, start a new booking — your old payment
              attempt will not be reused.
            </p>
          ),
        },
        {
          id: "changes",
          heading: "Changing or cancelling",
          body: (
            <>
              <p>
                Plans change.{" "}
                {studio.phone && phone ? (
                  <>
                    Contact us as early as you can on{" "}
                    <a
                      href={phone}
                      className="text-pink underline-offset-4 hover:underline"
                    >
                      {studio.phone}
                    </a>
                    {studio.email ? (
                      <>
                        {" "}
                        or{" "}
                        <a
                          href={`mailto:${studio.email}`}
                          className="text-pink underline-offset-4 hover:underline"
                        >
                          {studio.email}
                        </a>
                      </>
                    ) : null}
                  </>
                ) : studio.email ? (
                  <>
                    Contact us as early as you can at{" "}
                    <a
                      href={`mailto:${studio.email}`}
                      className="text-pink underline-offset-4 hover:underline"
                    >
                      {studio.email}
                    </a>
                  </>
                ) : (
                  "Contact the studio as early as you can"
                )}{" "}
                and we will do our best to move your appointment.
              </p>
              <p>
                If you cancel with reasonable notice, we will refund what you
                paid or offer to move your booking. If you cancel very late or do
                not arrive, we may not be able to refund the payment because the
                time was held for you and could not be offered to anyone else.
              </p>
              <p>
                If we ever need to cancel or move your appointment, we will
                contact you and offer a new time or a full refund.
              </p>
            </>
          ),
        },
        {
          id: "late-arrivals",
          heading: "Arriving late",
          body: (
            <p>
              Call us if you are running late. We will always try to fit you in,
              but a late start may mean a shorter treatment or a new
              appointment, especially if another client is waiting. Arriving more
              than 15 minutes late may be treated as a missed appointment.
            </p>
          ),
        },
        {
          id: "health",
          heading: "Health, allergies and comfort",
          body: (
            <>
              <p>
                Tell us before your appointment about allergies, skin
                conditions, pregnancy, medication or anything else that might
                affect your treatment. We may ask you to do a patch test before
                certain lash or nail services, or decline a treatment if it is
                not safe for you.
              </p>
              <p>
                If you feel unwell on the day, please contact us rather than
                attending. We would rather move your visit than put you or our
                team at risk.
              </p>
            </>
          ),
        },
        {
          id: "our-work",
          heading: "Our work and your expectations",
          body: (
            <>
              <p>
                We will do our best to match the look you ask for. Nail and lash
                results can vary with your natural nails, lashes, skin tone,
                aftercare and how long you wear the set. Inspiration photos are a
                guide, not a guarantee of an exact copy.
              </p>
              <p>
                We will ask before photographing your finished set for our
                portfolio. You can say no, and you can ask us to remove a photo
                later.
              </p>
            </>
          ),
        },
        {
          id: "refunds",
          heading: "Refunds",
          body: (
            <>
              <p>
                If a treatment is not what you agreed, tell us before you leave
                the studio so we can put it right. We may offer a correction, a
                credit or a refund depending on what happened.
              </p>
              <p>
                Refunds are returned through the same payment method used for the
                original payment. Once we issue a refund, the time it takes to
                appear depends on your bank or card provider, not on us.
              </p>
              <p>
                Nothing in these terms removes any refund or consumer right you
                have under Nigerian law.
              </p>
            </>
          ),
        },
        {
          id: "website-use",
          heading: "Using this website",
          body: (
            <LegalList>
              <li>
                Use the site and booking system for genuine personal bookings,
                not to scrape, probe or disrupt it.
              </li>
              <li>
                Do not submit someone else&rsquo;s details without their
                permission.
              </li>
              <li>
                The studio name, text, photos and designs on this site belong to
                us or our licensors and may not be copied for commercial use.
              </li>
            </LegalList>
          ),
        },
        {
          id: "liability",
          heading: "Liability",
          body: (
            <>
              <p>
                We take care with our work and our website, but we cannot promise
                that the site will always be available or free of errors. If a
                technical problem affects your booking, contact us and we will
                sort it out.
              </p>
              <p>
                To the extent the law allows, we are not responsible for indirect
                losses or lost profits. Nothing in these terms limits liability
                that cannot legally be limited, including for death or personal
                injury caused by our negligence.
              </p>
            </>
          ),
        },
        {
          id: "law",
          heading: "Governing law",
          body: (
            <p>
              These terms are governed by the laws of the Federal Republic of
              Nigeria, and the courts of Lagos State have jurisdiction over any
              dispute. If any part of these terms is found to be unenforceable,
              the rest still applies.
            </p>
          ),
        },
        {
          id: "contact",
          heading: "Contact the studio",
          body: (
            <>
              <p>
                {[studio.name, studio.address, studio.city]
                  .filter(Boolean)
                  .join(", ")}
                .
              </p>
              <p>
                {studio.phone && phone ? (
                  <>
                    Phone:{" "}
                    <a
                      href={phone}
                      className="text-pink underline-offset-4 hover:underline"
                    >
                      {studio.phone}
                    </a>
                  </>
                ) : null}
                {studio.phone && phone && studio.email ? <br /> : null}
                {studio.email ? (
                  <>
                    Email:{" "}
                    <a
                      href={`mailto:${studio.email}`}
                      className="text-pink underline-offset-4 hover:underline"
                    >
                      {studio.email}
                    </a>
                  </>
                ) : null}
              </p>
              <p>
                See also our{" "}
                <a
                  href="/privacy"
                  className="text-pink underline-offset-4 hover:underline"
                >
                  privacy policy
                </a>
                .
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
