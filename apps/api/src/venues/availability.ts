import { and, eq, gt, inArray, lt } from "drizzle-orm";
import { occupiesCourt } from "../bookings/reservations.js";
import { priceOfHour, type PriceRule } from "../bookings/rules.js";
import { slotTimes, weekdayOf } from "../common/time.js";
import type { Db } from "../db/client.js";
import { openingHours, priceRules, reservations } from "../db/schema.js";

export type Slot = { hour: number; price: number; label: string | null; state: "free" | "held" | "booked" | "closed" | "past" };
type Court = { id: string; basePrice: number };

/** One day of hours for each court, or an empty list when the venue is closed. */
export async function daySlots(db: Db, venue: { id: string; timezone: string }, courtList: Court[], date: string) {
  const weekday = weekdayOf(date);
  const [open] = await db.select().from(openingHours)
    .where(and(eq(openingHours.venueId, venue.id), eq(openingHours.weekday, weekday)));
  const result = new Map<string, Slot[]>(courtList.map(court => [court.id, []]));
  if (!open || courtList.length === 0) return result;

  const ids = courtList.map(court => court.id);
  const day = slotTimes(venue.timezone, date, open.openHour, open.closeHour);
  const [taken, rules] = await Promise.all([
    db.select({
      courtId: reservations.courtId, kind: reservations.kind, status: reservations.status,
      startsAt: reservations.startsAt, endsAt: reservations.endsAt,
    }).from(reservations).where(and(
      inArray(reservations.courtId, ids), lt(reservations.startsAt, day.endsAt), gt(reservations.endsAt, day.startsAt), occupiesCourt,
    )),
    db.select().from(priceRules).where(inArray(priceRules.courtId, ids)),
  ]);

  const now = new Date();
  for (const court of courtList) {
    const courtRules: PriceRule[] = rules.filter(rule => rule.courtId === court.id);
    for (let hour = open.openHour; hour < open.closeHour; hour++) {
      const { startsAt, endsAt } = slotTimes(venue.timezone, date, hour, hour + 1);
      const by = taken.find(item => item.courtId === court.id && item.startsAt < endsAt && item.endsAt > startsAt);
      const state = by?.kind === "closure" ? "closed" : by?.status === "held" ? "held" : by ? "booked" : startsAt <= now ? "past" : "free";
      result.get(court.id)!.push({ ...priceOfHour(court.basePrice, courtRules, weekday, hour), state });
    }
  }
  return result;
}
