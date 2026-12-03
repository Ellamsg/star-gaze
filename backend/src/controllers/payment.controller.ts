import { randomUUID, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";

import { BachsError, createBachsCheckout } from "../lib/bachs";
import { sendBookingReceipt } from "../lib/email";
import { syncPaymentFromBachs } from "../lib/payment-sync";
import { HttpError } from "../lib/http-error";
import { prisma } from "../lib/prisma";
import { verifyBachsSignature } from "../lib/webhook-signature";
import type { CreateCheckoutInput } from "../validators/payment.schema";

const HOLD_MINUTES = Math.max(
  5,
  Number(process.env.PAYMENT_HOLD_MINUTES ?? 30) || 30
);
const CURRENCY = (process.env.BACHS_CURRENCY ?? "NGN").toUpperCase();
const APP_URL = (process.env.PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "");

/**
 * Bachs rejects success/cancel URLs that are not publicly reachable. Local dev
 * uses the overlay, which needs no redirect URL, so only send these when the
 * configured app URL is public.
 */
function isPublicUrl(value: string): boolean {
  if (!value) return false;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;

    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local")
    ) {
      return false;
    }

    if (
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

type PaymentRow = {
  id: string;
  appointmentId: string;
  reference: string;
  idempotencyKey: string;
  checkoutId: string | null;
  checkoutUrl: string | null;
  checkoutExpiresAt: Date | null;
  chargeId: string | null;
  amount: unknown;
  currency: string;
  status: string;
  paidAt: Date | null;
  failureReason: string | null;
  needsReview: boolean;
  createdAt: Date;
  updatedAt: Date;
};

function makePaymentReference(): string {
  return `PAY-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
}

function tokensMatch(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function isUniqueError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function checkoutDto(payment: PaymentRow) {
  return {
    checkoutUrl: payment.checkoutUrl,
    checkoutId: payment.checkoutId,
    reference: payment.reference,
    amount: Number(payment.amount),
    currency: payment.currency,
    expiresAt: payment.checkoutExpiresAt?.toISOString() ?? null,
    paymentStatus: payment.status,
  };
}

function paidDto(payment: PaymentRow) {
  return {
    alreadyPaid: true,
    paymentStatus: "PAID",
    reference: payment.reference,
    amount: Number(payment.amount),
    currency: payment.currency,
    paidAt: payment.paidAt?.toISOString() ?? null,
  };
}

/* ----------------------- POST /api/payments/checkout ----------------------- */

export async function createCheckout(
  req: Request,
  res: Response
): Promise<void> {
  const input = req.body as CreateCheckoutInput;

  const appointment = await prisma.appointment.findUnique({
    where: { id: input.appointmentId },
    include: {
      client: true,
      items: { include: { service: true } },
      payments: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!appointment) throw new HttpError(404, "Booking not found");
  if (!tokensMatch(appointment.manageToken, input.manageToken)) {
    throw new HttpError(403, "This booking link is not valid");
  }
  if (["CANCELLED", "COMPLETED", "NO_SHOW"].includes(appointment.status)) {
    throw new HttpError(
      409,
      "This booking can no longer be paid online. Please contact the studio."
    );
  }

  const alreadyPaid = appointment.payments.find(
    (payment) => payment.status === "PAID"
  );
  if (alreadyPaid) {
    res.json({ data: paidDto(alreadyPaid) });
    return;
  }

  let payment = await prisma.payment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });

  if (payment && payment.appointmentId !== appointment.id) {
    throw new HttpError(409, "That payment key belongs to another booking.");
  }

  if (payment?.status === "PAID") {
    res.json({ data: paidDto(payment) });
    return;
  }

  const checkoutStillValid =
    payment?.checkoutUrl &&
    payment.checkoutExpiresAt &&
    payment.checkoutExpiresAt.getTime() > Date.now();

  if (
    payment?.checkoutUrl &&
    payment.status !== "EXPIRED" &&
    payment.status !== "CANCELLED" &&
    checkoutStillValid
  ) {
    res.json({ data: checkoutDto(payment) });
    return;
  }

  if (
    payment &&
    (payment.status === "EXPIRED" || payment.status === "CANCELLED")
  ) {
    throw new HttpError(
      409,
      "That checkout is no longer active. Start a new payment attempt."
    );
  }

  if (!payment) {
    try {
      payment = await prisma.payment.create({
        data: {
          appointmentId: appointment.id,
          reference: makePaymentReference(),
          idempotencyKey: input.idempotencyKey,
          amount: appointment.price,
          currency: CURRENCY,
          status: "PENDING",
        },
      });
    } catch (error) {
      if (!isUniqueError(error)) throw error;

      // Two clicks raced. The other request created the row; use it.
      payment = await prisma.payment.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (!payment) throw error;
    }
  }

  // Keep the slot held while the customer is paying.
  await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      paymentExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
    },
  });

  const customerName = [
    appointment.client.firstName,
    appointment.client.lastName,
  ]
    .filter(Boolean)
    .join(" ");

  try {
    const session = await createBachsCheckout({
      amount: Number(payment.amount),
      currency: payment.currency,
      reference: payment.reference,
      appointmentId: appointment.id,
      bookingReference: appointment.reference,
      // Reusing this key is what makes a retry safe.
      idempotencyKey: payment.idempotencyKey,
      customer: appointment.client.email
        ? { email: appointment.client.email, name: customerName }
        : undefined,
      successUrl: isPublicUrl(APP_URL)
        ? `${APP_URL}/booking?paid=${encodeURIComponent(appointment.reference)}`
        : undefined,
      cancelUrl: isPublicUrl(APP_URL)
        ? `${APP_URL}/booking?cancelled=${encodeURIComponent(appointment.reference)}`
        : undefined,
      expiresInMinutes: HOLD_MINUTES,
    });

    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        checkoutId: session.checkout_id,
        checkoutUrl: session.checkout_url,
        checkoutExpiresAt: session.expires_at
          ? new Date(session.expires_at)
          : null,
        failureReason: null,
      },
    });

    res.json({ data: checkoutDto(updated) });
  } catch (error) {
    if (error instanceof BachsError) {
      await prisma.payment
        .update({
          where: { id: payment.id },
          data: { failureReason: error.message.slice(0, 1000) },
        })
        .catch(() => undefined);

      throw new HttpError(
        502,
        "Could not open the payment page. Please try again."
      );
    }
    throw error;
  }
}

/* -------------------- GET /api/payments/status/:id ------------------------ */

export async function getPaymentStatus(
  req: Request,
  res: Response
): Promise<void> {
  const id = String(req.params.id);
  const token = String((req.query as { token?: string }).token ?? "");

  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      items: { include: { service: true } },
      payments: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!appointment) throw new HttpError(404, "Booking not found");
  if (!tokensMatch(appointment.manageToken, token)) {
    throw new HttpError(403, "This booking link is not valid");
  }

  const paid = appointment.payments.find(
    (payment) => payment.status === "PAID"
  );
  const latest = appointment.payments[0];

  // Any status poll is also a chance to retry a receipt that failed earlier.
  if (paid && !paid.receiptSentAt) {
    void sendBookingReceipt(paid.id).catch((error) => {
      console.error("[email] unexpected receipt retry error", error);
    });
  }

  res.json({
    data: {
      id: appointment.id,
      reference: appointment.reference,
      status: appointment.status,
      startAt: appointment.startAt.toISOString(),
      endAt: appointment.endAt.toISOString(),
      createdAt: appointment.createdAt.toISOString(),
      price: Number(appointment.price),
      services: appointment.items.map((item) => ({
        id: item.service.id,
        name: item.service.name,
        price: Number(item.price),
        durationMin: item.durationMin,
      })),
      paymentStatus: paid ? "PAID" : latest?.status ?? "UNPAID",
      paidAt: paid?.paidAt?.toISOString() ?? null,
      payment: latest
        ? {
            reference: latest.reference,
            status: latest.status,
            amount: Number(latest.amount),
            currency: latest.currency,
            checkoutId: latest.checkoutId,
            paidAt: latest.paidAt?.toISOString() ?? null,
            needsReview: latest.needsReview,
          }
        : null,
    },
  });
}

/* ---------------------- POST /api/webhooks/bachs -------------------------- */

type BachsEvent = {
  id?: unknown;
  type?: unknown;
  created_at?: unknown;
  data?: Record<string, unknown>;
};

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function sanitizeEvent(event: BachsEvent) {
  const data = event.data ?? {};
  return {
    id: asString(event.id),
    type: asString(event.type),
    created_at: asString(event.created_at),
    data: {
      checkout_id: asString(data.checkout_id),
      reference: asString(data.reference),
      charge_id: asString(data.charge_id),
      status: asString(data.status),
      amount: asString(data.amount),
      currency: asString(data.currency),
      reason: asString(data.reason),
    },
  };
}

export async function handleBachsWebhook(
  req: Request,
  res: Response
): Promise<void> {
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(
        typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {})
      );

  const secret = process.env.BACHS_WEBHOOK_SECRET ?? "";
  const valid = verifyBachsSignature(
    rawBody,
    {
      timestamp: req.get("x-bachs-timestamp") ?? undefined,
      signature: req.get("x-bachs-signature") ?? undefined,
      signatureV2: req.get("x-bachs-signature-v2") ?? undefined,
    },
    secret
  );

  if (!valid) {
    res.status(400).json({ error: "Invalid webhook signature" });
    return;
  }

  let event: BachsEvent;
  try {
    event = JSON.parse(rawBody.toString("utf8")) as BachsEvent;
  } catch {
    res.status(400).json({ error: "Invalid JSON" });
    return;
  }

  const id = asString(event.id);
  const type = asString(event.type);
  if (!id || !type) {
    res.status(400).json({ error: "Invalid event envelope" });
    return;
  }

  await prisma.webhookEvent.upsert({
    where: { id },
    create: { id, type, payload: sanitizeEvent(event) },
    update: {},
  });

  // Claim the event. A concurrent duplicate sees PROCESSING and returns 200
  // without touching the booking. A stuck claim is reclaimable after 60s.
  const claimed = await prisma.webhookEvent.updateMany({
    where: {
      id,
      OR: [
        { status: { in: ["RECEIVED", "FAILED"] } },
        {
          status: "PROCESSING",
          updatedAt: { lt: new Date(Date.now() - 60_000) },
        },
      ],
    },
    data: { status: "PROCESSING", attempts: { increment: 1 } },
  });

  if (claimed.count === 0) {
    res.json({ received: true, duplicate: true });
    return;
  }

  try {
    await processEvent(id, type, event);
    res.json({ received: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown webhook error";
    await prisma.webhookEvent
      .update({
        where: { id },
        data: { status: "FAILED", lastError: message.slice(0, 2000) },
      })
      .catch(() => undefined);

    // 5xx makes Bachs retry the delivery.
    res.status(500).json({ error: "Webhook processing failed" });
  }
}

async function processEvent(
  eventId: string,
  type: string,
  event: BachsEvent
): Promise<void> {
  const data = event.data ?? {};

  switch (type) {
    case "collection.succeeded":
      await handleCollectionSucceeded(eventId, data);
      return;
    case "collection.failed":
      await handleCollectionFailed(eventId, data);
      return;
    case "collection.underpaid":
      await handleCollectionUnderpaid(eventId, data);
      return;
    case "checkout.expired":
      await handleCheckoutExpired(eventId, data);
      return;
    default:
      // checkout.completed and unknown events are recorded but do not confirm.
      await markProcessed(eventId);
  }
}

async function findPayment(data: Record<string, unknown>) {
  const checkoutId = asString(data.checkout_id);
  const reference = asString(data.reference);
  const filters: Array<{ checkoutId: string } | { reference: string }> = [];

  if (checkoutId) filters.push({ checkoutId });
  if (reference) filters.push({ reference });
  if (filters.length === 0) return null;

  return prisma.payment.findFirst({
    where: { OR: filters },
    include: { appointment: true },
  });
}

async function markProcessed(eventId: string): Promise<void> {
  await prisma.webhookEvent.update({
    where: { id: eventId },
    data: { status: "PROCESSED", processedAt: new Date(), lastError: null },
  });
}

async function markFailed(eventId: string, reason: string): Promise<void> {
  await prisma.webhookEvent.update({
    where: { id: eventId },
    data: { status: "FAILED", lastError: reason.slice(0, 2000) },
  });
}

async function handleCollectionSucceeded(
  eventId: string,
  data: Record<string, unknown>
): Promise<void> {
  const payment = await findPayment(data);
  if (!payment) {
    await markFailed(eventId, "Payment not found for checkout/reference");
    return;
  }

  const amount = asString(data.amount);
  const currency = asString(data.currency);
  const status = asString(data.status);

  if (!amount || !currency) {
    await markFailed(eventId, "Missing amount or currency");
    return;
  }

  if (currency.toUpperCase() !== payment.currency.toUpperCase()) {
    await markFailed(
      eventId,
      `Currency mismatch: got ${currency}, expected ${payment.currency}`
    );
    return;
  }

  const expected = Math.round(Number(payment.amount) * 100);
  const received = Math.round(Number(amount) * 100);

  if (!Number.isFinite(received) || received < expected) {
    const reason = `Received ${amount} ${currency}, expected ${payment.amount} ${payment.currency}`;

    await prisma.$transaction(async (tx) => {
      // Never downgrade a payment that another event already marked PAID.
      const downgraded = await tx.payment.updateMany({
        where: { id: payment.id, status: { not: "PAID" } },
        data: { status: "UNDERPAID", needsReview: true, failureReason: reason },
      });

      if (downgraded.count === 0) {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            needsReview: true,
            failureReason: `Underpaid event arrived after payment was marked paid. ${reason}`,
          },
        });
      }

      await tx.webhookEvent.update({
        where: { id: eventId },
        data: { status: "PROCESSED", processedAt: new Date(), lastError: null },
      });
    });
    return;
  }

  if (status && !["SUCCEEDED", "ACCEPTED", "OVERPAID"].includes(status)) {
    await markFailed(eventId, `Unexpected collection status ${status}`);
    return;
  }

  const chargeId = asString(data.charge_id);

  await prisma.$transaction(async (tx) => {
    // The conditional update is the race guard: only one event can move the
    // payment from "not paid" to PAID. A duplicate/parallel event updates 0 rows.
    const markedPaid = await tx.payment.updateMany({
      where: { id: payment.id, status: { not: "PAID" } },
      data: {
        status: "PAID",
        paidAt: new Date(),
        chargeId: chargeId ?? payment.chargeId,
        failureReason: null,
        // Only raise the flag here; leave an existing review flag untouched.
        ...(received > expected ? { needsReview: true } : {}),
      },
    });

    if (markedPaid.count === 0) {
      // Already PAID. A different charge id means the customer was charged
      // twice, so keep the booking paid but surface it for a manual refund.
      const current = await tx.payment.findUnique({
        where: { id: payment.id },
        select: { chargeId: true },
      });

      if (chargeId && current?.chargeId && chargeId !== current.chargeId) {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            needsReview: true,
            failureReason:
              "A second successful payment arrived for this booking.",
          },
        });
      }
    }

    // Confirming is idempotent and also covers a paid payment whose booking is
    // still PENDING for any reason.
    const confirmed = await tx.appointment.updateMany({
      where: { id: payment.appointmentId, status: "PENDING" },
      data: { status: "CONFIRMED", paymentExpiresAt: null },
    });

    if (confirmed.count === 0) {
      const appointment = await tx.appointment.findUnique({
        where: { id: payment.appointmentId },
        select: { status: true },
      });

      if (
        appointment?.status === "CANCELLED" ||
        appointment?.status === "NO_SHOW"
      ) {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            needsReview: true,
            failureReason:
              "Payment arrived after the booking was cancelled — refund may be due.",
          },
        });
      }
    }

    await tx.webhookEvent.update({
      where: { id: eventId },
      data: { status: "PROCESSED", processedAt: new Date(), lastError: null },
    });
  });

  // Best-effort and self-locking: never fail the payment webhook over email.
  void sendBookingReceipt(payment.id).catch((error) => {
    console.error("[email] unexpected receipt error", error);
  });

  // The webhook does not carry method/fee/customer details, so pull them from
  // the checkout session for the admin payments page. Failure is harmless.
  void syncPaymentFromBachs(payment.id, { force: true }).catch((error) => {
    console.error("[payments] could not sync Bachs details", error);
  });
}

async function handleCollectionFailed(
  eventId: string,
  data: Record<string, unknown>
): Promise<void> {
  const payment = await findPayment(data);
  if (!payment) {
    await markFailed(eventId, "Payment not found for checkout/reference");
    return;
  }

  // Conditional: a late "failed" event must never undo a PAID payment.
  await prisma.payment.updateMany({
    where: { id: payment.id, status: { not: "PAID" } },
    data: {
      status: "FAILED",
      failureReason: asString(data.reason) ?? "Payment failed",
    },
  });

  await markProcessed(eventId);
}

async function handleCollectionUnderpaid(
  eventId: string,
  data: Record<string, unknown>
): Promise<void> {
  const payment = await findPayment(data);
  if (!payment) {
    await markFailed(eventId, "Payment not found for checkout/reference");
    return;
  }

  const reason = asString(data.reason) ?? "Payment was underpaid";

  // Conditional: a late "underpaid" event must never undo a PAID payment.
  const updated = await prisma.payment.updateMany({
    where: { id: payment.id, status: { not: "PAID" } },
    data: { status: "UNDERPAID", needsReview: true, failureReason: reason },
  });

  if (updated.count === 0) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        needsReview: true,
        failureReason: `Underpaid event arrived after payment was marked paid. ${reason}`,
      },
    });
  }

  await markProcessed(eventId);
}

async function handleCheckoutExpired(
  eventId: string,
  data: Record<string, unknown>
): Promise<void> {
  const payment = await findPayment(data);

  if (payment) {
    // Conditional: expiry must not overwrite PAID/FAILED/UNDERPAID.
    await prisma.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "EXPIRED" },
    });
  }

  await markProcessed(eventId);
}
