/** Takes the README pictures from the running app with fresh sample data. Usage: SAMPLE_PASSWORD=... node scripts/screenshots.mjs [folder] */
/* global document */
import { chromium } from "@playwright/test";

const folder = process.argv[2] ?? "docs/images";
const baseURL = process.env.BASE_URL ?? "http://127.0.0.1:3010";
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
const errors = [];

async function open(viewport, email) {
  const context = await browser.newContext({ baseURL, viewport, locale: "id-ID" });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error" && !message.text().includes("401")) errors.push(message.text()); });
  if (email) {
    await page.goto("/masuk");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Kata sandi").fill(process.env.SAMPLE_PASSWORD);
    await page.getByRole("button", { name: "Masuk" }).click();
    await page.getByRole("button", { name: "Keluar" }).waitFor();
  }
  return page;
}
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  // Let the entrance animations finish.
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${folder}/${name}.png` });
};
async function pick(page) {
  await page.getByRole("radio").nth(1).evaluate(input => input.click());
  await page.getByRole("button", { name: /^Futsal A, .*Rp/ }).first().waitFor();
  await page.getByRole("button", { name: /^Futsal A, .*Rp/ }).first().click();
}

const wide = { width: 1600, height: 900 };
const phone = { width: 375, height: 780 };

for (const [size, viewport] of [["desktop", wide], ["phone", phone]]) {
  const visitor = await open(viewport);
  await visitor.goto("/");
  await shot(visitor, `home-${size}`);
  await visitor.goto("/tempat/arena-senja");
  await pick(visitor);
  await visitor.locator("#jadwal").evaluate(element => element.scrollIntoView());
  await shot(visitor, `venue-${size}`);

  const owner = await open(viewport, "pemilik@example.com");
  await owner.getByRole("table").waitFor();
  await shot(owner, `schedule-${size}`);
  await owner.goto("/pemilik/laporan");
  await owner.getByText("Per lapangan").waitFor();
  await shot(owner, `report-${size}`);
  await owner.goto("/pemilik/lapangan");
  await owner.getByRole("heading", { level: 1 }).waitFor();
  await shot(owner, `courts-${size}`);

  const renter = await open(viewport, "penyewa@example.com");
  await renter.goto("/pesanan");
  await renter.locator("main li").first().waitFor();
  await shot(renter, `bookings-${size}`);
  await renter.locator("main li a").first().click();
  await renter.getByText("Biaya").waitFor();
  await shot(renter, `booking-${size}`);
}
await browser.close();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
