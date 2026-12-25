import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import {
  addRefund, courtWithVenue, currentStatus, lockCourt, lockReservation, releaseLapsedHolds,
} from "../bookings/reservations.js";
import { isOverlap, type Db, type Tx } from "../db/client.js";
import { InjectDb } from "../db/db.module.js";
import { courts, paymentEvents, payments, reservations, users, venues } from "../db/schema.js";
import { HoldQueue } from "../bookings/hold-queue.js";
import { CONFIRM_HOURS, HOLD_MINUTES } from "../config.js";
import { PaymentProvider, type PaymentEvent } from "./provider.js";

type Reservation = typeof reservations.$inferSelect;

@Injectable()
export class PaymentsService {
  constructor(@InjectDb() private readonly db: Db, private readonly provider: PaymentProvider, private readonly holds: HoldQueue) {}

  /** Starts a payment, or returns the one that is already open. */
  async start(userId: string, reservationId: string) {
    const payment = await this.db.transaction(async tx => {
      const booking = await lockReservation(tx, reservationId);
      if (!booking || booking.userId !== userId) throw new NotFoundException("Pesanan tidak ditemukan.");
      if (booking.status !== "held" || booking.holdExpiresAt! <= new Date()) {
        throw new ConflictException("Pesanan ini sudah tidak menunggu pembayaran.");
      }
      const [open] = await tx.select().from(payments)
        .where(and(eq(payments.reservationId, reservationId), eq(payments.status, "pending")));
      if (open) return open;
      const [created] = await tx.insert(payments).values({
        reservationId, amount: booking.totalPrice, provider: this.provider.name,
        reference: `CB-${randomBytes(9).toString("hex").toUpperCase()}`,
      }).returning();
      return created!;
    });
    if (payment.checkoutUrl) return { reference: payment.reference, url: payment.checkoutUrl };
    const { url } = await this.provider.checkout({ reference: payment.reference, amount: payment.amount, bookingId: reservationId });
    await this.db.update(payments).set({ checkoutUrl: url }).where(eq(payments.id, payment.id));
    return { reference: payment.reference, url };
  }

  async findByReference(userId: string, reference: string) {
    const [payment] = await this.db.select({
      reference: payments.reference, amount: payments.amount, status: payments.status, submittedAt: payments.submittedAt,
      bankName: venues.bankName, bankAccount: venues.bankAccount, bankHolder: venues.bankHolder,
      bookingId: reservations.id, bookingStatus: currentStatus, holdExpiresAt: reservations.holdExpiresAt,
      startsAt: reservations.startsAt, endsAt: reservations.endsAt, ...courtWithVenue,
    }).from(payments)
      .innerJoin(reservations, eq(reservations.id, payments.reservationId))
      .innerJoin(courts, eq(courts.id, reservations.courtId))
      .innerJoin(venues, eq(venues.id, courts.venueId))
      .where(and(eq(payments.reference, reference), eq(reservations.userId, userId)));
    if (!payment) throw new NotFoundException("Pembayaran tidak ditemukan.");
    return payment;
  }

  /** The renter says the transfer was sent. The hours stay held while the owner checks the bank account. */
  async submitTransfer(userId: string, reference: string) {
    const { bookingId, courtId } = await this.findByReference(userId, reference);
    const until = await this.db.transaction(async tx => {
      await lockCourt(tx, courtId);
      const booking = (await lockReservation(tx, bookingId))!;
      const [payment] = await tx.select().from(payments).where(eq(payments.reference, reference)).for("update");
      if (payment!.provider !== "transfer" || payment!.status !== "pending" || booking.status !== "held" || booking.holdExpiresAt! <= new Date()) {
        throw new ConflictException("Pesanan ini sudah tidak menunggu pembayaran.");
      }
      if (payment!.submittedAt) return;
      const deadline = new Date(Math.min(booking.startsAt.getTime(), Date.now() + CONFIRM_HOURS * 3_600_000));
      await tx.update(payments).set({ submittedAt: new Date() }).where(eq(payments.id, payment!.id));
      await tx.update(reservations).set({ holdExpiresAt: deadline }).where(eq(reservations.id, bookingId));
      return deadline;
    });
    if (until) this.holds.scheduleExpiry(bookingId, until);
  }

  /** Transfers that wait for the owner's check, oldest first. */
  transfers(ownerId: string) {
    return this.db.select({
      id: payments.id, reference: payments.reference, amount: payments.amount, submittedAt: payments.submittedAt,
      renter: users.name, renterEmail: users.email, startsAt: reservations.startsAt, endsAt: reservations.endsAt,
      bankName: venues.bankName, bankAccount: venues.bankAccount, ...courtWithVenue,
    }).from(payments)
      .innerJoin(reservations, eq(reservations.id, payments.reservationId))
      .innerJoin(users, eq(users.id, reservations.userId))
      .innerJoin(courts, eq(courts.id, reservations.courtId))
      .innerJoin(venues, eq(venues.id, courts.venueId))
      .where(and(eq(venues.ownerId, ownerId), eq(payments.status, "pending"), isNotNull(payments.submittedAt)))
      .orderBy(asc(payments.submittedAt)).limit(100);
  }

  /** The owner's answer takes the same path as a payment webhook, so the same rules apply. */
  async answerTransfer(ownerId: string, id: string, received: boolean) {
    const transfer = (await this.transfers(ownerId)).find(item => item.id === id);
    if (!transfer) throw new NotFoundException("Transfer tidak ditemukan.");
    return this.applyEvent({
      eventId: `transfer:${id}`, reference: transfer.reference, amount: transfer.amount, status: received ? "paid" : "failed",
    });
  }

  /**
   * Applies a webhook. The same event may arrive twice, late, or out of order,
   * and the result must be the same every time.
   */
  async applyEvent(event: PaymentEvent): Promise<string> {
    return this.db.transaction(async tx => {
      const [isNew] = await tx.insert(paymentEvents)
        .values({ eventId: event.eventId, reference: event.reference, payload: event, outcome: "processing" })
        .onConflictDoNothing().returning();
      if (!isNew) return "duplicate";
      const outcome = await this.settle(tx, event);
      await tx.update(paymentEvents).set({ outcome }).where(eq(paymentEvents.eventId, event.eventId));
      return outcome;
    });
  }

  private async settle(tx: Tx, event: PaymentEvent): Promise<string> {
    const [target] = await tx.select({ reservationId: reservations.id, courtId: reservations.courtId })
      .from(payments).innerJoin(reservations, eq(reservations.id, payments.reservationId))
      .where(eq(payments.reference, event.reference));
    if (!target) return "unknown_payment";

    await lockCourt(tx, target.courtId);
    const booking = (await lockReservation(tx, target.reservationId))!;
    const [payment] = await tx.select().from(payments).where(eq(payments.reference, event.reference)).for("update");

    if (payment!.amount !== event.amount) return "wrong_amount";
    // Money that arrived stays arrived: a late "failed" cannot undo it.
    if (payment!.status === "paid") return "already_paid";
    if (event.status === "failed") {
      await tx.update(payments).set({ status: "failed" }).where(eq(payments.id, payment!.id));
      // A rejected transfer gives the renter a short time to try again, not the rest of the owner's checking time.
      if (payment!.submittedAt && booking.status === "held") {
        await tx.update(reservations)
          .set({ holdExpiresAt: sql`least(${reservations.holdExpiresAt}, now() + make_interval(mins => ${HOLD_MINUTES}))` })
          .where(eq(reservations.id, booking.id));
      }
      return "failed";
    }

    await tx.update(payments).set({ status: "paid", paidAt: new Date() }).where(eq(payments.id, payment!.id));
    if (booking.status === "confirmed") {
      await addRefund(tx, payment!.id, payment!.amount, "duplicate_payment");
      return "refund_duplicate";
    }
    if (booking.status !== "cancelled" && await this.confirm(tx, booking)) return "confirmed";
    await addRefund(tx, payment!.id, payment!.amount, "late_payment");
    return "refund_late";
  }

  /** Confirms a held booking, or brings back an expired one when the hours are still free. */
  private async confirm(tx: Tx, booking: Reservation) {
    if (booking.startsAt <= new Date()) return false;
    if (booking.status === "expired") await releaseLapsedHolds(tx, booking.courtId, booking.startsAt, booking.endsAt);
    try {
      // A nested transaction is a savepoint, so a refused update does not undo the payment.
      await tx.transaction(inner =>
        inner.update(reservations).set({ status: "confirmed" }).where(eq(reservations.id, booking.id)));
      return true;
    } catch (error) {
      if (isOverlap(error)) return false;
      throw error;
    }
  }
}
