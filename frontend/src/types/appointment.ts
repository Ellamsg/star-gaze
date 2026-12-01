import type { PaymentStatus, PaymentSummary } from "./payment";

/** Lifecycle statuses used by the admin UI. */
export const appointmentStatuses = [
  "pending",
  "confirmed",
  "completed",
  "cancelled",
  "no_show",
] as const;

export type AppointmentStatus = (typeof appointmentStatuses)[number];

export const appointmentStatusLabels: Record<AppointmentStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No show",
};

/** Status values exactly as the API/Prisma returns them. */
export const appointmentApiStatuses = [
  "PENDING",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
] as const;

export type AppointmentApiStatus = (typeof appointmentApiStatuses)[number];

export const appointmentStatusToApi: Record<
  AppointmentStatus,
  AppointmentApiStatus
> = {
  pending: "PENDING",
  confirmed: "CONFIRMED",
  completed: "COMPLETED",
  cancelled: "CANCELLED",
  no_show: "NO_SHOW",
};

export const appointmentStatusFromApi: Record<
  AppointmentApiStatus,
  AppointmentStatus
> = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  NO_SHOW: "no_show",
};

/** Shape returned by POST /api/appointments */
/** One service line on a booking, with the price frozen at booking time. */
export type BookedService = {
  id: string;
  name: string;
  price: number;
  durationMin: number;
};

export type AppointmentDTO = {
  id: string;
  reference: string;
  manageToken: string;
  status: string;
  startAt: string;
  endAt: string;
  /** When the booking was made. Distinct from `startAt` (the chair time). */
  createdAt: string;
  price: number;
  /** Per-service lines taken from the saved appointment items. */
  services: BookedService[];
  paymentStatus: PaymentStatus;
  payment: PaymentSummary | null;
};

/** Body sent to POST /api/appointments */
export type CreateAppointmentPayload = {
  /** Calendar date in the studio timezone, e.g. "2026-12-01". */
  date: string;
  /** 24-hour start time, e.g. "10:30". */
  time: string;
  serviceIds: string[];
  name: string;
  phone: string;
  email?: string;
  note?: string;
  photoIds?: string[];
  /** Generated once per booking attempt and reused on retry. */
  idempotencyKey?: string;
};

/** React Hook Form values — guest details step */
export type GuestFormValues = {
  name: string;
  phone: string;
  email: string;
  note: string;
};

/** Row returned by GET /api/appointments (admin only — no manageToken). */
export type AdminAppointmentDTO = {
  id: string;
  reference: string;
  status: AppointmentApiStatus;
  startAt: string;
  endAt: string;
  price: number;
  notes: string | null;
  createdAt: string;
  client: {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string | null;
    phone: string | null;
  };
  staff: { id: string; name: string } | null;
  slot: { id: string; startAt: string; endAt: string } | null;
  items: Array<{
    id: string;
    price: number;
    durationMin: number;
    service: { id: string; name: string };
  }>;
  photos: Array<{ id: string; url: string }>;
  payment: PaymentSummary | null;
};

/** Body sent to PATCH /api/appointments/:id/status */
export type UpdateAppointmentStatusPayload = {
  status: AppointmentApiStatus;
};

/** Appointment plus the derived fields the admin list renders. */
export type AppointmentAdminRow = AdminAppointmentDTO & {
  date: string;
  time: string;
  /** When the booking was made, split for display. */
  bookedDate: string;
  bookedTime: string;
  statusUi: AppointmentStatus;
  clientName: string;
  serviceNames: string;
  totalDurationMin: number;
  photo?: string;
};

export type AppointmentStatusFilter = "all" | AppointmentStatus;
