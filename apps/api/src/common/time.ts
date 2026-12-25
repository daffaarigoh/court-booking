import { DateTime } from "luxon";

/** Turns "10:00 on 5 January at the venue" into exact moments. */
export function slotTimes(timezone: string, date: string, startHour: number, endHour: number) {
  const day = DateTime.fromISO(date, { zone: timezone });
  return { startsAt: day.plus({ hours: startHour }).toJSDate(), endsAt: day.plus({ hours: endHour }).toJSDate() };
}

export const weekdayOf = (date: string) => DateTime.fromISO(date, { zone: "utc" }).weekday;

export const todayIn = (timezone: string, now = new Date()) =>
  DateTime.fromJSDate(now, { zone: timezone }).toISODate()!;

export const addDays = (date: string, days: number) =>
  DateTime.fromISO(date, { zone: "utc" }).plus({ days }).toISODate()!;

export const daysBetween = (from: string, to: string) =>
  DateTime.fromISO(to, { zone: "utc" }).diff(DateTime.fromISO(from, { zone: "utc" }), "days").days;

export const dateIn = (timezone: string, moment: Date) => todayIn(timezone, moment);
