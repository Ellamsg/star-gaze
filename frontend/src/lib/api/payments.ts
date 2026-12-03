import apiClient from "./client";
import type { ApiResponse } from "@/types/api";
import type {
  AdminPaymentsQuery,
  AdminPaymentsResponse,
  CheckoutResult,
  PaymentStatusDTO,
} from "@/types/payment";

export type CreateCheckoutPayload = {
  appointmentId: string;
  manageToken: string;
  /** Generated once per checkout attempt and reused on retry. */
  idempotencyKey: string;
};

export async function createCheckout(
  payload: CreateCheckoutPayload
): Promise<CheckoutResult> {
  const response = await apiClient.post<ApiResponse<CheckoutResult>>(
    "/api/payments/checkout",
    payload
  );
  return response.data.data;
}

export async function fetchPaymentStatus(
  appointmentId: string,
  token: string
): Promise<PaymentStatusDTO> {
  const response = await apiClient.get<ApiResponse<PaymentStatusDTO>>(
    `/api/payments/status/${appointmentId}`,
    { params: { token } }
  );
  return response.data.data;
}

/* ----------------------------- admin dashboard ---------------------------- */

export async function fetchAdminPayments(
  query: AdminPaymentsQuery
): Promise<AdminPaymentsResponse> {
  const response = await apiClient.get<AdminPaymentsResponse>(
    "/api/admin/payments",
    { params: query }
  );
  return response.data;
}

export async function syncAdminPayment(
  id: string
): Promise<{ synced: boolean }> {
  const response = await apiClient.post<ApiResponse<{ synced: boolean }>>(
    `/api/admin/payments/${id}/sync`
  );
  return response.data.data;
}

export async function resendAdminReceipt(
  id: string
): Promise<{ sent: boolean; messageId: string | null }> {
  const response = await apiClient.post<
    ApiResponse<{ sent: boolean; messageId: string | null }>
  >(`/api/admin/payments/${id}/resend-receipt`);
  return response.data.data;
}
