import type { Request, Response } from "express";

import { Prisma } from "../generated/prisma/client";
import { PaymentStatus } from "../generated/prisma/enums";
import { sendBookingReceipt } from "../lib/email";
import { HttpError } from "../lib/http-error";
import { syncError, syncPaymentFromBachs } from "../lib/payment-sync";
import { prisma } from "../lib/prisma";
import { addDaysToKey, zonedStartOfDay } from "../lib/timezone";
import type { AdminPaymentsQuery } from "../validators/admin-payment.schema";

const FAILED_STATUSES = [
  PaymentStatus.FAILED,
  PaymentStatus.EXPIRED,
  PaymentStatus.CANCELLED,
  PaymentStatus.UNDERPAID,
];

const paymentInclude = {
  appointment: {
    include: {
      client: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
        },
      },
      items: {
        include: { service: { select: { name: true } } },
        orderBy: { id: "asc" },
      },
    },
  },
} satisfies Prisma.PaymentInclude;

type PaymentWithAppointment = Prisma.PaymentGetPayload<{
  include: typeof paymentInclude;
}>;

function numberOrNull(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value);
}

function clientName(payment: PaymentWithAppointment): string {
  const client = payment.appointment.client;
  return (
    [client.firstName, client.lastName].filter(Boolean).join(" ") || "Guest"
  );
}

function adminPaymentDto(payment: PaymentWithAppointment) {
  return {
    id: payment.id,
    reference: payment.reference,
    status: payment.status,
    providerStatus: payment.providerStatus,
    amount: Number(payment.amount),
    currency: payment.currency,
    method: payment.method,
    methodDetail: payment.methodDetail,
    feeAmount: numberOrNull(payment.feeAmount),
    settlementAmount: numberOrNull(payment.settlementAmount),
    customerName: payment.customerName ?? clientName(payment),
    customerEmail: payment.customerEmail ?? payment.appointment.client.email,
    /** The address the receipt actually goes to (the booking's client). */
    receiptEmail: payment.appointment.client.email,
    customerPhone: payment.appointment.client.phone,
    receiptUrl: payment.receiptUrl,
    needsReview: payment.needsReview,
    failureReason: payment.failureReason,
    createdAt: payment.createdAt.toISOString(),
    paidAt: payment.paidAt?.toISOString() ?? null,
    receiptSentAt: payment.receiptSentAt?.toISOString() ?? null,
    receiptError: payment.receiptError,
    checkoutId: payment.checkoutId,
    chargeId: payment.chargeId,
    appointment: {
      id: payment.appointment.id,
      reference: payment.appointment.reference,
      status: payment.appointment.status,
      startAt: payment.appointment.startAt.toISOString(),
      endAt: payment.appointment.endAt.toISOString(),
      services: payment.appointment.items.map((item) => ({
        id: item.id,
        name: item.service.name,
        price: Number(item.price),
        durationMin: item.durationMin,
      })),
    },
  };
}

function statusWhere(
  status: AdminPaymentsQuery["status"]
): Prisma.PaymentWhereInput | null {
  switch (status) {
    case "open":
      return { status: PaymentStatus.PENDING };
    case "succeeded":
      return { status: PaymentStatus.PAID };
    case "failed":
      return { status: { in: FAILED_STATUSES } };
    case "refunded":
      return { status: PaymentStatus.REFUNDED };
    case "review":
      return { needsReview: true };
    default:
      return null;
  }
}

function dateRange(
  from: string | undefined,
  to: string | undefined
): Prisma.DateTimeFilter | null {
  if (!from && !to) return null;

  return {
    ...(from ? { gte: zonedStartOfDay(from) } : {}),
    ...(to ? { lt: zonedStartOfDay(addDaysToKey(to, 1)) } : {}),
  };
}

/* ---------------------- GET /api/admin/payments ---------------------- */

export async function listAdminPayments(
  req: Request,
  res: Response
): Promise<void> {
  const query = req.query as unknown as AdminPaymentsQuery;
  const filters: Prisma.PaymentWhereInput[] = [];

  if (query.search) {
    const term = query.search;
    filters.push({
      OR: [
        { reference: { contains: term, mode: "insensitive" } },
        { checkoutId: { contains: term, mode: "insensitive" } },
        { chargeId: { contains: term, mode: "insensitive" } },
        { customerName: { contains: term, mode: "insensitive" } },
        { customerEmail: { contains: term, mode: "insensitive" } },
        { appointment: { reference: { contains: term, mode: "insensitive" } } },
        {
          appointment: {
            client: {
              firstName: { contains: term, mode: "insensitive" },
            },
          },
        },
        {
          appointment: {
            client: {
              lastName: { contains: term, mode: "insensitive" },
            },
          },
        },
        {
          appointment: {
            client: { email: { contains: term, mode: "insensitive" } },
          },
        },
        {
          appointment: {
            client: { phone: { contains: term, mode: "insensitive" } },
          },
        },
      ],
    });
  }

  const range = dateRange(query.from, query.to);
  if (range) {
    // Succeeded refunds/receipts use paidAt. Open and failed attempts have no
    // paidAt, so their creation date is the only useful date.
    filters.push({
      OR: [{ paidAt: range }, { paidAt: null, createdAt: range }],
    });
  }

  const baseWhere: Prisma.PaymentWhereInput =
    filters.length > 0 ? { AND: filters } : {};

  const statusFilter = statusWhere(query.status);
  const listWhere: Prisma.PaymentWhereInput = statusFilter
    ? { AND: [baseWhere, statusFilter] }
    : baseWhere;

  const orderBy:
    | Prisma.PaymentOrderByWithRelationInput
    | Prisma.PaymentOrderByWithRelationInput[] =
    query.sort === "amount_asc"
      ? { amount: "asc" }
      : query.sort === "amount_desc"
        ? { amount: "desc" }
        : query.sort === "date_asc"
          ? [
              { paidAt: { sort: "asc", nulls: "last" } },
              { createdAt: "asc" },
            ]
          : [
              { paidAt: { sort: "desc", nulls: "last" } },
              { createdAt: "desc" },
            ];

  const [rows, total, grouped, reviewCount, currencies] = await Promise.all([
    prisma.payment.findMany({
      where: listWhere,
      include: paymentInclude,
      orderBy,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.payment.count({ where: listWhere }),
    prisma.payment.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
      _sum: { amount: true, feeAmount: true, settlementAmount: true },
    }),
    prisma.payment.count({
      where: { AND: [baseWhere, { needsReview: true }] },
    }),
    prisma.payment.findMany({
      where: baseWhere,
      select: { currency: true },
      take: 1,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const byStatus = new Map(grouped.map((group) => [group.status, group]));

  const countFor = (statuses: PaymentStatus[]): number =>
    statuses.reduce(
      (sum, status) => sum + (byStatus.get(status)?._count._all ?? 0),
      0
    );

  const sumFor = (statuses: PaymentStatus[], field: "amount" | "feeAmount" | "settlementAmount"): number =>
    statuses.reduce(
      (sum, status) =>
        sum + Number(byStatus.get(status)?._sum[field] ?? 0),
      0
    );

  const all = grouped.reduce((sum, group) => sum + group._count._all, 0);
  const collected = sumFor([PaymentStatus.PAID], "amount");
  const pending = sumFor([PaymentStatus.PENDING], "amount");
  const refunded = sumFor([PaymentStatus.REFUNDED], "amount");
  const fees = sumFor([PaymentStatus.PAID], "feeAmount");
  const summary = {
    counts: {
      all,
      open: countFor([PaymentStatus.PENDING]),
      succeeded: countFor([PaymentStatus.PAID]),
      failed: countFor(FAILED_STATUSES),
      refunded: countFor([PaymentStatus.REFUNDED]),
      review: reviewCount,
    },
    totals: {
      collected,
      pending,
      refunded,
      fees,
      // Some older PAID rows may not have Bachs fee data yet. Using gross
      // minus known fees keeps the total correct instead of only summing the
      // rows that have already been synced.
      net: Math.max(0, collected - fees),
      currency: currencies[0]?.currency ?? "NGN",
    },
  };

  res.json({
    data: rows.map(adminPaymentDto),
    summary,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.max(1, Math.ceil(total / query.limit)),
    },
  });
}

/* ---------------- POST /api/admin/payments/:id/sync ---------------- */

export async function syncAdminPayment(
  req: Request,
  res: Response
): Promise<void> {
  const id = String(req.params.id);

  try {
    const result = await syncPaymentFromBachs(id, { force: true });
    res.json({ data: result });
  } catch (error) {
    throw syncError(error);
  }
}

/* --------------- POST /api/admin/payments/:id/resend-receipt ---------------- */

export async function resendAdminReceipt(
  req: Request,
  res: Response
): Promise<void> {
  const id = String(req.params.id);

  const payment = await prisma.payment.findUnique({
    where: { id },
    select: { id: true, status: true },
  });

  if (!payment) throw new HttpError(404, "Payment not found");
  if (payment.status !== PaymentStatus.PAID) {
    throw new HttpError(400, "Only a paid payment can send a receipt.");
  }

  const result = await sendBookingReceipt(id, { force: true });
  if (!result.sent) {
    throw new HttpError(400, result.error ?? "Could not send the receipt.");
  }

  res.json({
    data: { sent: true, messageId: result.messageId ?? null },
  });
}
