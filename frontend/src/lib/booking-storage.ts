import type { BookedService } from "@/types/appointment";
import type { DayOption } from "@/types/booking";

const STORAGE_KEY = "petal.booking.v1";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Everything the confirmation screen needs. Kept in localStorage so a reload
 * (or a lost connection after payment) does not lose the booking or its
 * payment retry key.
 */
export type BookingSnapshot = {
  id: string;
  reference: string;
  manageToken: string;
  services: BookedService[];
  total: number;
  day: DayOption;
  time: string;
  createdAt: string;
  name: string;
  phone: string;
  note: string;
  photoName: string | null;
  /** Idempotency key used to create the booking. */
  bookingKey: string;
  /** Key for the current checkout attempt; reused when a request is retried. */
  paymentKey: string | null;
  savedAt: number;
};

function isService(value: unknown): value is BookedService {
  if (typeof value !== "object" || value === null) return false;
  const service = value as Record<string, unknown>;
  return (
    typeof service.id === "string" &&
    typeof service.name === "string" &&
    typeof service.price === "number" &&
    typeof service.durationMin === "number"
  );
}

function isDay(value: unknown): value is DayOption {
  if (typeof value !== "object" || value === null) return false;
  const day = value as Record<string, unknown>;
  return (
    typeof day.id === "string" &&
    typeof day.weekday === "string" &&
    typeof day.day === "string" &&
    typeof day.month === "string"
  );
}

function isSnapshot(value: unknown): value is BookingSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const snapshot = value as Record<string, unknown>;

  return (
    typeof snapshot.id === "string" &&
    typeof snapshot.reference === "string" &&
    typeof snapshot.manageToken === "string" &&
    Array.isArray(snapshot.services) &&
    snapshot.services.every(isService) &&
    typeof snapshot.total === "number" &&
    isDay(snapshot.day) &&
    typeof snapshot.time === "string" &&
    typeof snapshot.createdAt === "string" &&
    typeof snapshot.name === "string" &&
    typeof snapshot.phone === "string" &&
    typeof snapshot.note === "string" &&
    (snapshot.photoName === null || typeof snapshot.photoName === "string") &&
    typeof snapshot.bookingKey === "string" &&
    (snapshot.paymentKey === null || typeof snapshot.paymentKey === "string") &&
    typeof snapshot.savedAt === "number"
  );
}

export function loadBooking(): BookingSnapshot | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!isSnapshot(parsed)) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    if (Date.now() - parsed.savedAt > MAX_AGE_MS) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function saveBooking(snapshot: BookingSnapshot): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    /* storage blocked — the booking still works for this session */
  }
}

export function clearBooking(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable — nothing to clear */
  }
}
