# Keputusan teknis

Catatan singkat tentang pilihan besar di proyek ini: apa yang dipilih, kenapa, dan apa kekurangannya.

## 1. Jadwal bertumpuk dicegah oleh database

**Pilihan:** PostgreSQL menolak dua pesanan yang jamnya bertumpuk, lewat *exclusion constraint* `reservations_no_overlap`.

**Alasan:** Kalau hanya dicek di kode ("apakah jam ini kosong?"), dua orang bisa sama-sama melihat kosong lalu sama-sama memesan. Database memeriksa saat data disimpan, jadi celah itu tidak ada.

**Kekurangan:** Aplikasi jadi terikat pada PostgreSQL. MySQL, misalnya, tidak punya fitur ini.

## 2. Pesanan dan jadwal tutup ada di satu tabel

**Pilihan:** Tabel `reservations` menyimpan keduanya, dibedakan oleh kolom `kind`.

**Alasan:** Satu aturan di database bisa menjaga semuanya. Pemilik tidak bisa menutup jam yang sudah dipesan, dan penyewa tidak bisa memesan jam yang ditutup.

**Kekurangan:** Beberapa kolom, seperti harga dan penyewa, kosong untuk jadwal tutup.

## 3. Baris dikunci dengan urutan yang sama

**Pilihan:** Setiap proses mengunci lapangan dulu, lalu pesanan, lalu pembayaran.

**Alasan:** Kalau 50 orang memesan jam yang sama, mereka mengantre. Tanpa urutan yang sama, dua proses bisa saling menunggu dan database harus menghentikan salah satunya.

**Kekurangan:** Pemesanan untuk satu lapangan diproses satu per satu. Lapangan lain tidak terpengaruh.

## 4. Batas 10 menit tidak bergantung pada tugas latar belakang

**Pilihan:** BullMQ mengubah status pesanan saat waktunya habis. Selain itu, setiap kali jadwal dibaca atau dipesan, pesanan yang lewat waktu langsung dianggap kosong.

**Alasan:** Kalau Redis mati, jam tetap terbuka lagi tepat waktu dan orang tetap bisa memesan.

**Kekurangan:** Aturan "sudah lewat waktu" ditulis di dua tempat: di tugas latar belakang dan di pembacaan jadwal.

## 5. Webhook dianggap bisa datang dua kali, terlambat, atau tidak berurutan

**Pilihan:** Setiap kejadian pembayaran disimpan dengan nomor uniknya. Nomor yang sama tidak diproses lagi. Tanda tangan dan jumlah uang selalu dicek.

**Alasan:** Layanan pembayaran sungguhan memang mengirim ulang webhook. Kalau uang datang setelah waktunya habis, pesanan dihidupkan lagi bila jamnya masih kosong. Kalau sudah diambil orang, uangnya masuk daftar pengembalian.

**Kekurangan:** Ada lebih banyak keadaan yang harus dites.

## 6. Dua cara bayar, satu jalur

**Pilihan:** Tanpa pengaturan apa pun, penyewa mentransfer ke rekening pemilik tempat dan pemilik mengonfirmasinya. Dengan kunci Midtrans, penyewa membayar di halaman Midtrans. Keduanya berakhir di fungsi `applyEvent` yang sama.

**Alasan:** Transfer adalah cara yang memang dipakai banyak lapangan, dan tidak butuh akun pihak ketiga. Karena jalurnya sama, aturan untuk uang yang terlambat atau dobel cukup ditulis dan dites sekali.

**Kekurangan:** Transfer perlu dicek manusia, jadi jam bisa tertahan sampai 12 jam. Batas tiga pesanan belum lunas per orang mengurangi penyalahgunaannya. Pengembalian uang tetap dikirim sendiri oleh pemilik.

## 7. Login memakai sesi di database, bukan JWT

**Pilihan:** Browser menyimpan token acak di cookie `httpOnly`. Database hanya menyimpan hash-nya.

**Alasan:** Keluar dari akun langsung berlaku, dan JavaScript di halaman tidak bisa membaca token. Kalau isi database bocor, token aslinya tetap tidak diketahui.

**Kekurangan:** Setiap permintaan perlu satu pembacaan kecil ke database.

## 8. Jam selalu memakai zona waktu tempatnya

**Pilihan:** Waktu disimpan sebagai waktu absolut. Zona waktunya milik tempat, dan server yang menghitung.

**Alasan:** Orang di Jakarta yang memesan lapangan di Jayapura harus melihat jam Jayapura (WIT).

**Kekurangan:** Harga dan jam buka hanya bisa diatur per jam penuh.
