import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp } from "./helpers.js";

let t: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { t = await startApp({ payments: "transfer" }); });
afterAll(() => t.close());

const details = {
  name: "Lapangan Baru", city: "Bandung", address: "Jl. Merdeka No. 1", description: "Lapangan futsal di tengah kota.", timezone: "Asia/Jakarta",
  bankName: "Bank Tes", bankAccount: "123-456 7890", bankHolder: "Rina",
};
const newVenue = { ...details, openHour: 8, closeHour: 22, courtName: "Futsal A", sport: "futsal", basePrice: 100_000 };
type Transfer = { id: string; reference: string; amount: number };

async function submitted() {
  const owner = await t.person("owner");
  const [court, renter] = [await t.court(owner.id), await t.person()];
  const { id, reference } = await t.bookAndPay(renter, court.id);
  await renter.post(`/payments/${reference}/submitted`).expect(204);
  const [transfer] = (await owner.get("/owner/transfers").expect(200)).body as Transfer[];
  return { owner, renter, court, id, reference, transfer: transfer! };
}

describe("bank transfers", () => {
  it("shows the venue's account, holds the hours for the owner, and confirms", async () => {
    const { owner, renter, id, reference, transfer } = await submitted();
    expect((await renter.get(`/payments/${reference}`)).body).toMatchObject({ bankAccount: "1234567890", amount: 100_000 });
    expect((await renter.get(`/bookings/${id}`)).body).toMatchObject({ status: "held", transferSubmitted: true });
    expect((await t.stored(id)).holdExpiresAt!.getTime() - Date.now()).toBeGreaterThan(11 * 3_600_000);
    expect(transfer).toMatchObject({ reference, amount: 100_000 });
    expect((await owner.post(`/owner/transfers/${transfer.id}`, { received: true }).expect(200)).body).toEqual({ outcome: "confirmed" });
    expect((await t.stored(id)).status).toBe("confirmed");
    expect((await owner.get("/owner/transfers")).body).toEqual([]);
  });

  it("gives ten minutes to try again after the owner finds no money", async () => {
    const { owner, renter, id, transfer } = await submitted();
    await owner.post(`/owner/transfers/${transfer.id}`, { received: false }).expect(200);
    const booking = await t.stored(id);
    expect(booking.status).toBe("held");
    expect(booking.holdExpiresAt!.getTime() - Date.now()).toBeLessThan(11 * 60_000);
    const retry = (await renter.post(`/bookings/${id}/payments`).expect(201)).body as { reference: string };
    expect(retry.reference).not.toBe(transfer.reference);
  });

  it("hides transfers from other owners and renters, and refuses expired bookings", async () => {
    const { renter, transfer } = await submitted();
    const stranger = await t.person("owner");
    expect((await stranger.get("/owner/transfers")).body).toEqual([]);
    await stranger.post(`/owner/transfers/${transfer.id}`, { received: true }).expect(404);
    await renter.get("/owner/transfers").expect(403);
    await renter.post(`/owner/transfers/${transfer.id}`, { received: true }).expect(403);

    const late = await t.bookAndPay(renter, (await t.court()).id);
    await t.lapse(late.id);
    await renter.post(`/payments/${late.reference}/submitted`).expect(409);
  });

  it("refuses every Midtrans notification when Midtrans is not set up", async () => {
    const { reference } = await submitted();
    await t.webhook({ reference }, "").expect(401);
  });
});

describe("registering a venue", () => {
  it("turns a renter into an owner whose venue can be booked, without showing the bank account", async () => {
    const someone = await t.person();
    await someone.get("/owner/venues").expect(403);
    const first = (await someone.post("/owner/venues", newVenue).expect(201)).body as { id: string; slug: string };
    const second = (await someone.post("/owner/venues", newVenue).expect(201)).body as { slug: string };
    expect(second.slug).not.toBe(first.slug);
    expect((await someone.get("/auth/me")).body).toMatchObject({ role: "owner" });
    expect((await someone.get("/owner/venues")).body).toHaveLength(2);

    const shown = (await t.http.get(`/venues/${first.slug}`).expect(200)).body as { courts: { id: string }[] };
    expect(JSON.stringify(shown)).not.toContain("1234567890");
    await t.book(await t.person(), shown.courts[0]!.id).expect(201);

    await someone.put(`/owner/venues/${first.id}`, { ...details, name: "Nama Baru" }).expect(204);
    expect((await t.http.get(`/venues/${first.slug}`)).body).toMatchObject({ name: "Nama Baru" });
    await (await t.person("owner")).put(`/owner/venues/${first.id}`, details).expect(404);
  });

  it("explains what is wrong with the form", async () => {
    const someone = await t.person();
    await someone.post("/owner/venues", { ...newVenue, bankAccount: "abc" }).expect(400);
    await someone.post("/owner/venues", { ...newVenue, openHour: 22, closeHour: 8 }).expect(400);
    expect((await someone.get("/auth/me")).body).toMatchObject({ role: "renter" });
  });
});
