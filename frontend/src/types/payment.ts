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
