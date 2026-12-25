import { and, eq, gt, lt, lte, sql } from "drizzle-orm";
import type { Tx } from "../db/client.js";
import { courts, payments, refunds, reservations, venues } from "../db/schema.js";

/*
 * Rows are always locked in the same order (court, reservation, payment), so two
 * requests can wait for each other but never block each other forever.
 */

export async function lockCourt(tx: Tx, courtId: string) {
  await tx.select({ id: courts.id }).from(courts).where(eq(courts.id, courtId)).for("update");
}

export async function lockReservation(tx: Tx, id: string) {
  const [row] = await tx.select().from(reservations).where(eq(reservations.id, id)).for("update");
  return row;
}

/** Frees holds that ran out, even if the background job has not reached them yet. */
export async function releaseLapsedHolds(tx: Tx, courtId: string, startsAt: Date, endsAt: Date) {
  await tx.update(reservations).set({ status: "expired" }).where(and(
    eq(reservations.courtId, courtId),
    eq(reservations.status, "held"),
    lte(reservations.holdExpiresAt, sql`now()`),
    lt(reservations.startsAt, endsAt),
    gt(reservations.endsAt, startsAt),
  ));
}

type RefundReason = typeof refunds.$inferInsert["reason"];

export async function addRefund(tx: Tx, paymentId: string, amount: number, reason: RefundReason) {
  if (amount > 0) await tx.insert(refunds).values({ paymentId, amount, reason }).onConflictDoNothing();
}

export async function paidPayment(tx: Tx, reservationId: string) {
  const [payment] = await tx.select().from(payments)
    .where(and(eq(payments.reservationId, reservationId), eq(payments.status, "paid")))
    .orderBy(payments.paidAt).limit(1);
  return payment;
}

/** A hold that ran out counts as expired from that moment, job or no job. */
export const currentStatus = sql<"held" | "confirmed" | "cancelled" | "expired">`
  case when ${reservations.status} = 'held' and ${reservations.holdExpiresAt} <= now()
  then 'expired' else ${reservations.status}::text end`;

export const occupiesCourt = sql`(${reservations.status} = 'confirmed'
  or (${reservations.status} = 'held' and ${reservations.holdExpiresAt} > now()))`;

export const courtWithVenue = {
  courtId: courts.id, courtName: courts.name, sport: courts.sport,
  venueName: venues.name, venueSlug: venues.slug, city: venues.city, address: venues.address, timezone: venues.timezone,
};
