import type { Sport } from "./types";

const money = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
export const rupiah = (amount: number) => money.format(amount);
export const shortRupiah = (amount: number) =>
  amount >= 1_000_000 ? `${(amount / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : `${Math.round(amount / 1000)} rb`;

export const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}.00`;
export const sportNames: Record<Sport, string> = { futsal: "Futsal", badminton: "Badminton", padel: "Padel" };
export const weekdays = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

const zones: Record<string, string> = { "Asia/Jakarta": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" };
export const zoneName = (timezone: string) => zones[timezone] ?? timezone;

/** For plain dates such as 2026-12-25, which have no time zone of their own. */
export const dayLabel = (date: string, options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  new Intl.DateTimeFormat("id-ID", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** Always in the venue's own time, wherever the visitor is. */
export function timeRange(startsAt: string, endsAt: string, timezone: string) {
  const day = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: timezone });
  const time = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: timezone });
  const end = time.format(new Date(endsAt));
  return {
    day: day.format(new Date(startsAt)),
    hours: `${time.format(new Date(startsAt))}–${end === "00.00" ? "24.00" : end} ${zoneName(timezone)}`,
  };
}
