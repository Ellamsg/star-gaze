"use client";

import { useEffect, useMemo, useState } from "react";

import { useAdmin } from "@/components/admin/store";
import { Icon } from "@/components/admin/icons";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Money,
  PageHeader,
  Segmented,
  Sheet,
  Skeleton,
  StatCard,
  TextInput,
  cn,
} from "@/components/admin/ui";
import { formatNaira } from "@/data/site";
import {
  formatInstantDay,
  formatInstantTime,
  STUDIO_TIMEZONE,
  dayKey,
  todayKey,
} from "@/lib/date";
import {
  useAdminPayments,
  useResendAdminReceipt,
  useSyncAdminPayment,
} from "@/hooks/use-payments";
import type {
  AdminPayment,
  AdminPaymentSort,
  AdminPaymentStatusFilter,
  PaymentStatus,
} from "@/types/payment";
import type { AdminPaymentsQuery } from "@/types/payment";

/* --------------------------------- helpers -------------------------------- */

const PAGE_SIZE = 25;

type Tone = "neutral" | "pink" | "sky" | "green" | "amber" | "red" | "slate";

const STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: Tone }
> = {
  UNPAID: { label: "Unpaid", tone: "slate" },
  PENDING: { label: "Awaiting payment", tone: "amber" },
  PAID: { label: "Paid", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },
  EXPIRED: { label: "Expired", tone: "slate" },
  UNDERPAID: { label: "Underpaid", tone: "amber" },
  CANCELLED: { label: "Cancelled", tone: "slate" },
  REFUNDED: { label: "Refunded", tone: "pink" },
};

function methodLabel(payment: AdminPayment): string {
  if (!payment.method) return "—";

  const base =
    payment.method === "BANK_TRANSFER"
      ? "Bank transfer"
      : payment.method === "CARD"
        ? "Card"
        : payment.method === "USSD"
          ? "USSD"
          : payment.method
              .toLowerCase()
              .replace(/_/g, " ")
              .replace(/\b\w/g, (letter) => letter.toUpperCase());

  return payment.methodDetail ? `${base} ${payment.methodDetail}` : base;
}

function paymentDate(payment: AdminPayment): string {
  const iso = payment.paidAt ?? payment.createdAt;
  return `${formatInstantDay(iso, STUDIO_TIMEZONE)} · ${formatInstantTime(
    iso,
    STUDIO_TIMEZONE
  )}`;
}

function ReceiptBadge({ payment }: { payment: AdminPayment }) {
  if (payment.status !== "PAID") {
    return <span className="text-[12px] text-muted/70">—</span>;
  }

  if (payment.receiptSentAt) {
    return (
      <Badge tone="green" dot>
        Sent
      </Badge>
    );
  }

  if (payment.receiptError) {
    return (
      <span title={payment.receiptError}>
        <Badge tone="red" dot>
          Failed
        </Badge>
      </span>
    );
  }

  if (!payment.customerEmail) {
    return <Badge tone="slate">No email</Badge>;
  }

  return <Badge tone="amber">Not sent</Badge>;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

/* ----------------------------------- page ---------------------------------- */

export default function PaymentsPage() {
  const { notify } = useAdmin();

  const [status, setStatus] = useState<AdminPaymentStatusFilter>("all");
  const [search, setSearch] = useState("");
  const [range, setRange] = useState<"all" | "today" | "7d" | "30d" | "custom">(
    "all"
  );
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [sort, setSort] = useState<AdminPaymentSort>("date_desc");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(search.trim());
  const syncPayment = useSyncAdminPayment();
  const resendReceipt = useResendAdminReceipt();

  const dates = useMemo(() => {
    const today = todayKey();

    switch (range) {
      case "today":
        return { from: today, to: today };
      case "7d":
        return { from: dayKey(-6), to: today };
      case "30d":
        return { from: dayKey(-29), to: today };
      case "custom":
        return {
          from: customFrom || undefined,
          to: customTo || undefined,
        };
      default:
        return { from: undefined, to: undefined };
    }
  }, [range, customFrom, customTo]);

  const query: AdminPaymentsQuery = {
    status,
    search: debouncedSearch || undefined,
    from: dates.from,
    to: dates.to,
    page,
    limit: PAGE_SIZE,
    sort,
  };

  const { data, error, isPending, isFetching, refetch } =
    useAdminPayments(query);

  const rows = data?.data ?? [];
  const summary = data?.summary;
  const meta = data?.meta;
  const selected = rows.find((payment) => payment.id === selectedId) ?? null;

  // Filters changed while on a later page: come back to the first one.
  // (Handled in each onChange so we never call setState from an effect.)

  const counts = summary?.counts ?? {
    all: 0,
    open: 0,
    succeeded: 0,
    failed: 0,
    refunded: 0,
    review: 0,
  };

  const totals = summary?.totals ?? {
    collected: 0,
    pending: 0,
    refunded: 0,
    fees: 0,
    net: 0,
    currency: "NGN",
  };

  const resetFilters = () => {
    setStatus("all");
    setSearch("");
    setRange("all");
    setCustomFrom("");
    setCustomTo("");
    setSort("date_desc");
    setPage(1);
  };

  const handleSync = async (payment: AdminPayment) => {
    try {
      const result = await syncPayment.mutateAsync(payment.id);
      notify(
        result.synced
          ? `Refreshed ${payment.reference} from Bachs.`
          : "Already up to date.",
        "success"
      );
    } catch (mutationError) {
      notify(errorMessage(mutationError), "danger");
    }
  };

  const handleResend = async (payment: AdminPayment) => {
    if (
      !window.confirm(
        `Send the receipt for ${payment.reference} to ${
          payment.receiptEmail ?? payment.customerEmail ?? "the customer"
        }?`
      )
    ) {
      return;
    }

    try {
      await resendReceipt.mutateAsync(payment.id);
      notify(`Receipt sent for ${payment.reference}.`, "success");
    } catch (mutationError) {
      notify(errorMessage(mutationError), "danger");
    }
  };

  const fetchError = error ? errorMessage(error) : null;
  const busy = syncPayment.isPending || resendReceipt.isPending;
  const from = meta && meta.total > 0 ? (meta.page - 1) * meta.limit + 1 : 0;
  const to = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

  const selectClass =
    "h-10 rounded-full border border-hairline/60 bg-surface/70 px-4 text-[13px] text-cream outline-none transition focus:border-pink/40";

  return (
    <div>
      <PageHeader
        eyebrow="The money"
        title="Payments"
        accent="& takings"
        description="Every Bachs payment, loaded live. Amounts, payment method, fees and settlement — without opening the Bachs dashboard."
        action={
          <Button
            variant="secondary"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            {isFetching ? "Refreshing…" : "Refresh"}
          </Button>
        }
      />

      <div className="no-scrollbar -mx-4 mb-5 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-4">
        <StatCard
          accent
          label="Collected"
          value={formatNaira(totals.collected)}
          hint={`${counts.succeeded} successful payment${
            counts.succeeded === 1 ? "" : "s"
          }`}
          icon="wallet"
        />
        <StatCard
          label="Net settled"
          value={formatNaira(totals.net)}
          hint={`After ${formatNaira(totals.fees)} in Bachs fees`}
          icon="chart"
        />
        <StatCard
          label="Open"
          value={formatNaira(totals.pending)}
          hint={`${counts.open} checkout${counts.open === 1 ? "" : "s"} waiting`}
          icon="clock"
        />
        <StatCard
          label="Refunded"
          value={formatNaira(totals.refunded)}
          hint={`${counts.refunded} refund${counts.refunded === 1 ? "" : "s"}`}
          icon="refund"
        />
      </div>

      {counts.review > 0 && status !== "review" ? (
        <button
          type="button"
          onClick={() => {
            setStatus("review");
            setPage(1);
          }}
          className="mb-4 flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-300/25 bg-amber-300/10 px-4 py-3 text-left text-[13px] text-amber-100 transition hover:bg-amber-300/15"
        >
          <span className="flex items-center gap-2">
            <Icon name="bell" size={15} />
            {counts.review} payment{counts.review === 1 ? "" : "s"} need a
            second look.
          </span>
          <Icon name="chevronRight" size={15} />
        </button>
      ) : null}

      <div className="space-y-3">
        <Segmented<AdminPaymentStatusFilter>
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "open", label: "Open", count: counts.open },
            {
              value: "succeeded",
              label: "Succeeded",
              count: counts.succeeded,
            },
            { value: "failed", label: "Failed", count: counts.failed },
            { value: "refunded", label: "Refunded", count: counts.refunded },
            ...(counts.review > 0
              ? ([
                  {
                    value: "review",
                    label: "Needs review",
                    count: counts.review,
                  },
                ] as const)
              : []),
          ]}
        />

        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative lg:w-72">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
            />
            <TextInput
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Name, email or reference"
              className="h-10 pl-10 text-[13px]"
              aria-label="Search payments"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by payment date"
              value={range}
              onChange={(event) => {
                setRange(
                  event.target.value as
                    | "all"
                    | "today"
                    | "7d"
                    | "30d"
                    | "custom"
                );
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="all">Any date</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="custom">Custom range</option>
            </select>

            <select
              aria-label="Sort payments"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as AdminPaymentSort);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="date_desc">Newest first</option>
              <option value="date_asc">Oldest first</option>
              <option value="amount_desc">Highest amount</option>
              <option value="amount_asc">Lowest amount</option>
            </select>
          </div>
        </div>

        {range === "custom" ? (
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-[11px] uppercase tracking-[0.14em] text-muted">
              From
              <input
                type="date"
                value={customFrom}
                max={customTo || undefined}
                onChange={(event) => {
                  setCustomFrom(event.target.value);
                  setPage(1);
                }}
                className={cn(selectClass, "text-cream")}
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] uppercase tracking-[0.14em] text-muted">
              To
              <input
                type="date"
                value={customTo}
                min={customFrom || undefined}
                onChange={(event) => {
                  setCustomTo(event.target.value);
                  setPage(1);
                }}
                className={cn(selectClass, "text-cream")}
              />
            </label>
          </div>
        ) : null}
      </div>

      {fetchError ? (
        <div className="mt-4 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200">
          <p>{fetchError}</p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-3"
            onClick={() => void refetch()}
          >
            Try again
          </Button>
        </div>
      ) : isPending ? (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-10" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : (
        <>
          <p className="mt-4 text-xs text-muted">
            {meta && meta.total > 0
              ? `Showing ${from}–${to} of ${meta.total} payment${
                  meta.total === 1 ? "" : "s"
                }`
              : "0 payments"}
            {isFetching ? " · updating…" : ""}
          </p>

          {rows.length === 0 ? (
            <div className="mt-3">
              <EmptyState
                icon="wallet"
                title="Nothing here"
                body="No payments match these filters. Try another tab, date or search."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="mt-3 hidden overflow-x-auto rounded-[26px] border border-hairline/60 md:block">
                <table className="w-full min-w-[880px] border-collapse text-left text-[13px]">
                  <thead className="bg-white/[0.03] text-[10px] uppercase tracking-[0.14em] text-muted">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Method</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Settlement</th>
                      <th className="px-4 py-3 font-semibold">Receipt</th>
                      <th className="w-8 px-2 py-3" aria-label="Open" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((payment) => {
                      const metaStatus = STATUS_META[payment.status];

                      return (
                        <tr
                          key={payment.id}
                          onClick={() => setSelectedId(payment.id)}
                          className="cursor-pointer border-t border-hairline/40 transition-colors hover:bg-white/[0.03]"
                        >
                          <td className="whitespace-nowrap px-4 py-3">
                            <span className="font-medium text-cream">
                              <Money value={payment.amount} />
                            </span>
                            <span className="ml-1 text-[11px] text-muted">
                              {payment.currency}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <Badge tone={metaStatus.tone} dot>
                              {metaStatus.label}
                            </Badge>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-cream/90">
                            {methodLabel(payment)}
                          </td>
                          <td className="max-w-[220px] px-4 py-3">
                            <p className="truncate font-medium text-cream">
                              {payment.customerName}
                            </p>
                            <p className="truncate text-[11px] text-muted">
                              {payment.customerEmail ?? "No email"}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-cream/90">
                            {paymentDate(payment)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {payment.settlementAmount === null ? (
                              <span className="text-muted/70">—</span>
                            ) : (
                              <>
                                <span className="text-cream/90">
                                  <Money value={payment.settlementAmount} />
                                </span>
                                {payment.feeAmount !== null ? (
                                  <span className="block text-[11px] text-muted">
                                    Fee <Money value={payment.feeAmount} />
                                  </span>
                                ) : null}
                              </>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <ReceiptBadge payment={payment} />
                          </td>
                          <td className="px-2 py-3 text-muted">
                            <Icon name="chevronRight" size={15} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <ul className="mt-3 space-y-2 md:hidden">
                {rows.map((payment) => {
                  const metaStatus = STATUS_META[payment.status];

                  return (
                    <li key={payment.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(payment.id)}
                        className="w-full text-left"
                      >
                        <Card className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate font-medium text-cream">
                                {payment.customerName}
                              </p>
                              <p className="truncate text-[12px] text-muted">
                                {payment.customerEmail ?? "No email"}
                              </p>
                            </div>
                            <p className="shrink-0 font-display text-lg leading-none text-cream">
                              <Money value={payment.amount} />
                            </p>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Badge tone={metaStatus.tone} dot>
                              {metaStatus.label}
                            </Badge>
                            <span className="text-[11px] text-muted">
                              {methodLabel(payment)}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-hairline/50 pt-3 text-[11px] text-muted">
                            <span>{paymentDate(payment)}</span>
                            <ReceiptBadge payment={payment} />
                          </div>
                        </Card>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {meta && meta.pages > 1 ? (
                <div className="mt-4 flex items-center justify-between gap-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={meta.page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    ← Previous
                  </Button>
                  <span className="text-[12px] text-muted">
                    Page {meta.page} of {meta.pages}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={meta.page >= meta.pages}
                    onClick={() =>
                      setPage((current) => Math.min(meta.pages, current + 1))
                    }
                  >
                    Next →
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </>
      )}

      <Sheet
        open={selected !== null}
        onClose={() => setSelectedId(null)}
        title="Payment detail"
        description={selected ? `Payment ${selected.reference}` : undefined}
        wide
        footer={
          selected ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                className="sm:flex-1"
                icon="wallet"
                loading={syncPayment.isPending}
                disabled={busy || !selected.checkoutId}
                onClick={() => void handleSync(selected)}
              >
                Sync from Bachs
              </Button>
              <Button
                className="sm:flex-1"
                icon="check"
                loading={resendReceipt.isPending}
                disabled={busy || selected.status !== "PAID"}
                onClick={() => void handleResend(selected)}
              >
                Resend receipt
              </Button>
            </div>
          ) : null
        }
      >
        {selected ? (
          <PaymentDetail
            payment={selected}
            onOpenImage={(url) => window.open(url, "_blank", "noopener")}
          />
        ) : null}
      </Sheet>
    </div>
  );
}

/* --------------------------------- detail --------------------------------- */

function PaymentDetail({
  payment,
  onOpenImage,
}: {
  payment: AdminPayment;
  onOpenImage: (url: string) => void;
}) {
  const metaStatus = STATUS_META[payment.status];
  const servicesTotal = payment.appointment.services.reduce(
    (total, service) => total + service.price,
    0
  );

  return (
    <div className="space-y-4 pb-2">
      <div className="rounded-2xl border border-hairline/60 bg-canvas/30 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted">
              Amount
            </p>
            <p className="mt-0.5 font-display text-2xl text-cream">
              <Money value={payment.amount} />
            </p>
          </div>
          <Badge tone={metaStatus.tone} dot>
            {metaStatus.label}
          </Badge>
        </div>

        {payment.needsReview ? (
          <p className="mt-3 rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-[12px] text-amber-100">
            Flagged for review
            {payment.failureReason ? ` · ${payment.failureReason}` : ""}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <DetailRow label="Customer">
          <p className="text-[13px] text-cream">{payment.customerName}</p>
          <p className="break-all text-[11px] text-muted">
            {payment.customerEmail ?? "No email on file"}
          </p>
          {payment.customerPhone ? (
            <p className="text-[11px] text-muted">{payment.customerPhone}</p>
          ) : null}
        </DetailRow>

        <DetailRow label="Method">
          <p className="text-[13px] text-cream">{methodLabel(payment)}</p>
          <p className="text-[11px] text-muted">{payment.currency}</p>
        </DetailRow>

        <DetailRow label="Paid">
          <p className="text-[13px] text-cream">{paymentDate(payment)}</p>
          <p className="text-[11px] text-muted">
            {payment.paidAt ? "Bachs paid time" : "Created, not paid yet"}
          </p>
        </DetailRow>

        <DetailRow label="Settlement">
          <p className="text-[13px] text-cream">
            {payment.settlementAmount === null ? (
              "—"
            ) : (
              <Money value={payment.settlementAmount} />
            )}
          </p>
          <p className="text-[11px] text-muted">
            Fee{" "}
            {payment.feeAmount === null ? "—" : <Money value={payment.feeAmount} />}
          </p>
        </DetailRow>
      </div>

      <div className="rounded-2xl border border-hairline/60 bg-canvas/30 px-3.5 py-3">
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
          Appointment
        </p>
        <p className="mt-1 text-[13px] text-cream">
          {formatInstantDay(payment.appointment.startAt, STUDIO_TIMEZONE)} ·{" "}
          {formatInstantTime(payment.appointment.startAt, STUDIO_TIMEZONE)}
        </p>
        <p className="mt-1 text-[11px] text-muted">
          Booking{" "}
          <span className="text-cream/80">{payment.appointment.reference}</span>
          {" · "}
          {payment.appointment.status.toLowerCase().replace(/_/g, " ")}
        </p>

        <ul className="mt-3 space-y-1.5 border-t border-hairline/50 pt-3">
          {payment.appointment.services.map((service) => (
            <li
              key={service.id}
              className="flex items-center justify-between gap-3 text-[13px]"
            >
              <span className="text-cream/90">{service.name}</span>
              <span className="shrink-0 tabular-nums text-muted">
                <Money value={service.price} />
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center justify-between border-t border-hairline/50 pt-2 text-[13px]">
          <span className="text-muted">Services total</span>
          <span className="font-medium text-cream">
            <Money value={servicesTotal} />
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-hairline/60 bg-canvas/30 px-3.5 py-3">
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
          Receipt
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <ReceiptBadge payment={payment} />
          {payment.receiptSentAt ? (
            <span className="text-[11px] text-muted">
              {formatInstantDay(payment.receiptSentAt, STUDIO_TIMEZONE)} ·{" "}
              {formatInstantTime(payment.receiptSentAt, STUDIO_TIMEZONE)}
            </span>
          ) : null}
        </div>
        {payment.receiptEmail ? (
          <p className="mt-1.5 break-all text-[11px] text-muted">
            To {payment.receiptEmail}
          </p>
        ) : null}
        {payment.receiptError ? (
          <p className="mt-2 break-words rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
            {payment.receiptError}
          </p>
        ) : null}
        {payment.receiptUrl ? (
          <button
            type="button"
            onClick={() => onOpenImage(payment.receiptUrl!)}
            className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-pink hover:underline"
          >
            View Bachs receipt <Icon name="arrowUpRight" size={13} />
          </button>
        ) : null}
      </div>

      <div className="grid gap-2">
        <DetailRow label="Payment reference">
          <p className="break-all font-mono text-[12px] text-cream/90">
            {payment.reference}
          </p>
        </DetailRow>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <DetailRow label="Checkout ID">
            <p className="break-all font-mono text-[11px] text-cream/80">
              {payment.checkoutId ?? "—"}
            </p>
          </DetailRow>
          <DetailRow label="Charge ID">
            <p className="break-all font-mono text-[11px] text-cream/80">
              {payment.chargeId ?? "—"}
            </p>
          </DetailRow>
        </div>
        {payment.providerStatus ? (
          <DetailRow label="Bachs status">
            <p className="text-[12px] text-cream/80">{payment.providerStatus}</p>
          </DetailRow>
        ) : null}
      </div>
    </div>
  );
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-hairline/60 bg-canvas/30 px-3.5 py-2.5">
      <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
        {label}
      </p>
      <div className="mt-1">{children}</div>
    </div>
  );
}
