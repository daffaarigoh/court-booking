import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { payments, refunds, reservations } from "../src/db/schema.js";
import { startApp } from "./helpers.js";

let t: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { t = await startApp(); });
afterAll(() => t.close());

const refundOf = async (reservationId: string) =>
  (await t.db.select({ amount: refunds.amount, reason: refunds.reason }).from(refunds)
    .innerJoin(payments, eq(payments.id, refunds.paymentId)).where(eq(payments.reservationId, reservationId)));

describe("payment webhooks", () => {
  it("confirms once when the same event arrives many times at once", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    const eventId = randomUUID();
    const answers = await Promise.all(Array.from({ length: 10 }, () => t.webhook({ eventId, reference }).expect(200)));
    const outcomes = answers.map(answer => (answer.body as { outcome: string }).outcome).sort();
    expect(outcomes).toEqual(["confirmed", ...Array<string>(9).fill("duplicate")]);
    expect((await t.stored(id)).status).toBe("confirmed");
    expect(await refundOf(id)).toEqual([]);
  });

  it("rejects a forged signature and a wrong amount", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    await t.webhook({ reference }, "wrong-secret").expect(401);
    await t.http.post("/webhooks/midtrans").send({ order_id: reference, gross_amount: "100000.00", transaction_status: "settlement" }).expect(401);
    expect((await t.webhook({ reference, amount: 1 })).body).toEqual({ outcome: "wrong_amount" });
    expect((await t.stored(id)).status).toBe("held");
  });

  it("ignores a late failure after the money arrived, and accepts success after a failure", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const first = await t.bookAndPay(who, court.id, 10);
    await t.webhook({ reference: first.reference });
    expect((await t.webhook({ reference: first.reference, state: "expire" })).body).toEqual({ outcome: "already_paid" });
    expect((await t.stored(first.id)).status).toBe("confirmed");

    const second = await t.bookAndPay(who, court.id, 12);
    await t.webhook({ reference: second.reference, state: "expire" });
    expect((await t.stored(second.id)).status).toBe("held");
    expect((await t.webhook({ reference: second.reference })).body).toEqual({ outcome: "confirmed" });
  });

  it("brings back an expired booking when its hours are still free", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    await t.lapse(id);
    await t.db.update(reservations).set({ status: "expired" }).where(eq(reservations.id, id));
    expect((await t.webhook({ reference })).body).toEqual({ outcome: "confirmed" });
    expect((await t.stored(id)).status).toBe("confirmed");
  });

  it("refunds a late payment when someone else has the hours", async () => {
    const [court, late, quick] = [await t.court(), await t.person(), await t.person()];
    const { id, reference } = await t.bookAndPay(late, court.id);
    await t.lapse(id);
    const winner = await t.bookAndPay(quick, court.id);
    expect((await t.webhook({ reference })).body).toEqual({ outcome: "refund_late" });
    expect((await t.stored(id)).status).toBe("expired");
    expect((await t.stored(winner.id)).status).toBe("held");
    expect(await refundOf(id)).toEqual([{ amount: 100_000, reason: "late_payment" }]);
  });

  it("refunds the second of two successful payments", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    await t.webhook({ reference, state: "expire" });
    const retry = (await who.post(`/bookings/${id}/payments`).expect(201)).body as { reference: string };
    expect(retry.reference).not.toBe(reference);
    await t.webhook({ reference: retry.reference });
    expect((await t.webhook({ reference })).body).toEqual({ outcome: "refund_duplicate" });
    expect(await refundOf(id)).toEqual([{ amount: 100_000, reason: "duplicate_payment" }]);
  });

  it("sends the order to Midtrans, and waits while the customer is still choosing", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    expect(t.midtrans.orders.at(-1)).toMatchObject({
      transaction_details: { order_id: reference, gross_amount: 100_000 }, callbacks: { finish: expect.stringContaining(`/pesanan/${id}`) as string },
    });
    for (const state of ["pending", "deny"]) expect((await t.webhook({ reference, state })).body).toEqual({ outcome: "ignored" });
    expect((await t.stored(id)).status).toBe("held");
    // Opening the payment again returns the same page instead of a second order.
    const again = (await who.post(`/bookings/${id}/payments`).expect(201)).body as object;
    expect(again).toEqual({ reference, url: `https://midtrans.test/${reference}` });
  });

  it("opens one payment for parallel requests", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const { id } = (await t.book(who, court.id)).body as { id: string };
    const answers = await Promise.all(Array.from({ length: 5 }, () => who.post(`/bookings/${id}/payments`).expect(201)));
    expect(new Set(answers.map(answer => (answer.body as { reference: string }).reference)).size).toBe(1);
  });
});

describe("cancelling", () => {
  it("returns everything a day ahead, and frees the hours", async () => {
    const [court, who, next] = [await t.court(), await t.person(), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    await t.webhook({ reference });
    expect((await who.post(`/bookings/${id}/cancel`).expect(200)).body).toMatchObject({ status: "cancelled", refundAmount: 100_000 });
    await who.post(`/bookings/${id}/cancel`).expect(409);
    await t.book(next, court.id).expect(201);
  });

  it("returns half between 6 and 24 hours ahead", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    await t.webhook({ reference });
    const startsAt = new Date(Date.now() + 8 * 3_600_000);
    await t.db.update(reservations).set({ startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000) }).where(eq(reservations.id, id));
    expect((await who.post(`/bookings/${id}/cancel`).expect(200)).body).toMatchObject({ refundAmount: 50_000 });
  });

  it("refunds money that arrives after the booking was cancelled", async () => {
    const [court, who] = [await t.court(), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    await who.post(`/bookings/${id}/cancel`).expect(200);
    expect((await t.webhook({ reference })).body).toEqual({ outcome: "refund_late" });
    expect((await t.stored(id)).status).toBe("cancelled");
  });

  it("refunds everything when the owner cancels", async () => {
    const owner = await t.person("owner");
    const [court, who] = [await t.court(owner.id), await t.person()];
    const { id, reference } = await t.bookAndPay(who, court.id);
    await t.webhook({ reference });
    await owner.post(`/owner/reservations/${id}/cancel`).expect(204);
    expect(await refundOf(id)).toEqual([{ amount: 100_000, reason: "owner_cancelled" }]);
  });
});

