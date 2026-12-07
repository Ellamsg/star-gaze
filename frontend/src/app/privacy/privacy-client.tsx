"use client";

import { LegalList, LegalPage } from "@/components/legal-page";
import { useStudio } from "@/components/studio-provider";
import { telHref } from "@/types/studio";

export function PrivacyClient() {
  const studio = useStudio();
  const phone = telHref(studio.phone);

  return (
    <LegalPage
      eyebrow="Privacy policy"
      title="Your details, handled with care"
      intro="Booking with us takes a name, a phone number and an email address. This page explains exactly what we keep, why we keep it, and how you can ask us to change or delete it."
      updated="1 December 2026"
      sections={[
        {
          id: "who-we-are",
          heading: "Who we are",
          body: (
            <>
              <p>
                {studio.name} is a nails and lashes studio at {studio.address},{" "}
                {studio.city}. We run the booking system on this website and we
                are responsible for the personal details described here.
              </p>
              <p>
                For anything in this policy,{" "}
                {studio.email ? (
                  <>
                    contact us at{" "}
                    <a
                      href={`mailto:${studio.email}`}
                      className="text-pink underline-offset-4 hover:underline"
                    >
                      {studio.email}
                    </a>
                    {studio.phone && phone ? (
                      <>
                        {" "}
                        or call{" "}
                        <a
                          href={phone}
                          className="text-pink underline-offset-4 hover:underline"
                        >
                          {studio.phone}
                        </a>
                      </>
                    ) : null}
                    .
                  </>
                ) : studio.phone && phone ? (
                  <>
                    call{" "}
                    <a
                      href={phone}
                      className="text-pink underline-offset-4 hover:underline"
                    >
                      {studio.phone}
                    </a>
                    .
                  </>
                ) : (
                  "contact the studio."
                )}
              </p>
            </>
          ),
        },
        {
          id: "what-we-collect",
          heading: "What we collect",
          body: (
            <>
              <LegalList>
                <li>
                  <strong className="font-semibold text-cream">
                    Booking details:
                  </strong>{" "}
                  your name, phone number, email address, the treatments you
                  picked, the date and time, and any note you add for your
                  artist.
                </li>
                <li>
                  <strong className="font-semibold text-cream">
                    Payment details:
                  </strong>{" "}
                  the amount, currency, status and reference of a payment. We
                  never see or store your full card number — that is handled by
                  our payment provider.
                </li>
                <li>
                  <strong className="font-semibold text-cream">
                    Photos you choose to share:
                  </strong>{" "}
                  if you upload inspiration photos, we keep them with your
                  appointment so your artist can see the look you want.
                </li>
                <li>
                  <strong className="font-semibold text-cream">
                    Basic technical data:
                  </strong>{" "}
                  the kind of information any website receives when you visit,
                  such as your browser type and the pages you open, used to keep
                  the site working and secure.
                </li>
              </LegalList>
              <p>
                We do not ask you to create an account or a password, and we do
                not collect more than we need to hold and confirm your visit.
              </p>
            </>
          ),
        },
        {
          id: "how-we-use-it",
          heading: "How we use it",
          body: (
            <>
              <LegalList>
                <li>To create, hold and confirm your appointment.</li>
                <li>
                  To take payment for your visit and send a receipt or payment
                  confirmation.
                </li>
                <li>
                  To contact you about your booking — for example if a time
                  changes or we need to check a detail.
                </li>
                <li>
                  To keep the studio running smoothly: availability, records and
                  preventing duplicate or fraudulent bookings.
                </li>
                <li>
                  To answer questions, handle changes, and meet our legal and
                  accounting obligations.
                </li>
              </LegalList>
              <p>
                We only send marketing messages if you explicitly opt in. A
                booking confirmation is not marketing.
              </p>
            </>
          ),
        },
        {
          id: "payments",
          heading: "Payments",
          body: (
            <>
              <p>
                Online payments are processed by <strong>Bachs</strong>, a
                third-party payment provider. When you pay, your card details
                are entered in Bachs&rsquo; secure checkout and sent directly to
                Bachs — they never pass through our servers.
              </p>
              <p>
                We receive a payment reference and status so we can match the
                payment to your booking. Bachs handles card data under its own
                privacy policy and security standards.
              </p>
            </>
          ),
        },
        {
          id: "storage-and-security",
          heading: "Storage and security",
          body: (
            <>
              <p>
                Booking and payment records are stored in an encrypted,
                access-controlled database. Traffic to this site is encrypted in
                transit, and only the people who need a record to run the studio
                can see it.
              </p>
              <p>
                No system is perfect. If we ever become aware of a breach that
                affects your personal details, we will tell the people affected
                and the relevant authority as required by law.
              </p>
            </>
          ),
        },
        {
          id: "sharing",
          heading: "Who we share it with",
          body: (
            <>
              <p>
                We do not sell your personal details. We share only what is
                needed with:
              </p>
              <LegalList>
                <li>
                  <strong className="font-semibold text-cream">Bachs</strong>{" "}
                  to process your payment.
                </li>
                <li>
                  <strong className="font-semibold text-cream">Resend</strong>{" "}
                  to deliver your booking receipt email.
                </li>
                <li>
                  Our hosting and database providers, who store the site and
                  booking records on our behalf.
                </li>
                <li>
                  Professional advisers or authorities where the law requires it
                  or where it is necessary to protect the studio, our clients or
                  the public.
                </li>
              </LegalList>
              <p>
                Anyone who handles data for us is required to keep it
                confidential and use it only for the service they provide.
              </p>
            </>
          ),
        },
        {
          id: "browser-storage",
          heading: "Cookies and browser storage",
          body: (
            <>
              <p>
                We use the storage built into your browser to remember a booking
                while you pay. If you reload the page or lose connection after
                paying, that temporary copy lets us show your confirmation
                instead of starting over. It is kept for up to 24 hours and then
                ignored.
              </p>
              <p>
                We do not use advertising cookies or sell browsing data. Your
                browser settings let you clear this storage at any time.
              </p>
            </>
          ),
        },
        {
          id: "retention",
          heading: "How long we keep it",
          body: (
            <>
              <p>
                We keep booking and payment records for as long as we need them
                to run the studio, handle changes or disputes, and meet tax and
                accounting rules. When a record is no longer needed, we delete it
                or remove the details that identify you.
              </p>
              <p>
                Unpaid bookings that are not completed are released
                automatically, and their temporary payment attempt is closed.
              </p>
            </>
          ),
        },
        {
          id: "your-rights",
          heading: "Your choices and rights",
          body: (
            <>
              <p>
                You can ask us to show you the details we hold about you, correct
                something that is wrong, or delete details we no longer need to
                keep. You can also ask us to stop using your details for
                marketing.
              </p>
              <p>
                {studio.email ? (
                  <>
                    Email{" "}
                    <a
                      href={`mailto:${studio.email}`}
                      className="text-pink underline-offset-4 hover:underline"
                    >
                      {studio.email}
                    </a>{" "}
                    with your name and phone number
                  </>
                ) : studio.phone && phone ? (
                  <>
                    Call{" "}
                    <a
                      href={phone}
                      className="text-pink underline-offset-4 hover:underline"
                    >
                      {studio.phone}
                    </a>{" "}
                    with your name and phone number
                  </>
                ) : (
                  "Contact the studio with your name and phone number"
                )}{" "}
                and tell us what you would like us to do. We may need to confirm
                your identity before we act, and some records must be kept for
                legal or accounting reasons.
              </p>
              <p>
                If you are not happy with how we have handled your data, tell us
                first so we can put it right. You can also complain to the
                Nigeria Data Protection Commission.
              </p>
            </>
          ),
        },
        {
          id: "children",
          heading: "Children",
          body: (
            <p>
              Our booking service is meant for adults. If a minor is having a
              treatment, a parent or guardian should make and attend the booking.
              We do not knowingly collect details from children online without
              that involvement.
            </p>
          ),
        },
        {
          id: "changes",
          heading: "Changes to this policy",
          body: (
            <p>
              If the way we handle details changes, we will update this page and
              change the date at the top. The version published here is the one
              that applies when you use the site.
            </p>
          ),
        },
      ]}
    />
  );
}
