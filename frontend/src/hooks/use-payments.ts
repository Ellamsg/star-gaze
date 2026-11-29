"use client";

import { useMutation, useQuery } from "@tanstack/react-query";

import {
  createCheckout,
  fetchPaymentStatus,
  type CreateCheckoutPayload,
} from "@/lib/api/payments";

export const paymentKeys = {
  all: ["payments"] as const,
  status: (id: string) => [...paymentKeys.all, "status", id] as const,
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
