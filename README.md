# Duwit

[**Buka Duwit di Safari**](https://adityamka.github.io/duwit/) · [Aktivasi layanan akun oleh pemilik](server/README.md)

Duwit membantu Anda mencatat uang, anggaran, dan barang di iPhone. Pilih **Duwit Pribadi** untuk catatan sendiri atau **Duwit Bersama** untuk buku yang dikelola dua akun. Aplikasi web ini bisa dipasang tanpa Mac, App Store, WhatsApp, atau Google Sheets.

## Mulai dari sini

1. **Sudah pernah mencatat?** Buka Duwit dari ikon atau browser yang sama saat tersambung internet. Jika masih melihat tampilan lama, tutup aplikasi, tunggu sebentar, lalu buka kembali. Jangan hapus aplikasi atau data Safari. Penyimpanan di ikon Layar Utama dan tab Safari bisa berbeda.
2. **Baru pertama kali memasang?** Di Safari biasa, buka [Duwit](https://adityamka.github.io/duwit/), ketuk **Bagikan → Tambahkan ke Layar Utama → Tambah**. Aktifkan **Buka sebagai App** jika tersedia. Buka dari ikon Duwit. Di Windows, cukup gunakan tautan yang sama di Chrome atau Edge.
3. **Akun lama dengan nama pengguna** dapat dipindahkan lewat **Pindahkan akun lama** atau **Masuk dengan akun lama**. Pakai nama dan kata sandi lama, lalu masukkan email. Untuk catatan versi awal tanpa akun, pilih **Buat akun** dan centang persetujuan pemindahan jika catatan itu milik Anda. Hanya buku pribadi di perangkat tersebut yang dipindahkan. Salinan di spreadsheet lama dan buku bersama versi lama tidak otomatis diimpor atau dihapus. Simpan arsip lama jika diperlukan.
4. **Akun baru** memakai nama panggilan, email, dan kata sandi unik minimal 10 karakter. Simpan kata sandi dengan aman. Kode email saja tidak dapat membuka data terenkripsi jika kata sandi hilang.
5. **Periksa Akun → Penyimpanan pribadi**. Jika tertulis hanya di perangkat ini, perubahan belum tersedia di perangkat lain. Pemilik aplikasi perlu mengikuti [panduan aktivasi satu kali di Windows](server/README.md). Setelah layanan tersedia, pilih **Verifikasi email**, lalu masukkan kode dari kotak masuk. Kode berlaku 10 menit. Tunggu status **Tersinkron dengan akun email Anda**.
6. Untuk membuka buku yang sama di perangkat lain, pilih **Sudah punya akun? Masuk** dengan email dan kata sandi yang sama. Masukkan kode email jika diminta. Jangan membuat akun kedua dengan email tersebut.
7. Duwit mengingat sesi pada perangkat dan browser yang sama jika penyimpanan tersedia. Orang yang memegang perangkat terbuka dapat membaca catatan Anda. Gunakan kunci layar dan ketuk **Akun → Keluar** sebelum meminjamkan perangkat.

## Masuk atau daftar dengan Google

Pilih **Masuk dengan Google** atau **Daftar dengan Google**. Pilih alamat Gmail atau Google Workspace yang sama dengan akun Duwit Anda untuk membuka buku lama. Google memverifikasi alamat email. Masukkan kata sandi **Duwit** untuk membuka buku terenkripsi, atau buat kata sandi Duwit untuk akun baru. Sesi disimpan seperti pada proses masuk melalui email.

Jika Google kembali ke Safari di jendela terpisah, ketuk **Buat kode penghubung**, lalu kembali ke ikon Duwit dan masukkan kode dalam dua menit. Jangan bagikan kode kepada siapa pun. Jika pemilik aplikasi belum melakukan [aktivasi Google](server/GOOGLE.md), gunakan formulir email seperti biasa.

## Mengubah wallpaper kartu saldo

1. Buka **Duwit Pribadi** atau **Duwit Bersama** di Beranda. Ketuk ikon gambar di samping ikon mata pada kartu total kekayaan.
2. Pilih **Bukit**, **Senja**, **Malam**, atau **Pilih foto dari galeri**. Periksa pratinjau lalu ketuk **Simpan wallpaper**. Untuk menghapus gambar, pilih **Bawaan** lalu simpan.
3. Wallpaper disimpan dalam buku terenkripsi dan disinkronkan bersama catatan. Kedua pengelola dapat melihat dan mengganti wallpaper buku bersama. Foto dipotong di tengah dan diperkecil di perangkat. Foto asli dan informasi kamera tidak ikut disimpan. Wallpaper tidak disertakan dalam ekspor Excel.

## Pencatatan

- Di **Beranda**, pilih **Saldo awal** untuk mencatat uang yang sudah ada. Isi sekali di setiap buku. Untuk memperbaikinya, buka **Riwayat**, cari “Saldo awal”, ketuk transaksi itu, lalu simpan nominal baru. Jika versi lama mempunyai beberapa saldo awal, semuanya tetap ada dan bisa diedit.
- **Catat Pengeluaran** untuk uang keluar dan **Catat Pemasukan** untuk uang masuk. Pilih platform, nominal, kategori, dan tanggal. Untuk **Foto Struk**, ambil atau pilih foto lalu periksa hasil pembacaan sebelum menyimpan. Gambar diproses di perangkat.
- **Dana** memisahkan Duwit Panas untuk keperluan harian dan Duwit Dingin untuk simpanan. Ketuk **Dana siap pakai** untuk mengganti namanya, misalnya Tunai atau BCA. Gunakan **Tambah platform** dan **Pindah dana** untuk membagi uang ke beberapa tempat. Hindari menulis PIN atau nomor rekening.
- **Dana → Tambah aset** meminta nama barang, jumlah unit, dan perkiraan harga jual per unit. Perkiraan nilai seluruh unit ikut dihitung dalam total kekayaan. Jika membeli barang baru, catat pula pengeluarannya.
- **Anggaran bulan ini** untuk batas pengeluaran dan **Laporan** untuk arus kas. Saldo awal, pindahan antarplatform, dan nilai barang tidak masuk pemasukan atau pengeluaran bulanan. Untuk pengingat, buka **Akun → Buat pengingat kalender**, unduh file .ics dan tambahkan ke Kalender.

## Duwit Bersama

Kedua pengguna memerlukan email berbeda yang sudah diverifikasi dan akun pribadi yang sudah tersinkron. Satu akun dapat bergabung ke satu buku bersama. Gunakan internet untuk membaca dan mengubah buku bersama.

1. Pengguna pertama memilih **Duwit Bersama → Buat undangan**. Ketik email pengguna kedua, lalu pilih **Buat kode → Salin kode**. Bagikan kode melalui pesan pribadi. Duwit tidak mengirim undangan otomatis.
2. Pengguna kedua membuka akunnya sendiri, memilih **Duwit Bersama → Saya punya undangan**, lalu menempelkan kode dan mengetuk **Gabung**. Kode terikat ke email penerima, berlaku 15 menit dan bisa dipakai sekali. Pembuatan kode baru membatalkan kode sebelumnya.
3. Kedua pengelola bisa menambah, mengubah, menghapus, dan mengekspor seluruh isi buku bersama. Ketuk **Segarkan** untuk segera melihat perubahan. Buku pribadi masing-masing tetap terpisah.
4. Untuk mengakhiri keanggotaan, pilih **Duwit Bersama → Akun → Keluar dari buku bersama**. Pengelola yang tinggal tetap memiliki buku. Undangan baru diperlukan untuk bergabung kembali.

## Ekspor dan privasi

Pilih **Duwit Pribadi** atau **Duwit Bersama**, lalu **Akun → Ekspor Excel (.xlsx)**. Simpan file ke File di iPhone atau folder pribadi di Windows. File berisi Ringkasan, Transaksi, Dana, Aset, dan Anggaran dari buku yang dipilih. Excel ini tidak dienkripsi dan belum bisa diimpor kembali ke Duwit.

Buku pribadi dapat digunakan tanpa internet setelah aplikasi selesai dimuat. Saat sinkronisasi aktif, salinan dikirim ketika koneksi tersedia dan aplikasi terbuka. Jika dua perangkat menyimpan versi berbeda, pilih **Akun → Tinjau dua versi** dan ekspor keduanya sebelum memilih satu. Penggabungan tidak berlangsung otomatis.

Catatan dienkripsi di perangkat dengan Web Crypto. Email menjadi pengenal akun dan tujuan kode masuk. Salinan daring berupa file terenkripsi di Google Drive pemilik layanan Duwit. Pemilik layanan mengendalikan ketersediaan data. Kunci untuk mengingat sesi disimpan di browser, sehingga keamanan perangkat dan situs pada domain yang sama penting. Menghapus data situs, kehilangan perangkat, atau kehabisan ruang bisa menyebabkan kehilangan perubahan yang belum tersinkron. Ekspor secara berkala.

## Pengembangan

Versi aktif ada di `docs/`. Dari direktori proyek jalankan `python3 -m http.server 3098 --bind 127.0.0.1 --directory docs` untuk pengujian lokal. Gunakan Node 24 dan `node --test tests/*.test.mjs` untuk memeriksa akun, pembukuan, undangan, serta ekspor menggunakan layanan Google simulasi. Ubah versi cache di `docs/sw.js` setiap menerbitkan perubahan aplikasi. GitHub Actions memeriksa hasil publikasi GitHub Pages.

Layanan [Google Apps Script](server/README.md) berjalan terpisah dari GitHub Pages. Jangan simpan kata sandi, token, file kredensial, atau data pengguna di repositori. Pengenalan teks menggunakan [Tesseract.js](docs/ocr/NOTICE.txt) dan pembuatan Excel menggunakan [fflate 0.8.2](docs/vendor/fflate.LICENSE). Folder `ios/`, `legacy/whatsapp/`, dan `legacy/sheets/` menyimpan pekerjaan terdahulu yang tidak diperlukan oleh aplikasi web.
