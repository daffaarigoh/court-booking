import type { PriceLine } from "../db/schema.js";

export type PriceRule = { label: string; weekdays: number[]; startHour: number; endHour: number; price: number };

/** When several rules cover the same hour, the highest price applies. */
export function priceOfHour(basePrice: number, rules: PriceRule[], weekday: number, hour: number): PriceLine {
  const [top] = rules
    .filter(rule => rule.weekdays.includes(weekday) && hour >= rule.startHour && hour < rule.endHour)
    .sort((a, b) => b.price - a.price);
  return top ? { hour, price: top.price, label: top.label } : { hour, price: basePrice, label: null };
}

const HOUR = 3_600_000;

/** Share of the price returned when a renter cancels: 100% a day ahead, 50% six hours ahead. */
export function refundPercent(startsAt: Date, now: Date): 0 | 50 | 100 {
  const hoursLeft = (startsAt.getTime() - now.getTime()) / HOUR;
  if (hoursLeft >= 24) return 100;
  return hoursLeft >= 6 ? 50 : 0;
}

export const refundAmount = (paid: number, percent: number) => Math.floor((paid * percent) / 100);
