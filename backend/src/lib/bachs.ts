/**
 * Tiny Bachs API client. Only the endpoints the booking flow needs are here.
 *
 * Money is always a decimal string in the currency's own units ("12500.00"),
 * never minor units. The secret key never leaves this process.
 */

const DEFAULT_API_BASE = "https://sandbox-api.bachs.io";
const REQUEST_TIMEOUT_MS = 15_000;

export type BachsCheckoutSession = {
  checkout_id: string;
  checkout_url: string;
  status: "open" | "completed" | "expired" | "cancelled";
  expires_at: string;
  created_at: string;
  reference: string | null;
};

/** The charge object Bachs attaches once a checkout has been paid. */
export type BachsCharge = {
  payment_id?: string | null;
  reference?: string | null;
  checkout_id?: string | null;
  status?: string | null;
  amount?: string | null;
  amount_paid?: string | null;
  amount_remaining?: string | null;
  currency?: string | null;
  fees?: {
    amount?: string | null;
    currency?: string | null;
  } | null;
  payment_method?: string | null;
  payment_method_details?: unknown;
  customer?: {
    name?: string | null;
    email?: string | null;
  } | null;
  receipt_url?: string | null;
  meta?: Record<string, unknown> | null;
};

/** Full checkout-session response, used by the admin payment dashboard. */
export type BachsCheckoutDetails = BachsCheckoutSession & {
  amount?: string | null;
  payment_status?: string | null;
  charge?: BachsCharge | null;
  customer?: {
    id?: string | null;
    name?: string | null;
    email?: string | null;
  } | null;
  customer_details?: {
    name?: string | null;
    email?: string | null;
  } | null;
  metadata?: Record<string, unknown> | null;
};

export class BachsError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly detail?: string;

  constructor(message: string, status: number, code?: string, detail?: string) {
    super(message);
    this.name = "BachsError";
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

function config(): { key: string; base: string } {
  const key = process.env.BACHS_SECRET_KEY;
  if (!key) {
    throw new BachsError("BACHS_SECRET_KEY is not configured", 500, "CONFIG");
  }

  const base = (process.env.BACHS_API_BASE ?? DEFAULT_API_BASE).replace(/\/+$/, "");
  return { key, base };
}

async function request<T>(
  path: string,
  init: RequestInit & { idempotencyKey?: string } = {}
): Promise<T> {
  const { key, base } = config();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${base}${path}`, {
      method: init.method ?? "GET",
      body: init.body,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.idempotencyKey
          ? { "Idempotency-Key": init.idempotencyKey }
          : {}),
      },
    });

    const text = await response.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }

    if (!response.ok) {
      const error = body as { detail?: string; error_code?: string } | null;
      throw new BachsError(
        error?.detail ?? `Bachs request failed (${response.status})`,
        response.status,
        error?.error_code,
        error?.detail
      );
    }

    return body as T;
  } catch (error) {
    if (error instanceof BachsError) throw error;

    if (error instanceof Error && error.name === "AbortError") {
      throw new BachsError(
        "Bachs did not respond in time",
        504,
        "TIMEOUT"
      );
    }

    throw new BachsError(
      "Could not reach Bachs",
      502,
      "NETWORK_ERROR",
      error instanceof Error ? error.message : undefined
    );
  } finally {
    clearTimeout(timer);
  }
}

export type CreateCheckoutInput = {
  /** Booking total, in naira (or BACHS_CURRENCY). */
  amount: number;
  currency: string;
  /** Our stable payment reference, e.g. PAY-8F3K2M. */
  reference: string;
  appointmentId: string;
  bookingReference: string;
  /** Reused when retrying the same checkout-creation request. */
  idempotencyKey: string;
  customer?: { email?: string | null; name?: string | null };
  /** Optional: Bachs rejects localhost, so omit these during local dev. */
  successUrl?: string;
  cancelUrl?: string;
  expiresInMinutes?: number;
};

/**
 * Create a hosted checkout session. The amount and currency are fixed here,
 * on the server, so the browser cannot change what the customer pays.
 */
export async function createBachsCheckout(
  input: CreateCheckoutInput
): Promise<BachsCheckoutSession> {
  const payload: Record<string, unknown> = {
    // Pure checkout: no catalog product needed.
    pricing: {
      currency: input.currency,
      amount: input.amount.toFixed(2),
      price_type: "fixed",
    },
    reference: input.reference,
    metadata: {
      appointmentId: input.appointmentId,
      bookingReference: input.bookingReference,
    },
    expires_in_minutes: input.expiresInMinutes ?? 30,
  };

  // The overlay never leaves the page, and Bachs rejects localhost URLs. Only
  // send redirects when the app is deployed somewhere publicly reachable.
  if (input.successUrl) payload.success_url = input.successUrl;
  if (input.cancelUrl) payload.cancel_url = input.cancelUrl;

  if (input.customer?.email) {
    payload.customer = {
      email: input.customer.email,
      ...(input.customer.name ? { name: input.customer.name } : {}),
    };
  }

  return request<BachsCheckoutSession>("/v1/checkout-sessions", {
    method: "POST",
    body: JSON.stringify(payload),
    idempotencyKey: input.idempotencyKey,
  });
}

/** Used to re-check an ambiguous webhook before confirming a booking. */
export async function retrieveBachsCheckout(
  checkoutId: string
): Promise<BachsCheckoutDetails> {
  return request<BachsCheckoutDetails>(
    `/v1/checkout-sessions/${encodeURIComponent(checkoutId)}`
  );
}
