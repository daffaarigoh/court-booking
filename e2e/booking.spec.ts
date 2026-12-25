import { expect, test, type Page } from "@playwright/test";

/** The password given to the sample data. */
const password = process.env.SAMPLE_PASSWORD ?? "";

async function signIn(page: Page, email: string) {
  await page.goto("/masuk");
  await expectNoSidewaysScroll(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(password);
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
  await page.getByLabel("Email").fill(`${name.replace(" ", ".").toLowerCase()}@example.com`);
  await page.getByLabel("Kata sandi").fill("rahasia-tes");
  await page.getByRole("button", { name: "Buat akun" }).click();
  await expect(page.getByRole("button", { name: "Keluar" })).toBeVisible();

  await page.goto("/");
  await expectNoSidewaysScroll(page);
  await page.getByRole("link", { name: "Arena Senja" }).click();
  await expect(page.getByRole("heading", { name: "Arena Senja" })).toBeVisible();

  // Ten days ahead is after the sample bookings, so every hour starts out free.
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
  await expect(page.getByText("0000000000")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Saya sudah transfer" }).click();
  await expect(page.getByText("Transfer sedang dicek", { exact: true })).toBeVisible();

  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await signIn(owner, "pemilik@example.com");
  await expect(owner).toHaveURL(/\/pemilik$/);
  await owner.goto("/pemilik/transfer");
  await owner.getByRole("listitem").filter({ hasText: name }).getByRole("button", { name: "Uang diterima" }).click();
  await expect(owner.getByText(name)).toBeHidden();
  // The renter's page notices it by itself.
  await expect(page.getByText("Terkonfirmasi")).toBeVisible();
  await expectNoSidewaysScroll(page);

  await owner.goto("/pemilik");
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
  await signIn(page, "pemilik@example.com");
  for (const [path, heading] of [["/pemilik/lapangan", "Lapangan & harga"], ["/pemilik/laporan", "Laporan"], ["/pemilik/refund", "Uang kembali"],
    ["/pemilik/transfer", "Transfer masuk"], ["/pemilik/tempat", "Profil tempat"]]) {
    await page.goto(path!);
    await expect(page.getByRole("heading", { name: heading!, level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});

test("someone registers a venue, and visitors can find it", async ({ page }) => {
  const name = `Lapangan ${Date.now().toString(36)}`;
  await page.goto("/daftarkan-tempat");
  await expect(page.getByRole("heading", { name: "Masuk dulu, ya." })).toBeVisible();
  await page.goto("/daftar?lanjut=/daftarkan-tempat");
  await page.getByLabel("Nama").fill("Rina Pemilik");
  await page.getByLabel("Email").fill(`${name.replace(" ", ".").toLowerCase()}@example.com`);
  await page.getByLabel("Kata sandi").fill("rahasia-tes");
  await page.getByRole("button", { name: "Buat akun" }).click();
  await page.getByLabel("Nama tempat").fill(name);
  await page.getByLabel("Kota").fill("Bandung");
  await page.getByLabel("Alamat lengkap").fill("Jl. Merdeka No. 1");
  await page.getByLabel("Cerita singkat").fill("Lantai kayu dengan lampu malam.");
  await page.getByLabel("Bank", { exact: true }).fill("Bank Tes");
  await page.getByLabel("Nomor rekening").fill("1234-5678-90");
  await page.getByLabel("Atas nama").fill("Rina");
  await page.getByText("Badminton", { exact: true }).click();
  await page.getByLabel("Nama lapangan").fill("Badminton 1");
  await page.getByLabel("Harga per jam (Rp)").fill("80000");
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Daftarkan tempat" }).click();
  await expect(page.getByRole("columnheader", { name: "Badminton 1" })).toBeVisible();
  await page.goto(`/?cari=${encodeURIComponent(name)}`);
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
});

test("the sign-in page shows no accounts or passwords", async ({ page }) => {
  await page.goto("/masuk");
  await expect(page.getByRole("button", { name: "Masuk" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/demo|contoh|@/i);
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

test("a slow answer for an old date does not replace the new schedule", async ({ page }) => {
  let first = true;
  await page.route("**/availability?date=*", async route => {
    if (first) {
      first = false;
      await new Promise(done => setTimeout(done, 3000));
    }
    await route.continue();
  });
  await page.goto("/tempat/padel-pantai");
  const late = page.waitForResponse(/availability/);
  const day = page.getByRole("radio").nth(12);
  await expect(async () => {
    await day.evaluate((input: HTMLInputElement) => input.click());
    await expect(page.getByRole("button", { name: /^Padel Barat, .*Rp/ }).first()).toBeVisible({ timeout: 1000 });
  }).toPass();
  await late;
  await page.waitForTimeout(3500);
  await expect(page.getByRole("button", { name: /^Padel Barat, .*Rp/ }).first()).toBeVisible({ timeout: 500 });
});

test("a signed-out visitor and a renter cannot open owner pages", async ({ page }) => {
  await page.goto("/pemilik");
  await expect(page.getByRole("heading", { name: "Masuk dulu, ya." })).toBeVisible();
  await signIn(page, "penyewa@example.com");
  await page.goto("/pemilik");
  await expect(page.getByRole("heading", { name: "Khusus pemilik tempat." })).toBeVisible();
});
