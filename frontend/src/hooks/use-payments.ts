"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createCheckout,
  fetchAdminPayments,
  fetchPaymentStatus,
  resendAdminReceipt,
  syncAdminPayment,
  type CreateCheckoutPayload,
} from "@/lib/api/payments";
import type { AdminPaymentsQuery } from "@/types/payment";

export const paymentKeys = {
  all: ["payments"] as const,
  status: (id: string) => [...paymentKeys.all, "status", id] as const,
  admin: () => [...paymentKeys.all, "admin"] as const,
  adminList: (query: AdminPaymentsQuery) =>
    [...paymentKeys.admin(), "list", query] as const,
};

export function useCreateCheckout() {
  return useMutation({
    mutationFn: (payload: CreateCheckoutPayload) => createCheckout(payload),
  });
}

/**
 * Polls the server while a payment is pending. The overlay's browser event is
 * only a hint; the webhook is what actually confirms the booking.
 */
export function usePaymentStatus(
  appointmentId: string | null,
  token: string | null,
  enabled: boolean
) {
  return useQuery({
    queryKey: paymentKeys.status(appointmentId ?? "none"),
    queryFn: () => fetchPaymentStatus(appointmentId!, token!),
    enabled: Boolean(enabled && appointmentId && token),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 3000;

      const settled =
        data.paymentStatus === "PAID" ||
        data.paymentStatus === "FAILED" ||
        data.paymentStatus === "EXPIRED" ||
        data.paymentStatus === "UNDERPAID" ||
        data.paymentStatus === "CANCELLED" ||
        data.paymentStatus === "REFUNDED" ||
        data.status === "CANCELLED" ||
        data.status === "COMPLETED";

      return settled ? false : 3000;
    },
    refetchIntervalInBackground: true,
    staleTime: 0,
  });
}

/* ----------------------------- admin dashboard ---------------------------- */

/**
 * Live payment list for /admin/payments. Keys include the full query, so
 * changing a tab, page or filter asks the server for a fresh slice.
 */
export function useAdminPayments(
  query: AdminPaymentsQuery,
  options: { enabled?: boolean; staleTime?: number } = {}
) {
  return useQuery({
    queryKey: paymentKeys.adminList(query),
    queryFn: () => fetchAdminPayments(query),
    staleTime: options.staleTime ?? 15_000,
    enabled: options.enabled ?? true,
    // Keep the previous page visible while the next one loads.
    placeholderData: (previous) => previous,
  });
}

export function useSyncAdminPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => syncAdminPayment(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentKeys.admin() });
    },
  });
}

export function useResendAdminReceipt() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => resendAdminReceipt(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentKeys.admin() });
    },
  });
}
