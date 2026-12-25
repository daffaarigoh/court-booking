# Portfolio entry

**Title:** Court Booking

**ID:** Aplikasi sewa lapangan olahraga. Penyewa melihat jam kosong, memesan, dan membayar. Pemilik mengatur jadwal, harga, dan laporan. PostgreSQL menjamin satu jam tidak bisa dipesan dua orang, dibuktikan dengan tes 50 pemesanan bersamaan.

**EN:** A sports court rental app. Renters see free hours, book, and pay. Owners manage schedules, prices, and reports. PostgreSQL guarantees that one hour is never sold twice, proven by a test with 50 simultaneous bookings.

**Tags:** Next.js, NestJS, PostgreSQL, Redis

**Flowchart steps**

| # | ID | EN |
|---|---|---|
| 1 | Penyewa memilih jam | Renter picks an hour |
| 2 | Database mengecek bentrok | Database checks for overlap |
| 3 | Jam ditahan 10 menit | Hour is held for 10 minutes |
| 4 | Pembayaran diperiksa | Payment is checked |
| 5 | Pesanan terkonfirmasi | Booking is confirmed |
| 6 | Muncul di jadwal pemilik | Appears in the owner's schedule |

Branches: not paid in time → the hour is released. Late payment for a taken hour → refund.

**Screenshot:** `docs/images/home-desktop.png` (1600×900)

**Limits to state:** Midtrans has only been tested against a local stand-in, and the venues in the pictures are fictional.
