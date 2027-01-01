# Duwit

[Buka Duwit di iPhone](https://adityamka.github.io/duwit/)

Duwit mencatat pemasukan dan pengeluaran rupiah di satu perangkat. Aplikasi menyediakan foto struk, kategori, anggaran, pengingat, laporan bulanan, nama anggota keluarga, serta ekspor CSV. Versi baru berjalan tanpa WhatsApp, Meta, Render, atau API Gemini.

## Pasang di iPhone tanpa Mac

1. Gunakan Safari biasa, di luar mode privat. Buka [Duwit](https://adityamka.github.io/duwit/) dan tunggu sampai halaman selesai dimuat.
2. Ketuk **Bagikan** (kotak dengan panah ke atas) → **Tambahkan ke Layar Utama**. Jika pilihan belum muncul, gulir daftar tindakan dan periksa **Edit Tindakan**.
3. Aktifkan **Buka sebagai App** jika tersedia. Ketuk **Tambah**.
4. Tutup tab Safari dan buka **ikon Duwit di Layar Utama**. Mulai memasukkan data dari ikon ini karena penyimpanan aplikasi bisa terpisah dari tab Safari atau ikon lain. Gunakan satu instalasi untuk satu buku.
5. Coba **Catat** → **Pengeluaran** → nominal `15000` → keterangan `Kopi` → **Simpan**. Tutup dan buka lagi untuk memastikan data muncul. Ketuk transaksi untuk mengubah atau menghapusnya. Catat saldo awal lewat **Pemasukan** → **Saldo awal**.

Halaman aplikasi bersifat publik. Catatan disimpan di perangkat, tidak dikirim ke GitHub. Setelah berkas aplikasi tersimpan, pencatatan dapat berjalan tanpa internet. Hindari menghapus data situs atau aplikasi. Unduh CSV di **Dompet** secara berkala. Penghapusan aplikasi atau pembersihan penyimpanan bisa menghapus buku lokal. Belum tersedia pemulihan otomatis dari Sheets.

## Panduan Google Sheets dari Windows

Langkah ini opsional untuk pencatatan lokal dan diperlukan untuk menyalin transaksi secara otomatis. Gunakan satu spreadsheet pribadi khusus Duwit dengan akses umum **Dibatasi**. Pemilik dan editor spreadsheet dapat mengubah skripnya, jadi jangan tambahkan editor yang tidak Anda percayai.

### A. Pasang penghubung

1. Buka spreadsheet pribadi di komputer. Pastikan tab bernama **Transaksi** kosong. Jika ada catatan lama, simpan salinan dan ubah nama tab lama terlebih dahulu. Skrip menolak pengaitan pertama pada tab berisi data.
2. Buka menu **Ekstensi → Apps Script**. Gunakan proyek kosong yang terikat pada spreadsheet ini. Jika sudah ada kode yang Anda gunakan, jangan menimpanya. Tambahkan file skrip baru dan pastikan tidak ada fungsi lain bernama `doPost`.
3. Di tab browser lain, buka [Duwit.gs](https://github.com/adityamka/duwit/blob/main/sheets/Duwit.gs). Klik tombol **Copy raw file** (ikon dua kotak) di kanan atas area kode.
4. Di Apps Script, ganti contoh bawaan `myFunction` yang masih kosong dengan kode tadi. Tekan **Ctrl + S** dan beri nama proyek **Duwit**.
5. Pilih fungsi **siapkanDuwit** pada daftar di sebelah tombol **Jalankan**. Klik **Jalankan**. Periksa akun serta izin yang diminta dan berikan izin hanya setelah Anda memeriksa skrip milik Anda sendiri.
6. Kembali ke tab spreadsheet. Salin kode pribadi 64 karakter dari kotak dialog dan simpan di pengelola kata sandi. Klik **OK**. Menjalankan ulang fungsi tersebut menampilkan kode yang sama. Jangan kirim kode melalui chat, tangkapan layar, atau GitHub.

### B. Terbitkan penghubung di akun Google Anda

1. Di Apps Script, pilih **Deploy → New deployment** (Terapkan → Deployment baru). Klik ikon roda gigi dan pilih **Web app**.
2. Isi deskripsi **Duwit**, lalu pilih **Execute as → Me** dan **Who has access → Anyone**. Opsi ini memungkinkan aplikasi mengirim permintaan tanpa login Google. Spreadsheet tetap privat. Kode pribadi diperlukan untuk menulis. Skrip hanya mengembalikan status dan tidak menyediakan pembacaan transaksi. Siapa pun yang mengetahui alamat dapat mengirim permintaan dan memakai kuota. Jika organisasi Anda melarang opsi ini, tetap gunakan pencatatan lokal dan CSV.
3. Klik **Deploy**. Salin **Web app URL** yang berakhir dengan `/exec`. Jangan gunakan ID deployment saja. Jangan menguji URL dengan membukanya langsung, karena aplikasi memakai metode POST.
4. Di iPhone, buka Duwit dari ikon di Layar Utama. Pilih **Dompet → Hubungkan spreadsheet**. Masukkan URL Apps Script dan kode pribadi lalu ketuk **Hubungkan**. Periksa status **Tersinkron** dan judul kolom di tab Transaksi.
5. Catat transaksi uji, periksa nilainya di Sheets, lalu ubah dan hapus lewat aplikasi. Jika internet terputus, buka Duwit lagi ketika tersambung dan ketuk **Sinkronkan sekarang** bila perlu.

### Cara kerja dan batasan

- Sinkronisasi satu arah menyalin seluruh daftar transaksi dari perangkat ke tab **Transaksi**. Koreksi dan penghapusan ikut disalin. Perubahan manual pada tab tersebut bisa tertimpa. Buat grafik, rumus, atau rekap sendiri di tab lain. Anggaran dan pengingat tersimpan di perangkat.
- Satu buku dan satu perangkat utama per deployment. Anggota keluarga adalah nama pada transaksi di perangkat yang sama. Gunakan spreadsheet dan deployment terpisah untuk pengujian perangkat kedua. Aplikasi tidak menggabungkan perubahan dari beberapa perangkat. Batas skrip 20.000 transaksi, tergantung kuota Apps Script dan ruang penyimpanan.
- Pengiriman otomatis berjalan saat aplikasi aktif. Safari dapat menghentikan aktivitas di latar belakang. Jika kode pribadi bocor, nonaktifkan deployment pada **Manage deployments** dan ganti properti skrip `key` sebelum mengaitkan kembali.
- Kode dan transaksi web disimpan di penyimpanan lokal browser. Gunakan perangkat terkunci dan tepercaya. Hindari menerbitkan kode pihak lain yang tidak dipercaya pada origin GitHub Pages yang sama. Jangan pernah memasukkan JSON service account, token Meta, atau API key ke repo maupun aplikasi. Jika service account lama hanya digunakan untuk Duwit, cabut akses editnya dari Google Sheets dan nonaktifkan kunci yang tidak diperlukan di Google Cloud setelah memastikan tidak digunakan layanan lain.
- Foto diproses di perangkat dengan Tesseract.js di web dan Vision di iOS native. Periksa total dan kategori sebelum menyimpan. Versi web membuat file kalender .ics yang perlu Anda tambahkan ke kalender untuk pengingat. Versi native menjadwalkan notifikasi lokal setelah mendapat izin.

## Pengembangan

- `docs/` berisi aplikasi web untuk GitHub Pages. Jalankan `python -m http.server 3000 --directory docs --bind 127.0.0.1` lalu buka port 3000 di localhost. Naikkan versi cache di `docs/sw.js` setiap kali aset web berubah. Lisensi OCR ada di [docs/ocr/NOTICE.txt](docs/ocr/NOTICE.txt).
- `ios/Duwit.xcodeproj` berisi aplikasi SwiftUI untuk iOS 17+. Buka dengan Xcode di Mac, pilih target Duwit dan jalankan di Simulator. Untuk iPhone fisik, atur Signing & Capabilities, Team dan bundle ID unik. Build simulator tidak dapat dipasang langsung di iPhone. Distribusi TestFlight atau App Store memerlukan proses Apple tersendiri.
- `node --test sheets/check.mjs` memeriksa format nominal, pembacaan teks struk dan perilaku Apps Script dengan layanan tiruan. GitHub Actions memeriksa aset web dan menjalankan kompilasi iOS di macOS. Uji koneksi ke spreadsheet nyata dilakukan setelah pemilik memasang penghubung.
- `legacy/whatsapp/` menyimpan implementasi lama yang tidak digunakan aplikasi baru.
