import { Test } from "@nestjs/testing";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { eq, sql } from "drizzle-orm";
import { createHmac, randomUUID } from "node:crypto";
import supertest from "supertest";
import { AppModule } from "../src/app.module.js";
import { AuthService } from "../src/auth/auth.service.js";
import { addDays, todayIn } from "../src/common/time.js";
import { config } from "../src/config.js";
import type { Db } from "../src/db/client.js";
import { DB } from "../src/db/db.module.js";
import { courts, openingHours, refunds, reservations, users, venues } from "../src/db/schema.js";
import { setup } from "../src/setup.js";

export const ZONE = "Asia/Jakarta";
export const day = (offset: number) => addDays(todayIn(ZONE), offset);

export async function startApp() {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = setup(module.createNestApplication<NestExpressApplication>({ rawBody: true })) as NestExpressApplication;
  await app.listen(0);
  const db = app.get<Db>(DB);
  const auth = app.get(AuthService);
  const http = supertest(app.getHttpServer());

  /** A new signed-in user, so tests never share accounts. */
  async function person(role: "renter" | "owner" = "renter") {
    const [user] = await db.insert(users)
      .values({ role, name: `Tes ${role}`, email: `${randomUUID()}@demo.test`, passwordHash: "x" }).returning();
    const cookie = `session=${(await auth.startSession(user!.id)).token}`;
    const send = (method: "get" | "post" | "put" | "patch") => (path: string, body?: object) =>
      http[method](path).set("Cookie", cookie).send(body);
    return { id: user!.id, get: send("get"), post: send("post"), put: send("put"), patch: send("patch") };
  }

  /** A venue open every day from 08:00 to 22:00, with one court for Rp100.000 an hour. */
  async function court(ownerId?: string) {
    ownerId ??= (await person("owner")).id;
    const [venue] = await db.insert(venues).values({
      ownerId, slug: randomUUID(), name: "Tempat Tes", city: "Jakarta", address: "-", description: "-", timezone: ZONE,
    }).returning();
    await db.insert(openingHours).values([1, 2, 3, 4, 5, 6, 7].map(weekday => ({ venueId: venue!.id, weekday, openHour: 8, closeHour: 22 })));
    const [created] = await db.insert(courts).values({ venueId: venue!.id, name: "Lapangan 1", sport: "futsal", basePrice: 100_000 }).returning();
    return { ...created!, slug: venue!.slug };
  }

  type Person = Awaited<ReturnType<typeof person>>;
  const book = (who: Person, courtId: string, startHour = 10, hours = 1, date = day(3)) =>
    who.post("/bookings", { courtId, date, startHour, hours });

  /** Books and opens a payment. */
  async function bookAndPay(who: Person, courtId: string, startHour = 10, date = day(3)) {
    const booking = (await book(who, courtId, startHour, 1, date).expect(201)).body as { id: string; totalPrice: number };
    const { reference } = (await who.post(`/bookings/${booking.id}/payments`).expect(201)).body as { reference: string };
    return { ...booking, reference };
  }

  function webhook(event: { eventId?: string; reference: string; amount?: number; status?: "paid" | "failed" }, secret = config.webhookSecret) {
    const body = JSON.stringify({ eventId: randomUUID(), amount: 100_000, status: "paid", ...event });
    return http.post("/webhooks/payments").type("json")
      .set("x-payment-signature", createHmac("sha256", secret).update(body).digest("hex")).send(body);
  }

  const lapse = (id: string) =>
    db.update(reservations).set({ holdExpiresAt: sql`now() - interval '1 second'` }).where(eq(reservations.id, id));
  const stored = async (id: string) => (await db.select().from(reservations).where(eq(reservations.id, id)))[0]!;
  const allRefunds = () => db.select().from(refunds);

  return { app, db, http, person, court, book, bookAndPay, webhook, lapse, stored, allRefunds };
}
