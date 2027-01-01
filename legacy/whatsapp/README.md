# Duwit

Bot WhatsApp untuk satu keluarga dengan satu buku keuangan di Google Sheets. Setiap anggota mengirim chat pribadi ke nomor bisnis yang sama. Bot memakai nomor pengirim untuk menentukan anggota. Tidak perlu membuat grup WhatsApp.

## Coba dengan data contoh

Gunakan Node.js 24 dan jalankan perintah ini di direktori repo.

```sh
npm ci
npm test
npm start
```

Buka port 3000 di browser. Coba ganti pengirim, pilih **Contoh struk**, periksa hasil, lalu kirim `simpan struk`. Simulator menggunakan logika transaksi yang sama dengan bot. Saldo, tabel dan CSV hanya berasal dari data dalam tab browser. Contoh struk memakai hasil simulasi. Tidak ada unggahan foto, akses buku asli atau pengiriman terjadwal lewat halaman ini. Memuat ulang halaman mengembalikan data contoh.

## Percakapan

| Kirim di WhatsApp | Hasil |
| --- | --- |
| `gaji 5,5jt`, `+ hadiah 200rb` | Pemasukan |
| `makan siang 25k`, `- 15.000 parkir` | Pengeluaran |
| `kemarin buku 85rb #Sekolah`, `2026-03-01 bensin 50rb` | Tanggal WIB atau kategori manual |
| `saldo` atau `riwayat` | Saldo bersama atau 10 transaksi aktif terakhir |
| `hari ini`, `bulan ini`, `bulan lalu`, `laporan 2026-03` | Arus kas dan kategori pengeluaran |
| `keluarga` | Ringkasan per anggota bulan berjalan |
| `anggaran 3jt`, `anggaran` | Atur atau cek batas pengeluaran keluarga bulan ini. Peringatan muncul pada balasan pengeluaran mulai 80% |
| `ingatkan 20:00 Catat belanja`, `hapus pengingat` | Satu pengingat harian per anggota, waktu WIB |
| `laporan otomatis on`, `laporan otomatis off` | Aktifkan atau hentikan laporan kemarin setiap pukul 07.00 WIB untuk pengirim |
| Foto JPEG/PNG hingga 5 MiB | Draf pengeluaran sebesar total struk. Periksa lalu balas `simpan struk` atau `abaikan struk` dalam 15 menit |
| `batal terakhir` | Batalkan seluruh transaksi dalam pesan aktif terakhir milik pengirim |
| `bantuan` | Panduan ringkas |

Satu nominal dan keterangan per baris, maksimal 10 baris. Jika satu baris gagal, seluruh pesan ditolak. Tanda + dan - di awal menentukan arah uang dengan tegas. Tanpa tanda, kata awal seperti gaji, bonus, terima, dan jual dikenali sebagai pemasukan. Selebihnya dianggap pengeluaran. Periksa balasan untuk memastikan hasil. Hindari angka tambahan pada keterangan. Saldo awal dapat dicatat dengan `+ saldo awal 1jt`.

## Aktifkan WhatsApp

GitHub menyimpan kode. Webhook dan penjadwal membutuhkan proses Node yang terus berjalan dengan HTTPS publik. GitHub Pages tidak menjalankan proses ini. Simpan rahasia di pengaturan hosting. Untuk pengembangan lokal, salin `.env.example` ke `.env` dan isi secara privat.

### 1. Google Sheets

1. Aktifkan [Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com) dan buat service account khusus. Buat spreadsheet privat, lalu beri akun tersebut akses Editor hanya ke file itu.
2. Buat tab kosong bernama persis **Transaksi**. Isi `SPREADSHEET_ID` dengan bagian setelah `/d/` sebelum `/edit` pada URL. Server membuat header saat pertama membaca tab kosong.
3. Gunakan [Application Default Credentials](https://cloud.google.com/docs/authentication/application-default-credentials) milik service account. Pada hosting dengan identitas terkelola, hilangkan variabel lokasi file. Pada hosting lain, pasang JSON akun sebagai file rahasia di luar repo dan set `GOOGLE_APPLICATION_CREDENTIALS` ke lokasi file. Jangan unggah JSON ke GitHub.
4. Jalankan `npm run check:sheet` dengan konfigurasi tersebut. Perintah membaca ulang tabel dan membuat header bila kosong. Untuk tabel berisi data, uji tulis dengan transaksi kecil dari WhatsApp lalu batalkan.

Kolom A–L menyimpan tanggal WIB, jenis, keterangan, kategori, masuk, keluar, ID pesan, ID yang dibatalkan, nama anggota, nilai tambahan, referensi dan waktu perintah. Draf, pengaturan, dan penanda kirim disimpan sebagai baris terpisah. Saldo hanya menghitung transaksi aktif. Jangan menjumlahkan kolom mentah tanpa memperhitungkan pembatalan. Jangan ubah urutan, header atau ID. Gunakan tab kedua untuk laporan. Contoh rumus untuk menampilkan transaksi aktif di tab lain (pemisah argumen lokal Indonesia):

```text
=FILTER(Transaksi!A2:L;REGEXMATCH(Transaksi!B2:B;"^(Masuk|Keluar)$");ARRAYFORMULA(COUNTIF(Transaksi!H2:H;Transaksi!G2:G))=0)
```

### 2. Meta dan anggota keluarga

- Di [Meta for Developers](https://developers.facebook.com/docs/whatsapp/cloud-api/), buat aplikasi WhatsApp Business, hubungkan nomor, dan isi `WHATSAPP_PHONE_ID` dengan Phone Number ID. Isi `WHATSAPP_TOKEN` dengan token akses untuk mengirim pesan dan mengambil media, serta `META_APP_SECRET` dengan App Secret untuk verifikasi tanda tangan. Sesuaikan `GRAPH_VERSION` dengan versi yang didukung aplikasi.
- Buat token acak panjang untuk `VERIFY_TOKEN`, misalnya dengan `openssl rand -hex 32`. Simpan nilai yang sama pada konfigurasi webhook Meta.
- Isi `OWNER_WA_ID` dengan ID WhatsApp pengguna dalam format internasional numerik tanpa +. Anggota opsional ditulis dalam `FAMILY_MEMBERS` seperti `628111111111:Dina,628222222222:Raka`. Gunakan nama unik yang stabil karena nama menjadi identitas di buku. Jangan pakai ulang nama untuk orang lain. Maksimal 12 orang termasuk Pemilik. Hapus nomor dari konfigurasi dan mulai ulang proses untuk mencabut akses.
- Semua anggota dapat membaca riwayat bersama, mengubah anggaran, serta melihat saldo keluarga. Setiap anggota hanya bisa mengonfirmasi struk dan membatalkan transaksi miliknya sendiri. Dapatkan persetujuan keluarga sebelum menambahkan anggota. Batasi akses langsung ke spreadsheet karena berisi pula pengaturan dan draf.

### 3. Foto struk dan pesan otomatis

Isi `GEMINI_API_KEY` dari [Google AI Studio](https://aistudio.google.com/) dan pilih `GEMINI_MODEL` yang mendukung gambar dan keluaran JSON pada akun Anda. Tanpa kunci, pencatatan teks tetap berjalan. Bot mengambil foto dari Meta dan mengirimkannya ke Gemini. Beri tahu anggota dan tutup data sensitif sebelum mengirim foto. Server tidak menyimpan berkas gambar. Nama toko, kategori, dan jumlah draf tetap tersimpan di Sheets meski diabaikan. Hasil AI dapat keliru. Hanya draf terbaru tiap anggota bisa dikonfirmasi. Tanggal memakai waktu pengiriman foto.

Ajukan dua template WhatsApp berbahasa Indonesia (kode `id`) di WhatsApp Manager. Gunakan parameter posisi di badan pesan, tanpa header atau tombol. Contoh teks untuk diajukan:

| Nama template | Isi |
| --- | --- |
| `duwit_laporan` | Laporan Duwit tanggal {{1}}. Pemasukan {{2}}, pengeluaran {{3}}, selisih {{4}}. Ketik laporan otomatis off untuk berhenti. |
| `duwit_pengingat` | Pengingat Duwit Anda untuk hari ini adalah {{1}}. Ketik hapus pengingat untuk berhenti. |

Tunggu persetujuan Meta sebelum mengaktifkan jadwal lewat chat. Template digunakan untuk semua pesan otomatis, termasuk di luar jendela percakapan 24 jam. Biaya Meta dan Gemini dapat berlaku. Status aktif pada chat menunjukkan preferensi tersimpan, bukan jaminan pesan sampai. Penjadwal memeriksa Sheets setiap menit, mengejar jadwal yang terlewat pada hari yang sama dan mencatat penerimaan permintaan oleh API. Jika API berhasil tetapi penulisan penanda gagal, pengiriman bisa terulang.

### 4. Hosting dan uji akhir

- Pilihan siap konfigurasi di repo ini adalah [Render Blueprint](https://render.com/docs/infrastructure-as-code) `render.yaml` untuk satu Web Service Node berbayar agar penjadwal tetap berjalan. Hubungkan repo dan branch `main`, tinjau biaya, lalu isi variabel rahasia saat membuat layanan. Tambahkan **Secret File** bernama `duwit-google.json` di bagian Environment dan variabel opsional keluarga serta Gemini, kemudian deploy ulang. Tidak ada layanan yang dibuat otomatis dengan push kode.
- Alternatifnya, gunakan hosting Node 24 yang selalu aktif, satu proses, build `npm ci --omit=dev`, start `npm start`, dan `MODE=whatsapp`. Teruskan HTTPS ke `PORT`. Izinkan koneksi keluar ke graph.facebook.com, lookaside.fbsbx.com, oauth2.googleapis.com, sheets.googleapis.com dan generativelanguage.googleapis.com sesuai fitur.
- Pastikan `GET /health` menampilkan mode whatsapp. Ini hanya pemeriksaan proses. Jalankan juga pemeriksaan Sheets. Di Meta, set callback ke `https://HOST-ANDA/webhook`, verifikasi token, lalu berlangganan field `messages` pada akun WhatsApp Business terkait.
- Kirim `kopi 18rb` dari nomor terdaftar, periksa satu baris baru dan balasan, lalu coba `batal terakhir`. Uji struk tanpa data pribadi. Atur pengingat beberapa menit ke depan untuk memastikan template berfungsi.

## Batas operasional

Versi ini untuk satu keluarga dengan volume kecil. Setiap operasi membaca tab penuh. Gunakan satu proses penulis tanpa replika paralel. ID pesan mencegah pencatatan ulang setelah baris tersimpan. Sheets tidak menyediakan transaksi atomik lintas proses. Webhook menunggu operasi layanan eksternal dan mengembalikan 503 saat terjadi kegagalan. Meta bisa mengirim ulang, sehingga balasan chat bisa terulang. Jangan gunakan buku ini sebagai satu-satunya arsip tanpa cadangan.

Pengujian `npm test` memakai server HTTP lokal serta respons tiruan Sheets, Meta, dan Gemini. Pengujian produksi memerlukan akun, izin API, template, dan domain Anda.
