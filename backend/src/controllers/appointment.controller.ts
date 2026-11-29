import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import {
  appointmentsForDay,
  buildOpenTimes,
  getDayState,
} from "../lib/availability";
import { verifyPhotos } from "../lib/cloudinary";
import { prisma } from "../lib/prisma";
import { HttpError } from "../lib/http-error";
import { minutesFromTime } from "../lib/timezone";
import type {
  CreateAppointmentInput,
  UpdateAppointmentStatusInput,
} from "../validators/appointment.schema";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const PAYMENT_HOLD_MINUTES = Math.max(
  5,
  Number(process.env.PAYMENT_HOLD_MINUTES ?? 30) || 30
);

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/** "PL-8F3K2M" — short enough to read over the phone. */
function makeReference(): string {
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return `PL-${code}`;
}

/** "0803 123 4567" -> "+2348031234567". Change 234 if not Nigeria. */
function normalizePhone(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `234${digits.slice(1)}`;
  if (!digits.startsWith("234")) digits = `234${digits}`;
  return `+${digits}`;
}

async function cancelRecord(appointment: {
  id: string;
  status: string;
  slotId: string | null;
}): Promise<void> {
  if (appointment.status === "COMPLETED") {
    throw new HttpError(409, "Completed bookings cannot be cancelled.");
  }

  const paid = await prisma.payment.findFirst({
    where: { appointmentId: appointment.id, status: "PAID" },
    select: { id: true },
  });

  await prisma.$transaction([
    prisma.appointment.update({
      where: { id: appointment.id },
      // Clear slotId so the reopened slot can be booked again (slotId is unique).
      data: { status: "CANCELLED", slotId: null },
    }),
    ...(appointment.slotId
      ? [
          prisma.availabilitySlot.update({
            where: { id: appointment.slotId },
            data: { status: "OPEN" },
          }),
        ]
      : []),
    ...(paid
      ? [
          prisma.payment.update({
            where: { id: paid.id },
            data: {
              needsReview: true,
              failureReason:
                "Booking cancelled after payment — refund may be due.",
            },
          }),
        ]
      : []),
  ]);
}

/* ------------------------ admin DTO (GET list) ------------------------ */

type AppointmentRow = {
  id: string;
  reference: string;
  status: string;
  startAt: Date;
  endAt: Date;
  price: unknown; // Prisma Decimal
  notes: string | null;
  createdAt: Date;
  client: {
    id: string;
    firstName: string;
    lastName: string | null;
    email: string | null;
    phone: string | null;
  };
  staff: { id: string; name: string } | null;
  slot: { id: string; startAt: Date; endAt: Date } | null;
  items: Array<{
    id: string;
    price: unknown;
    durationMin: number;
    service: { id: string; name: string };
  }>;
  photos: Array<{ id: string; url: string }>;
  payments: Array<{
    id: string;
    reference: string;
    status: string;
    amount: unknown;
    currency: string;
    checkoutId: string | null;
    paidAt: Date | null;
    needsReview: boolean;
  }>;
};

/**
 * Admin list shape. Deliberately omits manageToken: that token is the client's
 * proof for cancelling a booking and has no place in the dashboard.
 */
function toAdminDto(appointment: AppointmentRow) {
  return {
    id: appointment.id,
    reference: appointment.reference,
    status: appointment.status,
    startAt: appointment.startAt.toISOString(),
    endAt: appointment.endAt.toISOString(),
    price: Number(appointment.price),
    notes: appointment.notes,
    createdAt: appointment.createdAt.toISOString(),
    client: {
      id: appointment.client.id,
      firstName: appointment.client.firstName,
      lastName: appointment.client.lastName,
      email: appointment.client.email,
      phone: appointment.client.phone,
    },
    staff: appointment.staff
      ? { id: appointment.staff.id, name: appointment.staff.name }
      : null,
    slot: appointment.slot
      ? {
          id: appointment.slot.id,
          startAt: appointment.slot.startAt.toISOString(),
          endAt: appointment.slot.endAt.toISOString(),
        }
      : null,
    items: appointment.items.map((item) => ({
      id: item.id,
      price: Number(item.price),
      durationMin: item.durationMin,
      service: { id: item.service.id, name: item.service.name },
    })),
    photos: appointment.photos.map((photo) => ({
      id: photo.id,
      url: photo.url,
    })),
    payment: appointment.payments[0]
      ? {
          reference: appointment.payments[0].reference,
          status: appointment.payments[0].status,
          amount: Number(appointment.payments[0].amount),
          currency: appointment.payments[0].currency,
          checkoutId: appointment.payments[0].checkoutId,
          paidAt:
            appointment.payments[0].paidAt?.toISOString() ?? null,
          needsReview: appointment.payments[0].needsReview,
        }
      : null,
  };
}

/* --------------------- public DTO (booking response) --------------------- */

type PublicAppointmentRow = {
  id: string;
  reference: string;
  manageToken: string;
  status: string;
  startAt: Date;
  endAt: Date;
  createdAt: Date;
  price: unknown;
  items: Array<{
    price: unknown;
    durationMin: number;
    service: { id: string; name: string };
  }>;
  payments: Array<{
    reference: string;
    status: string;
    amount: unknown;
    currency: string;
    checkoutId: string | null;
    paidAt: Date | null;
    needsReview: boolean;
  }>;
};

function toPublicDto(appointment: PublicAppointmentRow) {
  const paid = appointment.payments.find(
    (payment) => payment.status === "PAID"
  );
  const latest = appointment.payments[0];

  return {
    id: appointment.id,
    reference: appointment.reference,
    manageToken: appointment.manageToken,
    status: appointment.status,
    startAt: appointment.startAt.toISOString(),
    endAt: appointment.endAt.toISOString(),
    createdAt: appointment.createdAt.toISOString(),
    price: Number(appointment.price),
    // Prices come from the saved items, not the live service table, so the
    // confirmation shows exactly what this booking was charged.
    services: appointment.items.map((item) => ({
      id: item.service.id,
      name: item.service.name,
      price: Number(item.price),
      durationMin: item.durationMin,
    })),
    paymentStatus: paid ? "PAID" : latest?.status ?? "UNPAID",
    payment: latest
      ? {
          reference: latest.reference,
          status: latest.status,
          amount: Number(latest.amount),
          currency: latest.currency,
          checkoutId: latest.checkoutId,
          paidAt: latest.paidAt?.toISOString() ?? null,
          needsReview: latest.needsReview,
        }
      : null,
  };
}

/* ---------------------- GET /api/appointments (admin) ---------------------- */
export async function listAppointments(
  _req: Request,
  res: Response
): Promise<void> {
  const appointments = await prisma.appointment.findMany({
    include: {
      client: true,
      staff: { select: { id: true, name: true } },
      slot: { select: { id: true, startAt: true, endAt: true } },
      items: { include: { service: { select: { id: true, name: true } } } },
      photos: { select: { id: true, url: true } },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          reference: true,
          status: true,
          amount: true,
          currency: true,
          checkoutId: true,
          paidAt: true,
          needsReview: true,
        },
      },
    },
    orderBy: { startAt: "desc" },
  });

  res.json({ data: appointments.map(toAdminDto) });
}

/* ---------------------- POST /api/appointments ---------------------- */
export async function createAppointment(
  req: Request,
  res: Response
): Promise<void> {
  const input = req.body as CreateAppointmentInput;

  /* 0 — a retry of the same booking returns the original booking */
  if (input.idempotencyKey) {
    const existingBooking = await prisma.appointment.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: {
        items: { include: { service: true } },
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });

    if (existingBooking) {
      res.status(200).json({ data: toPublicDto(existingBooking) });
      return;
    }
  }

  /* 1 — services must exist and fit the requested time */
  const uniqueIds = [...new Set(input.serviceIds)];
  const found = await prisma.service.findMany({
    where: { id: { in: uniqueIds }, active: true },
  });
  if (found.length !== uniqueIds.length) {
    throw new HttpError(400, "One or more services are no longer available.");
  }

  const byId = new Map(found.map((service) => [service.id, service]));
  const services = uniqueIds.map((id) => byId.get(id)!);

  const totalMin = services.reduce((sum, service) => sum + service.durationMin, 0);
  const totalPrice = services.reduce(
    (sum, service) => sum + Number(service.price),
    0
  );

  /* 2 — resolve the requested time: legacy slot row, or calendar date + time */
  let slotId: string | null = null;
  let startAt: Date;
  let endAt: Date;

  if (input.slotId) {
    const slot = await prisma.availabilitySlot.findUnique({
      where: { id: input.slotId },
    });
    if (!slot) throw new HttpError(404, "That time slot no longer exists.");
    if (slot.status !== "OPEN") {
      throw new HttpError(409, "That time was just taken. Please pick another slot.");
    }

    const slotMin = Math.round(
      (slot.endAt.getTime() - slot.startAt.getTime()) / 60_000
    );
    if (totalMin > slotMin) {
      throw new HttpError(
        400,
        `That slot is ${slotMin} minutes long but your services need ${totalMin}. Pick a longer slot or fewer services.`
      );
    }

    slotId = slot.id;
    startAt = slot.startAt;
    endAt = new Date(slot.startAt.getTime() + totalMin * 60_000);
  } else {
    const dateKey = input.date!;
    const time = input.time!;
    const state = await getDayState(dateKey);
    const appointments = await appointmentsForDay(dateKey);
    const open = buildOpenTimes(state, {
      durationMin: totalMin,
      appointments,
    });
    const match = open.find((slot) => slot.time === time);

    if (!match) {
      throw new HttpError(
        409,
        "That time was just taken. Please pick another time."
      );
    }

    startAt = new Date(match.startAt);
    endAt = new Date(match.endAt);
  }

  /* 2b — verify any uploaded photos with Cloudinary */
let photos: { publicId: string; url: string }[] = [];
if (input.photoIds?.length) {
  try {
    photos = await verifyPhotos(input.photoIds);
  } catch {
    throw new HttpError(400, "One of your photos could not be verified. Please upload it again.");
  }
}
  /* 3 — find or create the client */
  const phone = normalizePhone(input.phone);
  const email = input.email?.toLowerCase() ?? null;

  const existing = await prisma.client.findFirst({
    where: { OR: [{ phone }, ...(email ? [{ email }] : [])] },
  });

  const [firstName, ...rest] = input.name.trim().split(/\s+/);
  const lastName = rest.join(" ") || null;

  const client = existing
    ? await prisma.client.update({
        where: { id: existing.id },
        data: { firstName, lastName, phone, ...(email ? { email } : {}) },
      })
    : await prisma.client.create({
        data: {
          firstName,
          lastName,
          phone,
          email,
          marketingOptIn: input.marketingOptIn ?? false,
        },
      });

  /* 4 — claim the time + create the booking atomically */
  const createBooking = () =>
    prisma.$transaction(async (tx) => {
    if (slotId) {
      const claimed = await tx.availabilitySlot.updateMany({
        where: { id: slotId, status: "OPEN" },
        data: { status: "BOOKED" },
      });

      // Someone else won the race between step 1 and here.
      if (claimed.count !== 1) {
        throw new HttpError(409, "That time was just taken. Please pick another slot.");
      }
    } else {
      // Calendar bookings have no slot row to lock, so serialise every booking
      // for this studio-local date. The second request re-checks overlap after
      // the first one commits and gets a clean 409.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`booking:${input.date}`}))`;

      // Unpaid bookings release their slot after the hold window. Do this
      // inside the lock so a new booking cannot overlap an expired one.
      await tx.appointment.updateMany({
        where: {
          status: "PENDING",
          paymentExpiresAt: { lt: new Date() },
          payments: { none: { status: "PAID" } },
        },
        data: { status: "CANCELLED" },
      });

      const conflict = await tx.appointment.count({
        where: {
          status: { in: ["PENDING", "CONFIRMED", "COMPLETED", "NO_SHOW"] },
          startAt: { lt: endAt },
          endAt: { gt: startAt },
        },
      });
      if (conflict > 0) {
        throw new HttpError(
          409,
          "That time was just taken. Please pick another time."
        );
      }

      // The admin may have closed this time while the form was being filled in.
      const blocks = await tx.scheduleBlock.findMany({
        where: { date: input.date! },
      });
      const startMin = minutesFromTime(input.time!);
      const endMin = startMin + totalMin;
      const blocked = blocks.some(
        (block) =>
          startMin < minutesFromTime(block.endTime) &&
          endMin > minutesFromTime(block.startTime)
      );
      if (blocked) {
        throw new HttpError(
          409,
          "That time was just closed. Please pick another time."
        );
      }
    }

    return tx.appointment.create({
      data: {
        reference: makeReference(),
        manageToken: randomUUID(),
        idempotencyKey: input.idempotencyKey ?? null,
        paymentExpiresAt: new Date(
          Date.now() + PAYMENT_HOLD_MINUTES * 60_000
        ),
        clientId: client.id,
        serviceId: services[0].id,
        slotId,
        startAt,
        endAt,
        price: totalPrice,
        status: "PENDING",
        notes: input.note ?? null,
        items: {
          create: services.map((service) => ({
            serviceId: service.id,
            price: service.price,
            durationMin: service.durationMin,
          })),
        },
        photos: {
        create: photos.map((photo) => ({
        url: photo.url,
        publicId: photo.publicId,
      })),
    },
      },
      include: {
        items: { include: { service: true } },
        photos: true,
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    });

  let appointment: Awaited<ReturnType<typeof createBooking>>;
  try {
    appointment = await createBooking();
  } catch (error) {
    // Two clicks raced past the pre-check. The unique idempotency key makes
    // the loser return the winner's booking instead of failing.
    if (input.idempotencyKey && isUniqueConstraintError(error)) {
      const existingBooking = await prisma.appointment.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: {
          items: { include: { service: true } },
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      });

      if (existingBooking) {
        res.status(200).json({ data: toPublicDto(existingBooking) });
        return;
      }
    }

    throw error;
  }

  res.status(201).json({ data: toPublicDto(appointment) });
}

/* --------------- PATCH /api/appointments/:id/cancel (admin) --------------- */
export async function cancelAppointment(
  req: Request,
  res: Response
): Promise<void> {
  const id = String(req.params.id);

  const appointment = await prisma.appointment.findUnique({ where: { id } });
  if (!appointment) throw new HttpError(404, "Booking not found");

  await cancelRecord(appointment);
  res.json({ data: { id, status: "CANCELLED" } });
}

/* ---------------- PATCH /api/appointments/:id/status (admin) ---------------- */
export async function updateAppointmentStatus(
  req: Request,
  res: Response
): Promise<void> {
  const id = String(req.params.id);
  const { status } = req.body as UpdateAppointmentStatusInput;

  const appointment = await prisma.appointment.findUnique({ where: { id } });
  if (!appointment) throw new HttpError(404, "Booking not found");

  // Cancelling must also free the slot, so reuse the same guarded path.
  if (status === "CANCELLED") {
    await cancelRecord(appointment);
    res.json({ data: { id, status } });
    return;
  }

  await prisma.$transaction([
    prisma.appointment.update({ where: { id }, data: { status } }),
    ...(status === "COMPLETED"
      ? [
          prisma.client.update({
            where: { id: appointment.clientId },
            data: { lastVisitAt: appointment.endAt },
          }),
        ]
      : []),
  ]);

  res.json({ data: { id, status } });
}

/* --------------- POST /api/appointments/cancel (client link) --------------- */
export async function cancelByToken(
  req: Request,
  res: Response
): Promise<void> {
  const { token } = req.body as { token: string };

  const appointment = await prisma.appointment.findUnique({
    where: { manageToken: token },
  });
  if (!appointment) throw new HttpError(404, "Booking not found");

  await cancelRecord(appointment);
  res.json({ data: { reference: appointment.reference, status: "CANCELLED" } });
}
