/**
 * Transactional booking receipt, sent once a Bachs payment is confirmed.
 *
 * The browser is never trusted for this. The webhook marks the payment PAID and
 * then calls `sendBookingReceipt`; the payment row doubles as the send lock.
 */

import { Resend } from "resend";

import { prisma } from "./prisma";

type StudioContact = {
  name: string;
  address: string;
  city: string;
  phone: string;
  email: string;
};

const STUDIO: StudioContact = {
  // Fallback used only if the studio_settings row cannot be read.
  name: "Stargaze",
  address: "14 Arden Lane, Studio 3",
  city: "Lekki, Lagos",
  phone: "+234 801 234 5678",
  email: process.env.EMAIL_REPLY_TO?.trim() || "hello@petalandlash.studio",
};

/** Read the studio profile the owner edits in /admin/settings. */
async function loadStudioContact(): Promise<StudioContact> {
  try {
    const settings = await prisma.studioSettings.findUnique({
      where: { id: "default" },
    });
    if (!settings) return STUDIO;

    const configuredEmail = settings.email?.trim();
    const replyTo = process.env.EMAIL_REPLY_TO?.trim();
    const placeholderEmail = "hello@petalandlash.studio";

    return {
      name: settings.name || STUDIO.name,
      address: settings.address || STUDIO.address,
      city: settings.city || STUDIO.city,
      phone: settings.phone || STUDIO.phone,
      // Until the owner replaces the seeded placeholder, keep showing the
      // inbox that actually receives replies.
      email:
        configuredEmail && configuredEmail !== placeholderEmail
          ? configuredEmail
          : replyTo || configuredEmail || STUDIO.email,
    };
  } catch {
    return STUDIO;
  }
}

const RETRY_AFTER_MS = 5 * 60 * 1000;

function appUrl(): string {
  return (process.env.PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "");
}

/** Don't put a localhost link in an email that will be read elsewhere. */
function publicAppUrl(): string | null {
  const value = appUrl();
  if (!value) return null;

  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local")
    ) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatMoney(value: unknown, currency: string): string {
  const amount = Number(value);

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `${currency} ${Number.isFinite(amount) ? amount.toFixed(2) : "0.00"}`;
  }
}

function formatDate(
  value: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions
): string {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone,
    ...options,
  }).format(value);
}

export type BookingReceipt = {
  bookingReference: string;
  bookedAt: Date;
  startAt: Date;
  endAt: Date;
  timeZone: string;
  clientName: string;
  services: Array<{ name: string; price: number; durationMin: number }>;
  total: number;
  currency: string;
  paymentReference: string;
  paidAt: Date | null;
};

/**
 * Pure renderer so the receipt can be previewed/tested without sending.
 */
export function renderBookingReceipt(
  receipt: BookingReceipt,
  studio: StudioContact = STUDIO
): {
  subject: string;
  html: string;
  text: string;
} {
  const site = publicAppUrl();
  const currency = receipt.currency.toUpperCase();
  const total = formatMoney(receipt.total, currency);
  const appointmentDate = formatDate(receipt.startAt, receipt.timeZone, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const appointmentTime = formatDate(receipt.startAt, receipt.timeZone, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const bookedDate = formatDate(receipt.bookedAt, receipt.timeZone, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const bookedTime = formatDate(receipt.bookedAt, receipt.timeZone, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const serviceRows = receipt.services
    .map(
      (service) => `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid #eee4da;color:#201618;font-size:15px;">
            ${escapeHtml(service.name)}
            <div style="margin-top:3px;color:#7b6b6e;font-size:12px;">${service.durationMin} min</div>
          </td>
          <td align="right" style="padding:12px 0;border-bottom:1px solid #eee4da;color:#201618;font-size:15px;white-space:nowrap;">
            ${escapeHtml(formatMoney(service.price, currency))}
          </td>
        </tr>`
    )
    .join("");

  const manageHref = `mailto:${studio.email}?subject=${encodeURIComponent(
    `Change my booking ${receipt.bookingReference}`
  )}`;
  const siteLink = site
    ? `<p style="margin:8px 0 0;color:#7b6b6e;font-size:12px;">
         <a href="${escapeHtml(site)}" style="color:#b45572;text-decoration:underline;">Visit ${escapeHtml(studio.name)}</a>
       </p>`
    : "";

  const subject = `Your ${studio.name} booking is confirmed — ${receipt.bookingReference}`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4ede4;color:#201618;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
      Payment received. Your ${escapeHtml(studio.name)} appointment is confirmed.
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4ede4;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e7dcd1;">
            <tr>
              <td style="background:#201618;padding:28px 30px 24px;">
                <div style="color:#f4ede4;font-size:20px;letter-spacing:0.12em;font-weight:700;text-transform:uppercase;">
                  ${escapeHtml(studio.name)}
                </div>
                <div style="margin-top:8px;color:#e98ba6;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;font-weight:600;">
                  Booking confirmed
                </div>
              </td>
            </tr>

            <tr>
              <td style="padding:30px;">
                <p style="margin:0;color:#201618;font-size:17px;line-height:1.5;">
                  Hi ${escapeHtml(receipt.clientName)},
                </p>
                <p style="margin:12px 0 0;color:#5d4f52;font-size:15px;line-height:1.65;">
                  We have received your payment. Your appointment is booked —
                  here are the details to keep.
                </p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;background:#faf6f0;border:1px solid #eee4da;border-radius:14px;">
                  <tr>
                    <td style="padding:18px 20px;">
                      <div style="color:#7b6b6e;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;font-weight:600;">Your appointment</div>
                      <div style="margin-top:6px;color:#201618;font-size:20px;font-weight:700;line-height:1.35;">${escapeHtml(appointmentDate)}</div>
                      <div style="margin-top:4px;color:#b45572;font-size:18px;font-weight:700;">${escapeHtml(appointmentTime)}</div>
                      <div style="margin-top:10px;color:#7b6b6e;font-size:12px;">Booked on ${escapeHtml(bookedDate)} at ${escapeHtml(bookedTime)}</div>
                    </td>
                  </tr>
                </table>

                <div style="margin-top:26px;color:#7b6b6e;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;font-weight:600;">What you paid for</div>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
                  ${serviceRows}
                  <tr>
                    <td style="padding:16px 0 0;color:#201618;font-size:16px;font-weight:700;">Total paid</td>
                    <td align="right" style="padding:16px 0 0;color:#201618;font-size:18px;font-weight:700;white-space:nowrap;">${escapeHtml(total)}</td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:26px;border-top:1px solid #eee4da;">
                  <tr>
                    <td style="padding:12px 0;color:#7b6b6e;font-size:13px;">Booking reference</td>
                    <td align="right" style="padding:12px 0;color:#201618;font-size:13px;font-weight:600;">${escapeHtml(receipt.bookingReference)}</td>
                  </tr>
                  <tr>
                    <td style="padding:12px 0;border-top:1px solid #f2ebe4;color:#7b6b6e;font-size:13px;">Payment reference</td>
                    <td align="right" style="padding:12px 0;border-top:1px solid #f2ebe4;color:#201618;font-size:13px;font-weight:600;">${escapeHtml(receipt.paymentReference)}</td>
                  </tr>
                </table>

                <p style="margin:24px 0 0;color:#5d4f52;font-size:14px;line-height:1.65;">
                  Please arrive a few minutes early. Need to change or cancel?
                  Call <a href="tel:${escapeHtml(studio.phone.replace(/[^0-9+]/g, ""))}" style="color:#b45572;text-decoration:underline;">${escapeHtml(studio.phone)}</a>
                  or <a href="${escapeHtml(manageHref)}" style="color:#b45572;text-decoration:underline;">email the studio</a>.
                </p>
              </td>
            </tr>

            <tr>
              <td style="background:#faf6f0;border-top:1px solid #eee4da;padding:22px 30px;">
                <p style="margin:0;color:#201618;font-size:13px;font-weight:600;">${escapeHtml(studio.name)}</p>
                <p style="margin:5px 0 0;color:#7b6b6e;font-size:12px;line-height:1.6;">
                  ${escapeHtml(studio.address)}, ${escapeHtml(studio.city)}<br />
                  ${escapeHtml(studio.phone)} · ${escapeHtml(studio.email)}
                </p>
                ${siteLink}
                <p style="margin:12px 0 0;color:#9a8c8f;font-size:11px;line-height:1.6;">
                  This is a transactional receipt for your booking. If you did not make this booking, contact the studio.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `${studio.name} — booking confirmed`,
    "",
    `Hi ${receipt.clientName},`,
    "",
    "We have received your payment. Your appointment is booked.",
    "",
    `Appointment: ${appointmentDate} at ${appointmentTime}`,
    `Booked on: ${bookedDate} at ${bookedTime}`,
    "",
    "What you paid for:",
    ...receipt.services.map(
      (service) =>
        `- ${service.name} (${service.durationMin} min): ${formatMoney(
          service.price,
          currency
        )}`
    ),
    `Total paid: ${total}`,
    "",
    `Booking reference: ${receipt.bookingReference}`,
    `Payment reference: ${receipt.paymentReference}`,
    "",
    "Please arrive a few minutes early.",
    `To change or cancel, call ${studio.phone} or email ${studio.email}.`,
    "",
    `${studio.name}`,
    `${studio.address}, ${studio.city}`,
    `${studio.phone} · ${studio.email}`,
    site ? `Website: ${site}` : "",
  ].join("\n");

  return { subject, html, text };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : "Unknown email error";
}

async function markReceiptFailed(
  paymentId: string,
  message: string,
  retry = false
) {
  await prisma.payment
    .update({
      where: { id: paymentId },
      data: {
        receiptError: message.slice(0, 2000),
        // Transient provider errors can be retried by the next webhook replay or
        // status poll. Missing email/config waits for a human to fix it instead
        // of retrying on every poll.
        ...(retry
          ? {
              receiptAttemptedAt: new Date(
                Date.now() - RETRY_AFTER_MS * 2
              ),
            }
          : {}),
      },
    })
    .catch(() => undefined);
}

/**
 * Send the receipt for one PAID payment.
 *
 * Safe to call more than once: the conditional update below is the send lock,
 * and Resend's idempotency key is a second guard.
 */
export type ReceiptResult = {
  sent: boolean;
  skipped?: boolean;
  error?: string;
  messageId?: string;
};

export async function sendBookingReceipt(
  paymentId: string,
  options: { force?: boolean } = {}
): Promise<ReceiptResult> {
  if (options.force) {
    // Manual resend: ignore the normal "already sent" lock, but still require
    // a PAID payment.
    const marked = await prisma.payment.updateMany({
      where: { id: paymentId, status: "PAID" },
      data: { receiptAttemptedAt: new Date(), receiptError: null },
    });

    if (marked.count === 0) {
      return { sent: false, error: "Only a paid payment can send a receipt." };
    }
  } else {
    const claimed = await prisma.payment.updateMany({
      where: {
        id: paymentId,
        status: "PAID",
        receiptSentAt: null,
        OR: [
          { receiptAttemptedAt: null },
          {
            receiptAttemptedAt: {
              lt: new Date(Date.now() - RETRY_AFTER_MS),
            },
          },
        ],
      },
      data: {
        receiptAttemptedAt: new Date(),
        receiptError: null,
      },
    });

    if (claimed.count === 0) return { sent: false, skipped: true };
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      appointment: {
        include: {
          client: true,
          service: true,
          items: { include: { service: true }, orderBy: { id: "asc" } },
        },
      },
    },
  });

  if (!payment) {
    await markReceiptFailed(paymentId, "Payment not found");
    return { sent: false, error: "Payment not found." };
  }

  const to = payment.appointment.client.email?.trim();
  if (!to) {
    await markReceiptFailed(paymentId, "No email address on file for this client");
    return { sent: false, error: "No email address on file for this client." };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    await markReceiptFailed(
      paymentId,
      "Email is not configured (RESEND_API_KEY or EMAIL_FROM is missing)"
    );
    return {
      sent: false,
      error: "Email is not configured on the server.",
    };
  }

  const appointment = payment.appointment;
  const services =
    appointment.items.length > 0
      ? appointment.items.map((item) => ({
          name: item.service.name,
          price: Number(item.price),
          durationMin: item.durationMin,
        }))
      : [
          {
            name: appointment.service.name,
            price: Number(appointment.price),
            durationMin: Math.max(
              1,
              Math.round(
                (appointment.endAt.getTime() - appointment.startAt.getTime()) /
                  60_000
              )
            ),
          },
        ];

  const studio = await loadStudioContact();
  const receipt = renderBookingReceipt(
    {
      bookingReference: appointment.reference,
      bookedAt: appointment.createdAt,
      startAt: appointment.startAt,
      endAt: appointment.endAt,
      timeZone: process.env.STUDIO_TIMEZONE || "Africa/Lagos",
      clientName: [appointment.client.firstName, appointment.client.lastName]
        .filter(Boolean)
        .join(" "),
      services,
      total: Number(payment.amount),
      currency: payment.currency,
      paymentReference: payment.reference,
      paidAt: payment.paidAt,
    },
    studio
  );

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send(
      {
        from,
        to,
        replyTo: process.env.EMAIL_REPLY_TO?.trim() || studio.email,
        subject: receipt.subject,
        html: receipt.html,
        text: receipt.text,
      },
      { idempotencyKey: options.force ? `booking-receipt/${payment.id}/manual/${Date.now()}` : `booking-receipt/${payment.id}` }
    );

    if (error) throw new Error(error.message);

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        receiptSentAt: new Date(),
        receiptMessageId: data?.id ?? null,
        receiptError: null,
      },
    });

    console.info(
      `[email] booking receipt sent for ${appointment.reference} (${payment.reference})`
    );

    return { sent: true, messageId: data?.id };
  } catch (error) {
    const message = errorMessage(error);
    await markReceiptFailed(paymentId, message, true);
    console.error(
      `[email] booking receipt failed for ${appointment.reference} (${payment.reference}): ${message}`
    );
    return { sent: false, error: message };
  }
}

const SWEEP_INTERVAL_MS = 10 * 60 * 1000;
const SWEEP_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
const SWEEP_BATCH = 20;

/**
 * Retries receipts that never sent. Webhook replays and status polls are not
 * guaranteed after a provider outage, so a small in-process sweep closes the
 * gap. It only touches recent, confirmed bookings that have an email address.
 */
export function startReceiptSweeper(): () => void {
  if (!process.env.RESEND_API_KEY?.trim() || !process.env.EMAIL_FROM?.trim()) {
    console.warn(
      "[email] receipts are disabled: RESEND_API_KEY and EMAIL_FROM are required"
    );
    return () => undefined;
  }

  let running = false;

  const sweep = async () => {
    if (running) return;
    running = true;

    try {
      const due = await prisma.payment.findMany({
        where: {
          status: "PAID",
          receiptSentAt: null,
          paidAt: { gte: new Date(Date.now() - SWEEP_LOOKBACK_MS) },
          appointment: {
            status: "CONFIRMED",
            client: { email: { not: null } },
          },
          OR: [
            { receiptAttemptedAt: null },
            {
              receiptAttemptedAt: {
                lt: new Date(Date.now() - RETRY_AFTER_MS),
              },
            },
          ],
        },
        select: { id: true },
        orderBy: { paidAt: "asc" },
        take: SWEEP_BATCH,
      });

      for (const row of due) {
        await sendBookingReceipt(row.id);
      }
    } catch (error) {
      console.error("[email] receipt sweep failed", error);
    } finally {
      running = false;
    }
  };

  void sweep();
  const timer = setInterval(() => void sweep(), SWEEP_INTERVAL_MS);
  timer.unref?.();

  return () => clearInterval(timer);
}
