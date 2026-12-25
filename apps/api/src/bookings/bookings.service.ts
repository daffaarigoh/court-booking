import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { and, count, desc, eq, gt, sql } from "drizzle-orm";
import { slotTimes, todayIn, daysBetween, weekdayOf } from "../common/time.js";
import { HOLD_MINUTES, MAX_ACTIVE_HOLDS, MAX_DAYS_AHEAD } from "../config.js";
import { isOverlap, type Db, type Tx } from "../db/client.js";
import { InjectDb } from "../db/db.module.js";
import { courts, openingHours, payments, priceRules, refunds, reservations, users, venues } from "../db/schema.js";
import { HoldQueue } from "./hold-queue.js";
import {
  addRefund, courtWithVenue, currentStatus, lockCourt, lockReservation, paidPayment, releaseLapsedHolds,
} from "./reservations.js";
import { priceOfHour, refundAmount, refundPercent } from "./rules.js";

type NewBooking = { courtId: string; date: string; startHour: number; hours: number };

@Injectable()
export class BookingsService {
  constructor(@InjectDb() private readonly db: Db, private readonly holds: HoldQueue) {}

  async create(userId: string, { courtId, date, startHour, hours }: NewBooking) {
    const endHour = startHour + hours;
    const booking = await this.db.transaction(async tx => {
      // Locking the user keeps the limit on open holds correct for parallel requests.
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
      await this.checkOpenHolds(tx, userId);
      await lockCourt(tx, courtId);

      const [court] = await tx.select({ basePrice: courts.basePrice, venueId: courts.venueId, timezone: venues.timezone })
        .from(courts).innerJoin(venues, eq(venues.id, courts.venueId))
        .where(and(eq(courts.id, courtId), eq(courts.active, true)));
      if (!court) throw new NotFoundException("Lapangan tidak ditemukan.");

      const { startsAt, endsAt } = slotTimes(court.timezone, date, startHour, endHour);
      if (startsAt <= new Date()) throw new BadRequestException("Jam ini sudah lewat.");
      if (daysBetween(todayIn(court.timezone), date) > MAX_DAYS_AHEAD) {
        throw new BadRequestException(`Pemesanan dibuka sampai ${MAX_DAYS_AHEAD} hari ke depan.`);
      }

      const weekday = weekdayOf(date);
      const [open] = await tx.select().from(openingHours)
        .where(and(eq(openingHours.venueId, court.venueId), eq(openingHours.weekday, weekday)));
      if (!open || startHour < open.openHour || endHour > open.closeHour) {
        throw new BadRequestException("Tempat ini tutup di jam tersebut.");
      }

      const rules = await tx.select().from(priceRules).where(eq(priceRules.courtId, courtId));
      const priceLines = Array.from({ length: hours }, (_, i) => priceOfHour(court.basePrice, rules, weekday, startHour + i));

      await releaseLapsedHolds(tx, courtId, startsAt, endsAt);
      const [created] = await tx.insert(reservations).values({
        courtId, userId, startsAt, endsAt, priceLines, kind: "booking", status: "held",
        totalPrice: priceLines.reduce((sum, line) => sum + line.price, 0),
        holdExpiresAt: sql`now() + make_interval(mins => ${HOLD_MINUTES})`,
      }).returning({ id: reservations.id, holdExpiresAt: reservations.holdExpiresAt });
      return created!;
    }).catch(error => {
      if (isOverlap(error)) throw new ConflictException("Jam ini baru saja diambil orang lain. Pilih jam lain, ya.");
      throw error;
    });

    this.holds.scheduleExpiry(booking.id, booking.holdExpiresAt!);
    return this.findOne(userId, booking.id);
  }

  private async checkOpenHolds(tx: Tx, userId: string) {
    const [open] = await tx.select({ total: count() }).from(reservations).where(and(
      eq(reservations.userId, userId), eq(reservations.status, "held"), gt(reservations.holdExpiresAt, sql`now()`),
    ));
    if (open!.total >= MAX_ACTIVE_HOLDS) {
      throw new ConflictException(`Selesaikan dulu pembayaranmu. Maksimal ${MAX_ACTIVE_HOLDS} pesanan yang belum dibayar.`);
    }
  }

  findAll(userId: string) {
    return this.query(userId).orderBy(desc(reservations.startsAt)).limit(100);
  }

  async findOne(userId: string, id: string) {
    const [booking] = await this.query(userId, id);
    if (!booking) throw new NotFoundException("Pesanan tidak ditemukan.");
    return { ...booking, refundPercent: refundPercent(booking.startsAt, new Date()) };
  }

  private query(userId: string, id?: string) {
    const refund = this.db.$with("refund").as(
      this.db.select({
        reservationId: payments.reservationId,
        amount: sql<number>`sum(${refunds.amount})::int`.as("refund_amount"),
        pending: sql<boolean>`bool_or(${refunds.status} = 'pending')`.as("refund_pending"),
      }).from(refunds).innerJoin(payments, eq(payments.id, refunds.paymentId)).groupBy(payments.reservationId),
    );
    return this.db.with(refund).select({
      id: reservations.id, status: currentStatus, startsAt: reservations.startsAt, endsAt: reservations.endsAt,
      totalPrice: reservations.totalPrice, priceLines: reservations.priceLines, holdExpiresAt: reservations.holdExpiresAt,
      refundAmount: refund.amount, refundPending: refund.pending, ...courtWithVenue,
      transferSubmitted: sql<boolean>`exists (select 1 from ${payments} where ${payments.reservationId} = ${reservations.id}
        and ${payments.status} = 'pending' and ${payments.submittedAt} is not null)`,
    }).from(reservations)
      .innerJoin(courts, eq(courts.id, reservations.courtId))
      .innerJoin(venues, eq(venues.id, courts.venueId))
      .leftJoin(refund, eq(refund.reservationId, reservations.id))
      // The user is part of every lookup, so nobody can open someone else's booking.
      .where(and(eq(reservations.userId, userId), id ? eq(reservations.id, id) : undefined))
      .$dynamic();
  }

  async cancel(userId: string, id: string) {
    await this.db.transaction(async tx => {
      const booking = await lockReservation(tx, id);
      if (!booking || booking.userId !== userId) throw new NotFoundException("Pesanan tidak ditemukan.");
      const now = new Date();
      if ((booking.status !== "held" && booking.status !== "confirmed") || booking.startsAt <= now) {
        throw new ConflictException("Pesanan ini sudah tidak bisa dibatalkan.");
      }
      await tx.update(reservations).set({ status: "cancelled" }).where(eq(reservations.id, id));
      const payment = await paidPayment(tx, id);
      if (payment) {
        await addRefund(tx, payment.id, refundAmount(payment.amount, refundPercent(booking.startsAt, now)), "renter_cancelled");
      }
    });
    return this.findOne(userId, id);
  }
}
