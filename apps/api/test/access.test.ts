import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { day, startApp } from "./helpers.js";

let t: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { t = await startApp(); });
afterAll(() => t.close());

describe("access", () => {
  it("needs a signed-in user, and an owner for owner pages", async () => {
    await t.http.get("/bookings").expect(401);
    await t.http.get("/owner/venues").expect(401);
    await t.http.get("/bookings").set("Cookie", "session=made-up").expect(401);
    await (await t.person()).get("/owner/venues").expect(403);
  });

  it("hides one renter's booking and payment from another", async () => {
    const [court, who, other] = [await t.court(), await t.person(), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    await other.get(`/bookings/${id}`).expect(404);
    await other.post(`/bookings/${id}/cancel`).expect(404);
    await other.post(`/bookings/${id}/payments`).expect(404);
    await other.get(`/payments/${reference}`).expect(404);
    await other.post(`/payments/${reference}/submitted`).expect(404);
    expect((await other.get("/bookings")).body).toEqual([]);
  });

  it("keeps every owner action inside the owner's own venues", async () => {
    const [ownerA, ownerB, who] = [await t.person("owner"), await t.person("owner"), await t.person()];
    const court = await t.court(ownerA.id);
    const booking = await t.bookAndPay(who, court.id);
    await t.webhook({ reference: booking.reference });
    await who.post(`/bookings/${booking.id}/cancel`).expect(200);
    const [refund] = (await ownerA.get("/owner/refunds").expect(200)).body as { id: string }[];
    const closure = (await ownerA.post("/owner/closures", { courtId: court.id, date: day(4), startHour: 8, endHour: 10, note: "Perawatan" }).expect(201)).body as { id: string };

    expect((await ownerB.get("/owner/venues")).body).toEqual([]);
    expect((await ownerB.get("/owner/refunds")).body).toEqual([]);
    await ownerB.get(`/owner/schedule?venueId=${court.venueId}&date=${day(3)}`).expect(404);
    await ownerB.get(`/owner/report?venueId=${court.venueId}&from=${day(0)}&to=${day(3)}`).expect(404);
    await ownerB.post("/owner/courts", { venueId: court.venueId, name: "Curian", sport: "futsal", basePrice: 50_000 }).expect(404);
    await ownerB.patch(`/owner/courts/${court.id}`, { basePrice: 1000 }).expect(404);
    await ownerB.put(`/owner/courts/${court.id}/price-rules`, { rules: [] }).expect(404);
    await ownerB.put(`/owner/venues/${court.venueId}/opening-hours`, { hours: [] }).expect(404);
    await ownerB.post("/owner/closures", { courtId: court.id, date: day(5), startHour: 8, endHour: 10, note: "Usil" }).expect(404);
    await ownerB.post(`/owner/reservations/${closure.id}/cancel`).expect(404);
    await ownerB.post(`/owner/refunds/${refund!.id}/complete`).expect(404);
    await ownerA.post(`/owner/refunds/${refund!.id}/complete`).expect(204);
  });
});

describe("accounts", () => {
  it("registers, signs in, and signs out", async () => {
    const email = `${randomUUID()}@example.com`;
    const agent = (await import("supertest")).default.agent(t.app.getHttpServer());
    const user = (await agent.post("/auth/register").send({ name: "Rina", email: email.toUpperCase(), password: "rahasia123" }).expect(201)).body as object;
    expect(user).toMatchObject({ email, role: "renter" });
    expect(JSON.stringify(user)).not.toContain("assword");
    await agent.post("/auth/logout").expect(204);
    await agent.get("/auth/me").expect(401);
    await agent.post("/auth/login").send({ email, password: "salah-sekali" }).expect(401);
    await agent.post("/auth/login").send({ email, password: "rahasia123" }).expect(200);
    await agent.get("/auth/me").expect(200);
    await agent.post("/auth/register").send({ name: "Rina", email, password: "rahasia123", role: "owner" }).expect(400);
  });

  it("changes the password and signs out every other device", async () => {
    const email = `${randomUUID()}@example.com`;
    const device = async (path: string) => {
      const agent = (await import("supertest")).default.agent(t.app.getHttpServer());
      await agent.post(`/auth/${path}`).send({ email, password: "rahasia123", ...(path === "register" && { name: "Rina" }) });
      return agent;
    };
    const [laptop, phone] = [await device("register"), await device("login")];
    await laptop.post("/auth/password").send({ current: "salah-sekali", password: "sandi-baru-1" }).expect(400);
    await laptop.post("/auth/password").send({ current: "rahasia123", password: "sandi-baru-1" }).expect(204);
    await laptop.get("/auth/me").expect(200);
    await phone.get("/auth/me").expect(401);
    await t.http.post("/auth/login").send({ email, password: "rahasia123" }).expect(401);
    await t.http.post("/auth/login").send({ email, password: "sandi-baru-1" }).expect(200);
  });

  it("slows down password guessing", async () => {
    const email = `${randomUUID()}@example.com`;
    const attempts = [];
    for (let i = 0; i < 12; i++) attempts.push((await t.http.post("/auth/login").send({ email, password: "tebakan-saja" })).status);
    expect(attempts.slice(0, 10)).toEqual(Array(10).fill(401));
    expect(attempts.slice(10)).toEqual([429, 429]);
  });
});

describe("owner tools", () => {
  it("cannot close hours that are booked, and blocks booking of closed hours", async () => {
    const owner = await t.person("owner");
    const [court, who] = [await t.court(owner.id), await t.person()];
    await t.book(who, court.id, 10).expect(201);
    const close = (startHour: number, endHour: number) =>
      owner.post("/owner/closures", { courtId: court.id, date: day(3), startHour, endHour, note: "Turnamen" });
    await close(9, 12).expect(409);
    const { id } = (await close(12, 14).expect(201)).body as { id: string };
    await t.book(who, court.id, 13).expect(409);
    await owner.post(`/owner/reservations/${id}/cancel`).expect(204);
    await t.book(who, court.id, 13).expect(201);
  });

  it("reports income after refunds, and occupancy without closed hours", async () => {
    const owner = await t.person("owner");
    const [court, who] = [await t.court(owner.id), await t.person()];
    for (const hour of [10, 12]) await t.webhook({ reference: (await t.bookAndPay(who, court.id, hour)).reference });
    const cancelled = await t.bookAndPay(who, court.id, 14);
    await t.webhook({ reference: cancelled.reference });
    await who.post(`/bookings/${cancelled.id}/cancel`).expect(200);
    await owner.post("/owner/closures", { courtId: court.id, date: day(3), startHour: 18, endHour: 22, note: "Perawatan" }).expect(201);

    const report = (await owner.get(`/owner/report?venueId=${court.venueId}&from=${day(3)}&to=${day(3)}`).expect(200)).body as object;
    expect(report).toMatchObject({ income: 200_000, bookings: 2, bookedHours: 2, openHours: 10, occupancy: 0.2, days: [{ date: day(3), income: 200_000 }] });
  });
});
