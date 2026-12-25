import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string) {
  await page.goto("/masuk");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill("demo1234");
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page.getByRole("button", { name: "Keluar" })).toBeVisible();
}

async function expectNoSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

test("a renter books and pays, and the owner sees it in the schedule", async ({ page, browser }) => {
  const name = `Tamu ${Date.now().toString(36)}`;
  await page.goto("/daftar");
  await page.getByLabel("Nama").fill(name);
  await page.getByLabel("Email").fill(`${name.replace(" ", ".").toLowerCase()}@demo.test`);
  await page.getByLabel("Kata sandi").fill("rahasia-tes");
  await page.getByRole("button", { name: "Buat akun" }).click();
  await expect(page.getByRole("button", { name: "Keluar" })).toBeVisible();

  await page.goto("/");
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: "Arena Senja" }).click();
  await expect(page.getByRole("heading", { name: "Arena Senja" })).toBeVisible();

  // Ten days ahead is after the demo bookings, so every hour starts out free.
  const day = page.getByRole("radio").nth(10);
  await day.evaluate((input: HTMLInputElement) => input.click());
  const hour = page.getByRole("button", { name: /^Futsal A, .*Rp/ }).first();
  const label = (await hour.getAttribute("aria-label"))!.match(/, (\d\d\.\d\d) sampai/)![1]!;
  await hour.click();
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Pesan jam ini" }).click();

  await expect(page.getByText("Menunggu pembayaran")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^(9|10):\d\d$/);
  await page.getByRole("button", { name: /^Bayar Rp/ }).click();
  await page.getByRole("button", { name: "Buat pembayaran gagal" }).click();
  await expect(page.getByText("Menunggu pembayaran")).toBeVisible();
  await page.getByRole("button", { name: /^Bayar Rp/ }).click();
  await page.getByRole("button", { name: "Bayar sekarang" }).click();
  await expect(page.getByText("Terkonfirmasi")).toBeVisible();
  await expectNoSidewaysScroll(page);

  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await signIn(owner, "pemilik@demo.test");
  await expect(owner).toHaveURL(/\/pemilik$/);
  const picker = owner.locator("input[type=date]");
  await expect(picker).toBeVisible();
  const today = await picker.inputValue();
  const target = new Date(`${today}T00:00:00Z`);
  target.setUTCDate(target.getUTCDate() + 10);
  await picker.fill(target.toISOString().slice(0, 10));
  const booking = owner.getByRole("button", { name: new RegExp(`${name} ?${label}`) });
  await expect(booking).toBeVisible();

  // The owner cancels, and the renter gets everything back.
  await booking.click();
  await owner.getByRole("button", { name: "Batalkan pesanan" }).click();
  await owner.getByRole("button", { name: "Ya, batalkan" }).click();
  await expect(booking).toBeHidden();
  await ownerContext.close();
  await page.reload();
  await expect(page.getByText("sedang diproses pemilik tempat")).toBeVisible();
});

test("owner pages fit the screen and show their data", async ({ page }) => {
  await signIn(page, "pemilik@demo.test");
  for (const [path, heading] of [["/pemilik/lapangan", "Lapangan & harga"], ["/pemilik/laporan", "Laporan"], ["/pemilik/refund", "Uang kembali"]]) {
    await page.goto(path!);
    await expect(page.getByRole("heading", { name: heading!, level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});

test("booking works with the keyboard only", async ({ page }) => {
  await page.goto("/tempat/padel-pantai");
  await page.getByRole("radio").nth(12).focus();
  await page.keyboard.press("Space");
  const hour = page.getByRole("button", { name: /^Padel Barat, .*Rp/ }).first();
  await hour.focus();
  await page.keyboard.press("Enter");
  await expect(hour).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Pesan jam ini" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/masuk\?lanjut=/);
});

test("a signed-out visitor and a renter cannot open owner pages", async ({ page }) => {
  await page.goto("/pemilik");
  await expect(page.getByRole("heading", { name: "Masuk dulu, ya." })).toBeVisible();
  await signIn(page, "penyewa@demo.test");
  await page.goto("/pemilik");
  await expect(page.getByRole("heading", { name: "Khusus pemilik tempat." })).toBeVisible();
});
