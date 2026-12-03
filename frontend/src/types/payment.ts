/** Payment states shown in the booking and admin UIs. */
export type PaymentStatus =
  | "UNPAID"
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "EXPIRED"
  | "UNDERPAID"
  | "CANCELLED"
  | "REFUNDED";

export type PaymentSummary = {
  reference: string;
  status: Exclude<PaymentStatus, "UNPAID">;
  amount: number;
  currency: string;
  checkoutId: string | null;
  paidAt: string | null;
  needsReview: boolean;
};

/** Returned by POST /api/payments/checkout. */
export type CheckoutSession = {
  checkoutUrl: string;
  checkoutId: string;
  reference: string;
  amount: number;
  currency: string;
  expiresAt: string | null;
  paymentStatus: string;
};

/** Returned when the booking was already paid before opening the overlay. */
export type CheckoutAlreadyPaid = {
  alreadyPaid: true;
  paymentStatus: "PAID";
  reference: string;
  amount: number;
  currency: string;
  paidAt: string | null;
};

export type CheckoutResult = CheckoutSession | CheckoutAlreadyPaid;

/** Returned by GET /api/payments/status/:id. */
export type PaymentStatusDTO = {
  id: string;
  reference: string;
  status: string;
  startAt: string;
  endAt: string;
  createdAt: string;
  price: number;
  services: Array<{
    id: string;
    name: string;
    price: number;
    durationMin: number;
  }>;
  paymentStatus: PaymentStatus;
  paidAt: string | null;
  payment: PaymentSummary | null;
};

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid",
  PENDING: "Awaiting payment",
  PAID: "Paid",
  FAILED: "Payment failed",
  EXPIRED: "Checkout expired",
  UNDERPAID: "Underpaid",
  CANCELLED: "Payment cancelled",
  REFUNDED: "Refunded",
};

/* ----------------------------- admin dashboard ---------------------------- */

/** Tabs on /admin/payments. `review` is shown only when flagged payments exist. */
export type AdminPaymentStatusFilter =
  | "all"
  | "open"
  | "succeeded"
  | "failed"
  | "refunded"
  | "review";

export type AdminPaymentSort =
  | "date_desc"
  | "date_asc"
  | "amount_desc"
  | "amount_asc";

/** One row from GET /api/admin/payments. */
export type AdminPayment = {
  id: string;
  reference: string;
  status: PaymentStatus;
  providerStatus: string | null;
  amount: number;
  currency: string;
  method: string | null;
  methodDetail: string | null;
  feeAmount: number | null;
  settlementAmount: number | null;
  customerName: string;
  customerEmail: string | null;
  /** The address the receipt is sent to (the booking's client). */
  receiptEmail: string | null;
  customerPhone: string | null;
  receiptUrl: string | null;
  needsReview: boolean;
  failureReason: string | null;
  createdAt: string;
  paidAt: string | null;
  receiptSentAt: string | null;
  receiptError: string | null;
  checkoutId: string | null;
  chargeId: string | null;
  appointment: {
    id: string;
    reference: string;
    status: string;
    startAt: string;
    endAt: string;
    services: Array<{
      id: string;
      name: string;
      price: number;
      durationMin: number;
    }>;
  };
};

export type AdminPaymentsSummary = {
  counts: {
    all: number;
    open: number;
    succeeded: number;
    failed: number;
    refunded: number;
    review: number;
  };
  totals: {
    collected: number;
    pending: number;
    refunded: number;
    fees: number;
    net: number;
    currency: string;
  };
};

export type AdminPaymentsMeta = {
  page: number;
  limit: number;
  total: number;
  pages: number;
};

export type AdminPaymentsResponse = {
  data: AdminPayment[];
  summary: AdminPaymentsSummary;
  meta: AdminPaymentsMeta;
};

export type AdminPaymentsQuery = {
  search?: string;
  status?: AdminPaymentStatusFilter;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
  sort?: AdminPaymentSort;
};
