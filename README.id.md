# Court Booking

[English](README.md)

Aplikasi web untuk menyewa lapangan futsal, badminton, dan padel. Penyewa melihat jam kosong, memesan, dan membayar. Pemilik mengatur jadwal, harga, dan laporan.

![Halaman tempat dengan jam kosong dan terisi](docs/images/venue-desktop.png)

## Masalahnya

Banyak lapangan masih dipesan lewat chat. Dua orang bisa meminta jam yang sama, janji bayar terlupa, dan jadwal dicatat manual. Aplikasi ini menjawab tiga pertanyaan dengan pasti:

- **Apakah jam ini benar-benar kosong?** PostgreSQL sendiri yang menolak pesanan bertumpuk, jadi satu jam tidak bisa terjual dua kali.
- **Bagaimana kalau sudah pesan tapi tidak bayar?** Jam ditahan 10 menit, lalu dilepas lagi.
- **Bagaimana kalau pembayaran datang terlambat atau dua kali?** Pesanan dihidupkan lagi kalau jamnya masih kosong. Kalau tidak, uangnya masuk daftar pengembalian milik pemilik.

## Alur pesanan

```mermaid
flowchart TD
    A[Penyewa memilih jam] --> B{Bertumpuk?}
    B -- Ya --> C[Ditolak: pilih jam lain]
    B -- Tidak --> D[Ditahan 10 menit]
    D --> E{Webhook pembayaran bertanda tangan}
    E -- Dibayar tepat waktu --> F[Terkonfirmasi]
    E -- Tidak dibayar --> G[Kedaluwarsa: jam kosong lagi]
    G -- Uang datang terlambat --> H{Masih kosong?}
    H -- Ya --> F
    H -- Tidak --> I[Uang kembali]
    F --> J[Muncul di jadwal pemilik]
    F -- Dibatalkan --> K[Uang kembali sesuai aturan]
```

Aturan uang kembali: 100% kalau batal paling lambat 24 jam sebelumnya, 50% kalau 6 sampai 24 jam, dan 0 setelah itu. Kalau pemilik yang membatalkan, uang penyewa selalu kembali penuh.

## Cara menjalankan

Yang dibutuhkan hanya [Docker](https://www.docker.com/).

```bash
docker compose up --build
```

Buka http://localhost:3010. Database dibuat dan diisi data contoh saat pertama kali dijalankan.

| Peran | Email | Kata sandi |
|---|---|---|
| Penyewa | `penyewa@demo.test` | `demo1234` |
| Pemilik dua tempat | `pemilik@demo.test` | `demo1234` |
| Pemilik satu tempat | `pemilik2@demo.test` | `demo1234` |

Dokumentasi API ada di http://localhost:4010/docs.

<details>
<summary>Menjalankan untuk pengembangan</summary>

Butuh juga Node.js 24.

```bash
npm install
npm run services                 # PostgreSQL dan Redis di Docker
npm run build -w api
npm run db:setup                 # tabel dan data contoh
npm run dev:api                  # di satu terminal
npm run dev:web                  # di terminal lain
```

Tanpa file `.env` pun bisa jalan. Daftar pengaturannya ada di [.env.example](.env.example).

</details>

## Tampilan

| Jadwal pemilik | Laporan |
|---|---|
| ![Jadwal harian semua lapangan](docs/images/schedule-desktop.png) | ![Pendapatan dan okupansi](docs/images/report-desktop.png) |

| Beranda | Pilih jam | Jadwal | Laporan |
|---|---|---|---|
| ![Beranda di ponsel](docs/images/home-phone.png) | ![Pilih jam di ponsel](docs/images/venue-phone.png) | ![Jadwal di ponsel](docs/images/schedule-phone.png) | ![Laporan di ponsel](docs/images/report-phone.png) |

## Dibuat dengan

| Bagian | Alat |
|---|---|
| Website | Next.js 16, React 19, Tailwind CSS 4 |
| API | NestJS 12, Drizzle ORM, OpenAPI |
| Data | PostgreSQL 18, Redis 8 dengan BullMQ |
| Tes | Vitest, Supertest, Playwright, GitHub Actions |

Alasan dan kekurangan setiap pilihan besar ada di [docs/keputusan.md](docs/keputusan.md).

## Tes

```bash
npm run services && npm test     # tes API dengan PostgreSQL dan Redis sungguhan
npm run test:e2e                 # tes browser, saat aplikasi sedang jalan
```

`npm run test:e2e` butuh browser: jalankan `npx playwright install chromium` sekali, atau isi `BROWSER_CHANNEL=chrome` untuk memakai Chrome milikmu.

Yang dites antara lain:

- 50 orang memesan jam yang sama pada saat bersamaan: tepat satu yang berhasil.
- Database menolak jadwal bertumpuk tanpa bantuan kode aplikasi.
- Webhook yang berulang, palsu, terlambat, atau tidak berurutan.
- Pemilik yang mencoba melihat atau mengubah data pemilik lain.
- Penyewa memesan dan membayar, lalu pemilik melihatnya, di ukuran ponsel dan desktop.

## Batasan

- Pembayaran hanya simulasi. Belum ada layanan pembayaran sungguhan yang tersambung.
- Uang kembali dicatat, tapi pemilik yang mengirim uangnya.
- Pesanan per jam penuh, maksimal tiga jam berurutan dan 30 hari ke depan.
- Akun pemilik berasal dari data contoh. Belum ada halaman daftar sebagai pemilik.
- Belum ada email, lupa kata sandi, atau notifikasi ponsel.
- Semua tempat, orang, dan alamat fiktif.
