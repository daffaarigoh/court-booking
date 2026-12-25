import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, count, eq, getTableColumns, gt, inArray, lt, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { addRefund, currentStatus, lockCourt, lockReservation, occupiesCourt, paidPayment, releaseLapsedHolds } from "../bookings/reservations.js";
import { MAX_VENUES } from "../config.js";
import { addDays, dateIn, daysBetween, slotTimes, weekdayOf } from "../common/time.js";
import { isOverlap, type Db } from "../db/client.js";
import { InjectDb } from "../db/db.module.js";
import { courts, openingHours, payments, priceRules, refunds, reservations, users, venues } from "../db/schema.js";
import { daySlots } from "../venues/availability.js";
import type { ClosureBody, EditCourtBody, NewCourtBody, NewVenueBody, OpeningHoursBody, PriceRulesBody, VenueBody } from "./owner.dto.js";

const HOUR = 3_600_000;
const slugOf = (name: string) => name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "tempat";
const hoursOrder = (item: { startHour?: number; endHour?: number; openHour?: number; closeHour?: number }) =>
  (item.startHour ?? item.openHour)! < (item.endHour ?? item.closeHour)!;

/** Every method starts from the owner's id. Things that belong to others look as if they do not exist. */
@Injectable()
export class OwnerService {
  constructor(@InjectDb() private readonly db: Db) {}

  private async ownVenue(ownerId: string, venueId: string) {
    const [venue] = await this.db.select().from(venues).where(and(eq(venues.id, venueId), eq(venues.ownerId, ownerId)));
    if (!venue) throw new NotFoundException("Tempat tidak ditemukan.");
    return venue;
  }

  private async ownCourt(ownerId: string, courtId: string) {
    const [court] = await this.db.select({ id: courts.id, timezone: venues.timezone }).from(courts)
      .innerJoin(venues, eq(venues.id, courts.venueId))
      .where(and(eq(courts.id, courtId), eq(venues.ownerId, ownerId)));
    if (!court) throw new NotFoundException("Lapangan tidak ditemukan.");
    return court;
  }

  async venues(ownerId: string) {
    const { ownerId: _owner, ...columns } = getTableColumns(venues);
    const list = await this.db.select(columns).from(venues).where(eq(venues.ownerId, ownerId)).orderBy(asc(venues.name));
    const ids = list.map(venue => venue.id);
    if (!ids.length) return [];
    const [courtList, hours] = await Promise.all([
      this.db.select().from(courts).where(inArray(courts.venueId, ids)).orderBy(courts.sport, courts.name),
      this.db.select().from(openingHours).where(inArray(openingHours.venueId, ids)).orderBy(openingHours.weekday),
    ]);
    const rules = courtList.length
      ? await this.db.select().from(priceRules).where(inArray(priceRules.courtId, courtList.map(c => c.id))).orderBy(priceRules.startHour)
      : [];
    return list.map(venue => ({
      ...venue,
      today: dateIn(venue.timezone, new Date()),
      hours: hours.filter(item => item.venueId === venue.id).map(({ venueId: _, ...item }) => item),
      courts: courtList.filter(court => court.venueId === venue.id)
        .map(court => ({ ...court, rules: rules.filter(rule => rule.courtId === court.id) })),
    }));
  }

  async addVenue(ownerId: string, { openHour, closeHour, courtName, sport, basePrice, ...details }: NewVenueBody) {
    if (openHour >= closeHour) throw new BadRequestException("Jam tutup harus setelah jam buka.");
    return this.db.transaction(async tx => {
      // Locking the user keeps the limit correct for parallel requests.
      await tx.update(users).set({ role: "owner" }).where(eq(users.id, ownerId));
      const [owned] = await tx.select({ total: count() }).from(venues).where(eq(venues.ownerId, ownerId));
      if (owned!.total >= MAX_VENUES) throw new ConflictException(`Maksimal ${MAX_VENUES} tempat untuk satu akun.`);
      const slug = slugOf(details.name);
      const values = { ...details, ownerId };
      const venue = (await tx.insert(venues).values({ ...values, slug }).onConflictDoNothing().returning())[0]
        ?? (await tx.insert(venues).values({ ...values, slug: `${slug}-${randomBytes(3).toString("hex")}` }).returning())[0]!;
      await tx.insert(openingHours).values([1, 2, 3, 4, 5, 6, 7].map(weekday => ({ venueId: venue.id, weekday, openHour, closeHour })));
      await tx.insert(courts).values({ venueId: venue.id, name: courtName, sport, basePrice });
      return { id: venue.id, slug: venue.slug };
    });
  }

  async editVenue(ownerId: string, venueId: string, body: VenueBody) {
    await this.ownVenue(ownerId, venueId);
    await this.db.update(venues).set(body).where(eq(venues.id, venueId));
  }

  async addCourt(ownerId: string, body: NewCourtBody) {
    await this.ownVenue(ownerId, body.venueId);
    const [court] = await this.db.insert(courts).values(body).returning();
    return court;
  }

  async editCourt(ownerId: string, courtId: string, body: EditCourtBody) {
    await this.ownCourt(ownerId, courtId);
    if (!Object.values(body).some(value => value !== undefined)) throw new BadRequestException("Tidak ada yang diubah.");
    const [court] = await this.db.update(courts).set(body).where(eq(courts.id, courtId)).returning();
    return court;
  }

  async setPriceRules(ownerId: string, courtId: string, { rules }: PriceRulesBody) {
    await this.ownCourt(ownerId, courtId);
    if (!rules.every(hoursOrder)) throw new BadRequestException("Jam selesai harus setelah jam mulai.");
    await this.db.transaction(async tx => {
      await tx.delete(priceRules).where(eq(priceRules.courtId, courtId));
      if (rules.length) await tx.insert(priceRules).values(rules.map(rule => ({ ...rule, courtId })));
    });
  }

  async setOpeningHours(ownerId: string, venueId: string, { hours }: OpeningHoursBody) {
    await this.ownVenue(ownerId, venueId);
    if (!hours.every(hoursOrder)) throw new BadRequestException("Jam tutup harus setelah jam buka.");
    await this.db.transaction(async tx => {
      await tx.delete(openingHours).where(eq(openingHours.venueId, venueId));
      if (hours.length) await tx.insert(openingHours).values(hours.map(item => ({ ...item, venueId })));
    });
  }

  async schedule(ownerId: string, venueId: string, date: string) {
    const venue = await this.ownVenue(ownerId, venueId);
    const courtList = await this.db.select().from(courts).where(eq(courts.venueId, venueId)).orderBy(courts.sport, courts.name);
    const day = slotTimes(venue.timezone, date, 0, 24);
    const [slots, items] = await Promise.all([
      daySlots(this.db, venue, courtList, date),
      this.db.select({
        id: reservations.id, courtId: reservations.courtId, kind: reservations.kind, status: currentStatus,
        startsAt: reservations.startsAt, endsAt: reservations.endsAt, totalPrice: reservations.totalPrice,
        note: reservations.note, renter: users.name, renterEmail: users.email,
      }).from(reservations).leftJoin(users, eq(users.id, reservations.userId))
        .innerJoin(courts, eq(courts.id, reservations.courtId))
        .where(and(eq(courts.venueId, venueId), lt(reservations.startsAt, day.endsAt), gt(reservations.endsAt, day.startsAt), occupiesCourt))
        .orderBy(reservations.startsAt),
    ]);
    return courtList.map(court => ({
      id: court.id, name: court.name, sport: court.sport, active: court.active,
      slots: slots.get(court.id)!,
      reservations: items.filter(item => item.courtId === court.id).map(item => ({
        ...item,
        startHour: Math.max(0, Math.round((item.startsAt.getTime() - day.startsAt.getTime()) / HOUR)),
        endHour: Math.min(24, Math.round((item.endsAt.getTime() - day.startsAt.getTime()) / HOUR)),
      })),
    }));
  }

  async close(ownerId: string, { courtId, date, startHour, endHour, note }: ClosureBody) {
    const court = await this.ownCourt(ownerId, courtId);
    if (startHour >= endHour) throw new BadRequestException("Jam selesai harus setelah jam mulai.");
    const { startsAt, endsAt } = slotTimes(court.timezone, date, startHour, endHour);
    if (endsAt <= new Date()) throw new BadRequestException("Jam ini sudah lewat.");
    try {
      return await this.db.transaction(async tx => {
        await lockCourt(tx, courtId);
        await releaseLapsedHolds(tx, courtId, startsAt, endsAt);
        const [closure] = await tx.insert(reservations)
          .values({ courtId, startsAt, endsAt, note, kind: "closure", status: "confirmed" })
          .returning({ id: reservations.id });
        return closure;
      });
    } catch (error) {
      if (isOverlap(error)) throw new ConflictException("Masih ada pesanan atau jadwal tutup di jam itu.");
      throw error;
    }
  }

  async cancelReservation(ownerId: string, id: string) {
    await this.db.transaction(async tx => {
      const item = await lockReservation(tx, id);
      const [own] = item ? await tx.select({ id: courts.id }).from(courts).innerJoin(venues, eq(venues.id, courts.venueId))
        .where(and(eq(courts.id, item.courtId), eq(venues.ownerId, ownerId))) : [];
      if (!item || !own) throw new NotFoundException("Jadwal tidak ditemukan.");
      if ((item.status !== "held" && item.status !== "confirmed") || item.endsAt <= new Date()) {
        throw new ConflictException("Jadwal ini sudah tidak bisa dibatalkan.");
      }
      await tx.update(reservations).set({ status: "cancelled" }).where(eq(reservations.id, id));
      // The renter did nothing wrong, so everything is returned.
      const payment = await paidPayment(tx, id);
      if (payment) await addRefund(tx, payment.id, payment.amount, "owner_cancelled");
    });
  }

  refunds(ownerId: string) {
    return this.db.select({
      id: refunds.id, amount: refunds.amount, reason: refunds.reason, status: refunds.status, createdAt: refunds.createdAt,
      renter: users.name, renterEmail: users.email, courtName: courts.name, venueName: venues.name, timezone: venues.timezone, startsAt: reservations.startsAt,
    }).from(refunds)
      .innerJoin(payments, eq(payments.id, refunds.paymentId))
      .innerJoin(reservations, eq(reservations.id, payments.reservationId))
      .innerJoin(users, eq(users.id, reservations.userId))
      .innerJoin(courts, eq(courts.id, reservations.courtId))
      .innerJoin(venues, eq(venues.id, courts.venueId))
      .where(eq(venues.ownerId, ownerId))
      .orderBy(sql`${refunds.status} = 'completed'`, sql`${refunds.createdAt} desc`).limit(100);
  }

  async completeRefund(ownerId: string, id: string) {
    const own = (await this.refunds(ownerId)).find(refund => refund.id === id);
    if (!own) throw new NotFoundException("Refund tidak ditemukan.");
    await this.db.update(refunds).set({ status: "completed", completedAt: new Date() })
      .where(and(eq(refunds.id, id), eq(refunds.status, "pending")));
  }

  /** Income is counted on the day of play, after refunds. Occupancy is booked hours out of open hours. */
  async report(ownerId: string, venueId: string, from: string, to: string) {
    const venue = await this.ownVenue(ownerId, venueId);
    const days = daysBetween(from, to) + 1;
    if (days < 1 || days > 92) throw new BadRequestException("Pilih rentang 1 sampai 92 hari.");
    const { startsAt } = slotTimes(venue.timezone, from, 0, 24);
    const { endsAt } = slotTimes(venue.timezone, to, 0, 24);

    const [courtList, hours, items, money] = await Promise.all([
      this.db.select().from(courts).where(eq(courts.venueId, venueId)).orderBy(courts.sport, courts.name),
      this.db.select().from(openingHours).where(eq(openingHours.venueId, venueId)),
      this.db.select({ courtId: reservations.courtId, kind: reservations.kind, startsAt: reservations.startsAt, endsAt: reservations.endsAt })
        .from(reservations).innerJoin(courts, eq(courts.id, reservations.courtId))
        .where(and(eq(courts.venueId, venueId), eq(reservations.status, "confirmed"), lt(reservations.startsAt, endsAt), gt(reservations.endsAt, startsAt))),
      this.db.select({
        courtId: reservations.courtId, startsAt: reservations.startsAt,
        net: sql<number>`(${payments.amount} - coalesce(${refunds.amount}, 0))::int`,
      }).from(payments)
        .innerJoin(reservations, eq(reservations.id, payments.reservationId))
        .innerJoin(courts, eq(courts.id, reservations.courtId))
        .leftJoin(refunds, eq(refunds.paymentId, payments.id))
        .where(and(eq(courts.venueId, venueId), eq(payments.status, "paid"), lt(reservations.startsAt, endsAt), sql`${reservations.startsAt} >= ${startsAt.toISOString()}`)),
    ]);

    const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
    const openPerCourt = dates.reduce((sum, date) => {
      const open = hours.find(item => item.weekday === weekdayOf(date));
      return sum + (open ? open.closeHour - open.openHour : 0);
    }, 0);
    const income = new Map(dates.map(date => [date, 0]));
    for (const row of money) {
      const date = dateIn(venue.timezone, row.startsAt);
      income.set(date, (income.get(date) ?? 0) + row.net);
    }
    const hoursOf = (courtId: string, kind: "booking" | "closure") => items
      .filter(item => item.courtId === courtId && item.kind === kind)
      .reduce((sum, item) => sum + (item.endsAt.getTime() - item.startsAt.getTime()) / HOUR, 0);

    const perCourt = courtList.map(court => {
      const bookedHours = hoursOf(court.id, "booking");
      const openHours = Math.max(0, openPerCourt - hoursOf(court.id, "closure"));
      return {
        id: court.id, name: court.name, bookedHours, openHours,
        occupancy: openHours ? Math.min(1, bookedHours / openHours) : 0,
        income: money.filter(row => row.courtId === court.id).reduce((sum, row) => sum + row.net, 0),
      };
    });
    const bookedHours = perCourt.reduce((sum, court) => sum + court.bookedHours, 0);
    const openHours = perCourt.reduce((sum, court) => sum + court.openHours, 0);
    return {
      income: perCourt.reduce((sum, court) => sum + court.income, 0),
      bookings: items.filter(item => item.kind === "booking").length,
      bookedHours, openHours, occupancy: openHours ? Math.min(1, bookedHours / openHours) : 0,
      days: [...income].map(([date, amount]) => ({ date, income: amount })),
      courts: perCourt,
    };
  }
}
