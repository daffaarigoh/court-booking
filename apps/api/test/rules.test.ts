import { describe, expect, it } from "vitest";
import { priceOfHour, refundAmount, refundPercent } from "../src/bookings/rules.js";
import { slotTimes, weekdayOf } from "../src/common/time.js";

const rules = [
  { label: "Jam sibuk", weekdays: [1, 2, 3, 4, 5], startHour: 17, endHour: 22, price: 140 },
  { label: "Akhir pekan", weekdays: [5, 6, 7], startHour: 8, endHour: 22, price: 125 },
];

describe("price of an hour", () => {
  it.each([
    [1, 16, 100, null],
    [1, 17, 140, "Jam sibuk"],
    [1, 21, 140, "Jam sibuk"],
    [1, 22, 100, null],
    [6, 8, 125, "Akhir pekan"],
    [5, 18, 140, "Jam sibuk"], // Both rules apply, so the highest price wins.
  ])("weekday %i at %i:00 costs %i", (weekday, hour, price, label) => {
    expect(priceOfHour(100, rules, weekday, hour)).toEqual({ hour, price, label });
  });
});

describe("refund", () => {
  const start = new Date("2027-01-10T12:00:00Z");
  const before = (hours: number) => new Date(start.getTime() - hours * 3_600_000);

  it.each([[24, 100], [23.99, 50], [6, 50], [5.99, 0], [-1, 0]])("%f hours before play returns %i%%", (hours, percent) => {
    expect(refundPercent(start, before(hours))).toBe(percent);
  });

  it("never returns a fraction of a rupiah", () => {
    expect(refundAmount(75_001, 50)).toBe(37_500);
  });
});

describe("venue time", () => {
  it.each([["Asia/Jakarta", "03:00"], ["Asia/Makassar", "02:00"], ["Asia/Jayapura", "01:00"]])("10:00 in %s is %s UTC", (zone, utc) => {
    expect(slotTimes(zone, "2027-01-10", 10, 11).startsAt.toISOString()).toBe(`2027-01-10T${utc}:00.000Z`);
  });

  it("supports closing at midnight", () => {
    expect(slotTimes("Asia/Jakarta", "2027-01-10", 23, 24).endsAt.toISOString()).toBe("2027-01-10T17:00:00.000Z");
    expect(weekdayOf("2027-01-10")).toBe(7);
  });
});
