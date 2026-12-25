/** Fills an empty database with fictional venues and 30 days of bookings, for development and tests only. */
import { hashPassword } from "../auth/passwords.js";
import { priceOfHour } from "../bookings/rules.js";
import { addDays, slotTimes, todayIn, weekdayOf } from "../common/time.js";
import { config } from "../config.js";
import { connect } from "./client.js";
import { courts, openingHours, payments, priceRules, reservations, users, venues } from "./schema.js";

const password = process.env.SAMPLE_PASSWORD;
if (!password || password.length < 8) {
  console.error("Set SAMPLE_PASSWORD (at least 8 characters). Every sample account will use it.");
  process.exit(1);
}

const { db, pool } = connect(config.databaseUrl);

// Always gives the same numbers, so every fresh install looks the same.
let state = 20261225;
const random = () => {
  state = (state * 1103515245 + 12345) % 2147483648;
  return state / 2147483648;
};
const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;

const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [6, 7];

const places = [
  {
    owner: 0, slug: "arena-senja", name: "Arena Senja", city: "Jakarta Selatan", timezone: "Asia/Jakarta",
    address: "Jl. Senja Raya No. 12, Jakarta Selatan", open: 7, close: 23,
    description: "Dua lapangan futsal vinyl dan badminton beratap, cocok untuk main sepulang kerja.",
    courts: [["Futsal A", "futsal", 180000], ["Futsal B", "futsal", 160000], ["Badminton 1", "badminton", 70000]],
  },
  {
    owner: 0, slug: "padel-pantai", name: "Padel Pantai", city: "Denpasar", timezone: "Asia/Makassar",
    address: "Jl. Ombak Timur No. 8, Denpasar", open: 6, close: 22,
    description: "Lapangan padel berdinding kaca dengan angin laut dan lampu malam.",
    courts: [["Padel Barat", "padel", 250000], ["Padel Timur", "padel", 250000]],
  },
  {
    owner: 1, slug: "gor-cendrawasih", name: "GOR Cendrawasih", city: "Jayapura", timezone: "Asia/Jayapura",
    address: "Jl. Bukit Cendrawasih No. 3, Jayapura", open: 8, close: 22,
    description: "Gedung olahraga keluarga dengan lantai kayu dan ruang tunggu yang luas.",
    courts: [["Badminton 1", "badminton", 60000], ["Badminton 2", "badminton", 60000], ["Futsal Utama", "futsal", 150000]],
  },
] as const;

if ((await db.select({ id: users.id }).from(users).limit(1)).length) {
  console.log("The database already has data, so nothing was added.");
} else {
  await db.transaction(async tx => {
    const passwordHash = await hashPassword(password);
    const people = await tx.insert(users).values([
      { name: "Bagas Pratama", email: "pemilik@example.com", role: "owner" as const, passwordHash },
      { name: "Maria Wanggai", email: "pemilik2@example.com", role: "owner" as const, passwordHash },
      { name: "Raka Wijaya", email: "penyewa@example.com", passwordHash },
      ...["Sinta Lestari", "Yoga Saputra", "Nadia Putri", "Dimas Hartono", "Ayu Kirana", "Fajar Nugroho"]
        .map((name, i) => ({ name, email: `teman${i + 1}@example.com`, passwordHash })),
    ]).returning({ id: users.id });
    const renters = people.slice(2);

    for (const { owner, open, close, courts: courtList, ...details } of places) {
      const [venue] = await tx.insert(venues).values({
        ...details, ownerId: people[owner]!.id, bankName: "Bank Contoh", bankAccount: "0000000000", bankHolder: details.name,
      }).returning();
      await tx.insert(openingHours).values([...WEEKDAYS, ...WEEKEND].map(weekday => ({
        venueId: venue!.id, weekday, openHour: open, closeHour: close,
      })));
      const today = todayIn(details.timezone);

      for (const [name, sport, basePrice] of courtList) {
        const [court] = await tx.insert(courts).values({ venueId: venue!.id, name, sport, basePrice }).returning();
        const rules = [
          { label: "Jam sibuk", weekdays: WEEKDAYS, startHour: 17, endHour: 22, price: Math.round(basePrice * 1.4 / 5000) * 5000 },
          { label: "Akhir pekan", weekdays: WEEKEND, startHour: open, endHour: close, price: Math.round(basePrice * 1.25 / 5000) * 5000 },
        ];
        await tx.insert(priceRules).values(rules.map(rule => ({ ...rule, courtId: court!.id })));

        // From 23 days ago to six days ahead, busier in the evening and on weekends.
        for (let offset = -23; offset <= 6; offset++) {
          const date = addDays(today, offset);
          const weekday = weekdayOf(date);
          for (let hour = open; hour < close;) {
            const hours = Math.min(pick([1, 1, 2]), close - hour);
            const busy = hour >= 17 ? 0.62 : weekday >= 6 ? 0.45 : 0.16;
            if (random() < busy * (offset > 1 ? 0.5 : 1)) {
              const priceLines = Array.from({ length: hours }, (_, i) => priceOfHour(basePrice, rules, weekday, hour + i));
              const totalPrice = priceLines.reduce((sum, line) => sum + line.price, 0);
              const times = slotTimes(details.timezone, date, hour, hour + hours);
              const createdAt = new Date(Math.min(times.startsAt.getTime() - 86_400_000, Date.now() - 3_600_000));
              const [booking] = await tx.insert(reservations).values({
                ...times, priceLines, totalPrice, createdAt, courtId: court!.id,
                // The first renter only gets a few, so their list stays easy to read.
                userId: random() < 0.03 ? renters[0]!.id : pick(renters.slice(1)).id,
                kind: "booking", status: "confirmed",
              }).returning({ id: reservations.id });
              await tx.insert(payments).values({
                reservationId: booking!.id, provider: "transfer", reference: `CB-${booking!.id.replaceAll("-", "").slice(0, 18).toUpperCase()}`,
                amount: totalPrice, status: "paid", paidAt: createdAt, createdAt,
              });
            }
            hour += hours;
          }
        }
      }
    }
  });
  console.log("Sample data added. Sign in with penyewa@example.com or pemilik@example.com and your SAMPLE_PASSWORD.");
}
await pool.end();
