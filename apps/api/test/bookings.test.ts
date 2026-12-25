import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { HoldQueue } from "../src/bookings/hold-queue.js";
import { isOverlap } from "../src/db/client.js";
import { reservations } from "../src/db/schema.js";
import { slotTimes } from "../src/common/time.js";
import { day, startApp, ZONE } from "./helpers.js";

let t: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { t = await startApp(); });
afterAll(() => t.app.close());

describe("double booking", () => {
  it("lets exactly one of 50 simultaneous requests win", async () => {
    const court = await t.court();
    const people = await Promise.all(Array.from({ length: 50 }, () => t.person()));
    const answers = await Promise.all(people.map(who => t.book(who, court.id)));
    const statuses = answers.map(answer => answer.status).sort();
    expect(statuses).toEqual([201, ...Array<number>(49).fill(409)]);
    expect(await t.db.select().from(reservations).where(eq(reservations.courtId, court.id))).toHaveLength(1);
  });

  it("is refused by the database itself, without any application code", async () => {
    const court = await t.court();
    const user = await t.person();
    const add = (from: number, to: number) => t.db.insert(reservations).values({
      ...slotTimes(ZONE, day(3), from, to), courtId: court.id, userId: user.id, kind: "booking", status: "confirmed",
    });
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => add(10, 12)));
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    await expect(add(11, 13)).rejects.toSatisfy(isOverlap);
    await expect(add(12, 13)).resolves.toBeDefined();
  });

  it("catches partial overlaps and allows neighbouring hours and other courts", async () => {
    const [court, other, who] = [await t.court(), await t.court(), await t.person()];
    await t.book(who, court.id, 10, 2).expect(201);
    await t.book(who, court.id, 11, 2).expect(409);
    await t.book(who, court.id, 9, 3).expect(409);
    await t.book(who, court.id, 12, 1).expect(201);
    await t.book(who, other.id, 10, 2).expect(201);
  });
});

describe("holds", () => {
  it("frees the hours when a hold runs out, even without the background job", async () => {
    const [court, first, second] = [await t.court(), await t.person(), await t.person()];
    const { id } = (await t.book(first, court.id).expect(201)).body as { id: string };
    await t.lapse(id);
    expect((await first.get(`/bookings/${id}`)).body).toMatchObject({ status: "expired" });
    const slots = (await t.http.get(`/venues/${court.slug}/availability?date=${day(3)}`)).body as Record<string, { hour: number; state: string }[]>;
    expect(slots[court.id]!.find(slot => slot.hour === 10)!.state).toBe("free");
    await t.book(second, court.id).expect(201);
    expect((await t.stored(id)).status).toBe("expired");
  });

  it("is ended by the background job", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const { id } = (await t.book(who, court.id).expect(201)).body as { id: string };
    await t.lapse(id);
    t.app.get(HoldQueue).scheduleExpiry(id, new Date());
    await vi.waitFor(async () => expect((await t.stored(id)).status).toBe("expired"), { timeout: 15_000, interval: 200 });
  });

  it("allows at most three unpaid bookings, also for parallel requests", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const answers = await Promise.all([8, 9, 10, 11, 12, 13].map(hour => t.book(who, court.id, hour)));
    expect(answers.filter(answer => answer.status === 201)).toHaveLength(3);
  });
});

describe("booking rules", () => {
  it("rejects closed hours, past days, days too far ahead, and invalid input", async () => {
    const [court, who] = [await t.court(), await t.person()];
    await t.book(who, court.id, 7).expect(400);
    await t.book(who, court.id, 21, 2).expect(400);
    await t.book(who, court.id, 10, 4).expect(400);
    await t.book(who, court.id, 10, 1, day(-1)).expect(400);
    await t.book(who, court.id, 10, 1, day(31)).expect(400);
    await t.book(who, court.id, 10, 1, "2027-02-31").expect(400);
    await who.post("/bookings", { courtId: court.id, date: day(3), startHour: 10, hours: 1, totalPrice: 1 }).expect(400);
  });

  it("keeps the price of the moment of booking", async () => {
    const owner = await t.person("owner");
    const [court, who] = [await t.court(owner.id), await t.person()];
    await owner.put(`/owner/courts/${court.id}/price-rules`, {
      rules: [{ label: "Jam sibuk", weekdays: [1, 2, 3, 4, 5, 6, 7], startHour: 17, endHour: 22, price: 150_000 }],
    }).expect(204);
    const booking = (await t.book(who, court.id, 16, 2).expect(201)).body as { id: string; totalPrice: number };
    expect(booking.totalPrice).toBe(250_000);
    await owner.patch(`/owner/courts/${court.id}`, { basePrice: 900_000 }).expect(200);
    expect((await who.get(`/bookings/${booking.id}`)).body).toMatchObject({ totalPrice: 250_000 });
  });
});
