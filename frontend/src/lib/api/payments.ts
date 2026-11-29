import apiClient from "./client";
import type { ApiResponse } from "@/types/api";
import type {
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
