import Link from "next/link";

import { Spinner } from "@/components/spinner";
import { useStudio } from "@/components/studio-provider";
import { formatNaira } from "@/data/site";
import {
  formatInstantDay,
  formatInstantTime,
  STUDIO_TIMEZONE,
} from "@/lib/date";
import type { BookedService } from "@/types/appointment";
import type { DayOption } from "@/types/booking";
import {
  paymentStatusLabels,
  type PaymentStatus,
  type PaymentSummary,
} from "@/types/payment";
import { telHref, whatsappHref } from "@/types/studio";

import { PriceBreakdown } from "./price-breakdown";
import { pillGhost, pillPink } from "./ui";

type BookingConfirmationProps = {
  reference: string;
  services: BookedService[];
  day: DayOption;
  time: string;
  /** When the booking was made, as an ISO instant. */
  createdAt: string;
  name: string;
  phone: string;
  note: string;
  photoName: string | null;
  total: number;
  paymentStatus: PaymentStatus;
  payment: PaymentSummary | null;
  paidAt: string | null;
  /** A checkout request is in flight. */
  paying: boolean;
  /** The overlay reported success; we are waiting for the webhook/status API. */
  confirming: boolean;
  /** The first status request after a reload is still running. */
  checking: boolean;
  payError: string | null;
  onPay: () => void;
  onBookAnother: () => void;
};

function DetailRow({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-white/8 py-4">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
        {label}
      </dt>
      <dd className="text-right text-[14px] leading-snug text-cream">
        {value}
        {sub ? (
          <span className="block text-[13px] text-muted">{sub}</span>
        ) : null}
      </dd>
    </div>
  );
}

function statusCopy(
  status: PaymentStatus,
  firstName: string,
  confirming: boolean
): { eyebrow: string; title: string; body: string } {
  if (confirming) {
    return {
      eyebrow: "Payment received",
      title: "Confirming your payment…",
      body: "This usually takes a few seconds. Keep this page open — the booking updates automatically as soon as the payment is confirmed.",
    };
  }

  switch (status) {
    case "PAID":
      return {
        eyebrow: "Confirmed",
        title: `You're booked, ${firstName}.`,
        body: "Paid in full. Your slot is locked in — we'll see you at the studio.",
      };
    case "PENDING":
      return {
        eyebrow: "Slot held",
        title: `You're booked, ${firstName}.`,
        body: "We're waiting for the payment to finish. If the payment window is still open, complete it there — this page updates automatically.",
      };
    case "FAILED":
      return {
        eyebrow: "Payment failed",
        title: `Your slot is still held, ${firstName}.`,
        body: "That payment didn't go through. Try again with another card, or call the studio if it keeps failing.",
      };
    case "EXPIRED":
      return {
        eyebrow: "Checkout expired",
        title: `Your slot is still held, ${firstName}.`,
        body: "The payment window timed out before it was completed. Start a new payment attempt to keep this booking.",
      };
    case "UNDERPAID":
      return {
        eyebrow: "Payment needs review",
        title: "We received part of the total.",
        body: "The amount received was less than the booking total. Please contact the studio so we can sort out the balance before your visit.",
      };
    case "CANCELLED":
      return {
        eyebrow: "Payment cancelled",
        title: `Your slot is still held, ${firstName}.`,
        body: "The payment was cancelled. You can start a new payment attempt while the slot is still held.",
      };
    case "REFUNDED":
      return {
        eyebrow: "Refunded",
        title: "This payment was refunded.",
        body: "Contact the studio if you have any questions about this booking.",
      };
    default:
      return {
        eyebrow: "Slot held",
        title: `You're booked, ${firstName}.`,
        body: "Your slot is held. Complete the payment to confirm it.",
      };
  }
}

export function BookingConfirmation({
  reference,
  services,
  day,
  time,
  createdAt,
  name,
  phone,
  note,
  photoName,
  total,
  paymentStatus,
  payment,
  paidAt,
  paying,
  confirming,
  checking,
  payError,
  onPay,
  onBookAnother,
}: BookingConfirmationProps) {
  const studio = useStudio();
  const phoneHref = telHref(studio.phone);
  const whatsapp = whatsappHref(studio.whatsapp);
  const firstName = name.trim().split(/\s+/)[0] || "there";
  const paid = paymentStatus === "PAID";
  const needsPayment = paymentStatus === "UNPAID" || paymentStatus === "PENDING";
  const canRetry =
    paymentStatus === "FAILED" ||
    paymentStatus === "EXPIRED" ||
    paymentStatus === "CANCELLED";
  const canPay = (needsPayment || canRetry) && !confirming && !checking;
  const showSpinner = checking || confirming;
  const copy = statusCopy(paymentStatus, firstName, confirming);

  const statusTone = paid
    ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
    : needsPayment
      ? "border-amber-400/30 bg-amber-500/10 text-amber-200"
      : "border-rose-400/25 bg-rose-500/10 text-rose-200";

  return (
    <section className="mx-auto w-full max-w-[760px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-serif text-[16px] italic text-pink">
          {copy.eyebrow}
        </p>
        <span
          className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] ${statusTone}`}
        >
          {paymentStatusLabels[paymentStatus]}
        </span>
      </div>

      <h1 className="mt-2 font-display text-[clamp(2.5rem,7vw,4rem)] uppercase leading-[0.9] text-cream">
        {copy.title}
      </h1>
      <p className="mt-3 max-w-[34rem] text-[14px] leading-relaxed text-muted sm:text-[15px]">
        {copy.body}
      </p>

      <div className="mt-7 rounded-2xl border border-pink/30 bg-surface px-5 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          Booking reference
        </p>
        <p className="mt-2 font-display text-[clamp(1.75rem,5vw,2.5rem)] leading-none tracking-[0.04em] text-pink">
          {reference}
        </p>
      </div>

      <div className="mt-7">
        <PriceBreakdown
          services={services}
          total={total}
          label={paid ? "Paid" : "Total due"}
        />
      </div>

      {showSpinner ? (
        <div
          role="status"
          className="mt-5 flex items-center gap-3 rounded-2xl border border-pink/30 bg-pink/10 px-4 py-3.5 text-[13.5px] leading-relaxed text-cream"
        >
          <Spinner size={17} />
          <span>
            {checking
              ? "Checking the payment status…"
              : "Payment received — waiting for confirmation…"}
          </span>
        </div>
      ) : null}

      {payError ? (
        <p
          role="alert"
          className="mt-5 rounded-2xl border border-pink/40 bg-pink/10 px-4 py-3 text-[13px] leading-relaxed text-pink"
        >
          {payError}
        </p>
      ) : null}

      {payment?.needsReview ? (
        <p className="mt-5 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-[13px] leading-relaxed text-amber-200">
          This payment is flagged for review. The studio will check it before
          your visit.
        </p>
      ) : null}

      {canPay ? (
        <div className="mt-6">
          <button
            type="button"
            onClick={onPay}
            disabled={paying}
            className={`${pillPink} w-full`}
          >
            {paying ? (
              <span className="flex items-center gap-2">
                <Spinner size={15} /> Opening payment…
              </span>
            ) : needsPayment ? (
              `Pay ${formatNaira(total)} now`
            ) : (
              `Try ${formatNaira(total)} again`
            )}
          </button>
          <p className="mt-2 text-center text-[12px] leading-relaxed text-muted">
            Secure card payment. Your booking is confirmed automatically once
            the payment clears.
          </p>
        </div>
      ) : null}

      <dl className="mt-6">
        <DetailRow
          label="Appointment"
          value={`${day.weekday} ${day.day} ${day.month} · ${time}`}
        />
        <DetailRow
          label="Booked on"
          value={`${formatInstantDay(createdAt, STUDIO_TIMEZONE)} · ${formatInstantTime(
            createdAt,
            STUDIO_TIMEZONE
          )}`}
        />
        {payment ? (
          <DetailRow
            label="Payment"
            value={paymentStatusLabels[payment.status]}
            sub={payment.reference}
          />
        ) : null}
        {paidAt ? (
          <DetailRow
            label="Paid on"
            value={`${formatInstantDay(paidAt, STUDIO_TIMEZONE)} · ${formatInstantTime(
              paidAt,
              STUDIO_TIMEZONE
            )}`}
          />
        ) : null}
        <DetailRow label="Guest" value={name.trim()} sub={phone.trim()} />
        {photoName ? <DetailRow label="Inspo photo" value={photoName} /> : null}
        {note.trim() ? <DetailRow label="Note" value={note.trim()} /> : null}
      </dl>

      <div className="mt-7 rounded-2xl border border-white/8 bg-surface px-5 py-4 text-[13.5px] leading-relaxed text-muted">
        <p className="font-semibold text-cream">
          {studio.name}
          {studio.address ? ` · ${studio.address}` : ""}
        </p>
        {studio.city ? <p className="mt-1">{studio.city}</p> : null}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {studio.phone && phoneHref ? (
            <a
              href={phoneHref}
              className="text-cream underline-offset-4 hover:text-pink hover:underline"
            >
              {studio.phone}
            </a>
          ) : null}
          {studio.whatsapp && whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
              className="text-cream underline-offset-4 hover:text-pink hover:underline"
            >
              WhatsApp
            </a>
          ) : null}
          {studio.email ? (
            <a
              href={`mailto:${studio.email}`}
              className="break-all text-cream underline-offset-4 hover:text-pink hover:underline"
            >
              {studio.email}
            </a>
          ) : null}
          {studio.instagram ? (
            <a
              href={studio.instagram}
              target="_blank"
              rel="noreferrer"
              className="text-cream underline-offset-4 hover:text-pink hover:underline"
            >
              Instagram
            </a>
          ) : null}
        </div>
      </div>

      <div className="mt-7 flex flex-wrap gap-3">
        <button type="button" onClick={onBookAnother} className={pillPink}>
          Book another
        </button>
        <Link href="/" className={pillGhost}>
          Back to home
        </Link>
      </div>
    </section>
  );
}
