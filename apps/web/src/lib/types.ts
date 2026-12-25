export type Sport = "futsal" | "badminton" | "padel";
export type User = { id: string; name: string; email: string; role: "renter" | "owner" };

export type VenueSummary = {
  slug: string; name: string; city: string; description: string; sports: Sport[]; mainSport: Sport; courtCount: number; priceFrom: number;
};
export type Venue = {
  id: string; slug: string; name: string; city: string; address: string; description: string; timezone: string;
  today: string; lastDay: string;
  courts: { id: string; name: string; sport: Sport; basePrice: number }[];
  hours: { weekday: number; openHour: number; closeHour: number }[];
};
export type Slot = { hour: number; price: number; label: string | null; state: "free" | "held" | "booked" | "closed" | "past" };
export type Availability = Record<string, Slot[]>;

type Place = { courtName: string; sport: Sport; venueName: string; venueSlug: string; city: string; address: string; timezone: string };
export type BookingStatus = "held" | "confirmed" | "cancelled" | "expired";
export type Booking = Place & {
  id: string; status: BookingStatus; startsAt: string; endsAt: string; totalPrice: number;
  priceLines: { hour: number; price: number; label: string | null }[];
  holdExpiresAt: string | null; refundAmount: number | null; refundPending: boolean | null; refundPercent?: number;
};
export type Payment = Place & {
  reference: string; amount: number; status: "pending" | "paid" | "failed";
  bookingId: string; bookingStatus: BookingStatus; holdExpiresAt: string | null; startsAt: string; endsAt: string;
};

export type PriceRule = { label: string; weekdays: number[]; startHour: number; endHour: number; price: number };
export type OwnerCourt = { id: string; name: string; sport: Sport; basePrice: number; active: boolean; rules: (PriceRule & { id: string })[] };
export type OwnerVenue = {
  id: string; name: string; slug: string; city: string; timezone: string; today: string;
  hours: { weekday: number; openHour: number; closeHour: number }[]; courts: OwnerCourt[];
};
export type ScheduleItem = {
  id: string; kind: "booking" | "closure"; status: BookingStatus; startHour: number; endHour: number;
  totalPrice: number; note: string | null; renter: string | null; endsAt: string;
};
export type ScheduleCourt = { id: string; name: string; sport: Sport; active: boolean; slots: Slot[]; reservations: ScheduleItem[] };
export type Refund = {
  id: string; amount: number; reason: "renter_cancelled" | "owner_cancelled" | "late_payment" | "duplicate_payment";
  status: "pending" | "completed"; renter: string; courtName: string; venueName: string; timezone: string; startsAt: string;
};
export type Report = {
  income: number; bookings: number; bookedHours: number; openHours: number; occupancy: number;
  days: { date: string; income: number }[];
  courts: { id: string; name: string; bookedHours: number; openHours: number; occupancy: number; income: number }[];
};
