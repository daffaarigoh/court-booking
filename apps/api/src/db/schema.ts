import { sql } from "drizzle-orm";
import {
  boolean, check, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const moment = (name: string) => timestamp(name, { withTimezone: true });
const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => moment("created_at").notNull().defaultNow();

export const userRole = pgEnum("user_role", ["renter", "owner"]);
export const sport = pgEnum("sport", ["futsal", "badminton", "padel"]);
export const reservationKind = pgEnum("reservation_kind", ["booking", "closure"]);
/** "held" and "confirmed" occupy the court. The others leave it free. */
export const reservationStatus = pgEnum("reservation_status", ["held", "confirmed", "cancelled", "expired"]);
export const paymentStatus = pgEnum("payment_status", ["pending", "paid", "failed"]);
export const refundReason = pgEnum("refund_reason", ["renter_cancelled", "owner_cancelled", "late_payment", "duplicate_payment"]);
export const refundStatus = pgEnum("refund_status", ["pending", "completed"]);

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: userRole("role").notNull().default("renter"),
  createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  /** SHA-256 of the cookie value, so a leaked table cannot be used to sign in. */
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: moment("expires_at").notNull(),
});

export const venues = pgTable("venues", {
  id: id(),
  ownerId: uuid("owner_id").notNull().references(() => users.id),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  address: text("address").notNull(),
  description: text("description").notNull(),
  timezone: text("timezone").notNull(),
  /** Where renters send bank transfers. */
  bankName: text("bank_name"),
  bankAccount: text("bank_account"),
  bankHolder: text("bank_holder"),
});

/** Whole hours, in the venue's own time. A weekday without a row is closed. 1 is Monday. */
export const openingHours = pgTable("opening_hours", {
  venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
  weekday: integer("weekday").notNull(),
  openHour: integer("open_hour").notNull(),
  closeHour: integer("close_hour").notNull(),
}, table => [
  primaryKey({ columns: [table.venueId, table.weekday] }),
  check("opening_hours_valid", sql`${table.weekday} between 1 and 7 and ${table.openHour} >= 0 and ${table.closeHour} <= 24 and ${table.openHour} < ${table.closeHour}`),
]);

export const courts = pgTable("courts", {
  id: id(),
  venueId: uuid("venue_id").notNull().references(() => venues.id),
  name: text("name").notNull(),
  sport: sport("sport").notNull(),
  /** Rupiah per hour, as a whole number. */
  basePrice: integer("base_price").notNull(),
  active: boolean("active").notNull().default(true),
}, table => [
  index("courts_venue").on(table.venueId),
  check("courts_price_positive", sql`${table.basePrice} > 0`),
]);

export const priceRules = pgTable("price_rules", {
  id: id(),
  courtId: uuid("court_id").notNull().references(() => courts.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  weekdays: integer("weekdays").array().notNull(),
  startHour: integer("start_hour").notNull(),
  endHour: integer("end_hour").notNull(),
  price: integer("price").notNull(),
}, table => [
  index("price_rules_court").on(table.courtId),
  check("price_rules_valid", sql`${table.startHour} >= 0 and ${table.endHour} <= 24 and ${table.startHour} < ${table.endHour} and ${table.price} > 0`),
]);

export type PriceLine = { hour: number; price: number; label: string | null };

/**
 * Bookings and closures share this table on purpose: the exclusion constraint in
 * drizzle/0001 then rejects every overlap on a court, whichever kind it is.
 */
export const reservations = pgTable("reservations", {
  id: id(),
  courtId: uuid("court_id").notNull().references(() => courts.id),
  kind: reservationKind("kind").notNull(),
  status: reservationStatus("status").notNull(),
  startsAt: moment("starts_at").notNull(),
  endsAt: moment("ends_at").notNull(),
  userId: uuid("user_id").references(() => users.id),
  /** Copied when booking, so later price changes do not affect it. */
  totalPrice: integer("total_price").notNull().default(0),
  priceLines: jsonb("price_lines").$type<PriceLine[]>().notNull().default([]),
  holdExpiresAt: moment("hold_expires_at"),
  note: text("note"),
  createdAt: createdAt(),
}, table => [
  index("reservations_user").on(table.userId, table.startsAt),
  index("reservations_court").on(table.courtId, table.startsAt),
  check("reservations_time", sql`${table.startsAt} < ${table.endsAt}`),
  check("reservations_booking_has_user", sql`(${table.kind} = 'booking') = (${table.userId} is not null)`),
  check("reservations_hold_has_end", sql`${table.status} <> 'held' or ${table.holdExpiresAt} is not null`),
]);

export const payments = pgTable("payments", {
  id: id(),
  reservationId: uuid("reservation_id").notNull().references(() => reservations.id),
  provider: text("provider").notNull(),
  reference: text("reference").notNull().unique(),
  amount: integer("amount").notNull(),
  status: paymentStatus("status").notNull().default("pending"),
  paidAt: moment("paid_at"),
  /** When the renter said the bank transfer was sent. */
  submittedAt: moment("submitted_at"),
  checkoutUrl: text("checkout_url"),
  createdAt: createdAt(),
}, table => [
  index("payments_reservation").on(table.reservationId),
  // One open payment per booking.
  uniqueIndex("payments_one_pending").on(table.reservationId).where(sql`${table.status} = 'pending'`),
]);

/** Every webhook that passed the signature check. The primary key makes repeats harmless. */
export const paymentEvents = pgTable("payment_events", {
  eventId: text("event_id").primaryKey(),
  reference: text("reference").notNull(),
  payload: jsonb("payload").notNull(),
  outcome: text("outcome").notNull(),
  receivedAt: moment("received_at").notNull().defaultNow(),
});

export const refunds = pgTable("refunds", {
  id: id(),
  /** A payment is refunded at most once. */
  paymentId: uuid("payment_id").notNull().unique().references(() => payments.id),
  amount: integer("amount").notNull(),
  reason: refundReason("reason").notNull(),
  status: refundStatus("status").notNull().default("pending"),
  createdAt: createdAt(),
  completedAt: moment("completed_at"),
}, table => [check("refunds_amount_positive", sql`${table.amount} > 0`)]);
