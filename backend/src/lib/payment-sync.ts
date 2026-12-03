/**
 * Pull the richer Bachs checkout details into the Payment row.
 *
 * The webhook only carries amount/reference/charge_id. The checkout-session
 * endpoint adds the payment method, fees, customer snapshot and receipt URL,
 * which is what the admin payments dashboard needs.
 */

import { BachsError, retrieveBachsCheckout } from "./bachs";
import { HttpError } from "./http-error";
import { prisma } from "./prisma";
import { Prisma } from "../generated/prisma/client";

const SYNC_INTERVAL_MS = 10 * 60 * 1000;
const SYNC_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
const SYNC_BATCH = 10;

type SyncOptions = {
  /** Ignore the recent-sync guard, e.g. after a webhook or an admin click. */
  force?: boolean;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function money(value: number | null): number | null {
  if (value === null) return null;
  return Math.round(value * 100) / 100;
}

/** "NGN_BANK_TRANSFER" -> "BANK_TRANSFER", "card" -> "CARD". */
function normalizeMethod(value: string | null): string | null {
  if (!value) return null;

  const upper = value.toUpperCase();
  if (upper.includes("BANK_TRANSFER") || upper.includes("BANK")) {
    return "BANK_TRANSFER";
  }
  if (upper.includes("CARD")) return "CARD";
  if (upper.includes("USSD")) return "USSD";
  if (upper.includes("TRANSFER")) return "TRANSFER";

  return upper.replace(/[^A-Z0-9_]/g, "").slice(0, 40) || null;
}

/** Bachs usually puts card last4 in `payment_method_details.card.last4`. */
function cardDetail(details: unknown): string | null {
  if (!details || typeof details !== "object") return null;

  const record = details as Record<string, unknown>;
  const card =
    record.card && typeof record.card === "object"
      ? (record.card as Record<string, unknown>)
      : null;

  const candidates = [
    record.last4,
    record.last_4,
    record.card_last4,
    card?.last4,
    card?.last_4,
  ];

  const last4 = candidates.find(
    (value) => typeof value === "string" && /^\d{4}$/.test(value)
  );

  return typeof last4 === "string" ? `•••• ${last4}` : null;
}

function customerName(
  chargeName: string | null,
  detailsName: string | null,
  sessionName: string | null
): string | null {
  return (chargeName ?? detailsName ?? sessionName)?.slice(0, 160) || null;
}

function customerEmail(
  chargeEmail: string | null,
  detailsEmail: string | null,
  sessionEmail: string | null
): string | null {
  return (chargeEmail ?? detailsEmail ?? sessionEmail)?.slice(0, 320) || null;
}

/**
 * Fetch and store Bachs details for one payment.
 *
 * Throws HttpError for missing checkouts and BachsError for provider problems,
 * so the admin endpoint can return a useful message. Webhook callers catch and
 * ignore it: a failed sync must never affect the booking.
 */
export async function syncPaymentFromBachs(
  paymentId: string,
  options: SyncOptions = {}
): Promise<{ synced: boolean }> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      checkoutId: true,
      amount: true,
      currency: true,
      providerSyncedAt: true,
    },
  });

  if (!payment) throw new HttpError(404, "Payment not found");
  if (!payment.checkoutId) {
    throw new HttpError(400, "This payment has no Bachs checkout to sync.");
  }

  if (
    !options.force &&
    payment.providerSyncedAt &&
    Date.now() - payment.providerSyncedAt.getTime() < 60_000
  ) {
    return { synced: false };
  }

  const checkout = await retrieveBachsCheckout(payment.checkoutId);
  const charge = checkout.charge ?? null;

  const fee = charge ? money(asNumber(charge.fees?.amount)) : null;
  const amountPaid = charge
    ? asNumber(charge.amount_paid) ??
      asNumber(charge.amount) ??
      asNumber(checkout.amount) ??
      Number(payment.amount)
    : null;
  const settlement =
    charge && amountPaid !== null
      ? fee === null
        ? money(amountPaid)
        : money(amountPaid - fee)
      : null;

  const method = normalizeMethod(asString(charge?.payment_method));
  const detail = cardDetail(charge?.payment_method_details);

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      method,
      methodDetail: detail,
      feeAmount: fee,
      settlementAmount: settlement,
      customerName: customerName(
        asString(charge?.customer?.name),
        asString(checkout.customer_details?.name),
        asString(checkout.customer?.name)
      ),
      customerEmail: customerEmail(
        asString(charge?.customer?.email),
        asString(checkout.customer_details?.email),
        asString(checkout.customer?.email)
      ),
      receiptUrl: asString(charge?.receipt_url),
      providerStatus:
        asString(charge?.status) ??
        asString(checkout.payment_status) ??
        asString(checkout.status),
      providerData: checkout as unknown as Prisma.InputJsonValue,
      providerSyncedAt: new Date(),
    },
  });

  return { synced: true };
}

/** Convert a BachsError into something the admin UI can show. */
export function syncError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;

  if (error instanceof BachsError) {
    if (error.status === 404) {
      return new HttpError(404, "Bachs no longer has this checkout.");
    }
    return new HttpError(
      502,
      `Could not read this payment from Bachs: ${error.message}`
    );
  }

  return new HttpError(502, "Could not read this payment from Bachs.");
}

/**
 * Retry payments that are PAID but still missing their Bachs method/fee data.
 * The webhook does this immediately; the sweep covers provider hiccups.
 */
export function startPaymentSyncSweeper(): () => void {
  if (!process.env.BACHS_SECRET_KEY?.trim()) {
    console.warn("[payments] Bachs detail sync is disabled: BACHS_SECRET_KEY is missing");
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
          checkoutId: { not: null },
          createdAt: { gte: new Date(Date.now() - SYNC_LOOKBACK_MS) },
          OR: [{ providerSyncedAt: null }, { method: null }],
        },
        select: { id: true, reference: true },
        orderBy: { createdAt: "asc" },
        take: SYNC_BATCH,
      });

      for (const payment of due) {
        try {
          await syncPaymentFromBachs(payment.id, { force: true });
        } catch (error) {
          console.error(
            `[payments] could not sync ${payment.reference} from Bachs`,
            error
          );
        }
      }
    } catch (error) {
      console.error("[payments] Bachs sync sweep failed", error);
    } finally {
      running = false;
    }
  };

  void sweep();
  const timer = setInterval(() => void sweep(), SYNC_INTERVAL_MS);
  timer.unref?.();

  return () => clearInterval(timer);
}
