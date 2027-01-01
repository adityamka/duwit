# Duwit

**[Buka Duwit di iPhone](https://adityamka.github.io/duwit/)**

Catat uang sehari-hari, simpanan, dan barang di buku pribadi. Gunakan **Duwit Bersama** untuk satu buku tambahan yang dikelola dua akun di perangkat berbeda. Tidak perlu WhatsApp, Meta, atau Render.

## Mulai di iPhone

1. Jika sudah memasang Duwit, sambungkan ke internet, tutup aplikasi sepenuhnya lalu buka lagi lewat **ikon yang sama**. Ulangi setelah beberapa detik jika masih tampil versi hijau. Jangan hapus aplikasi atau data Safari. Jika masih di versi lama dan sudah punya catatan, unduh CSV lewat **Dompet** sebagai cadangan.
2. Untuk instalasi baru, buka [Duwit](https://adityamka.github.io/duwit/) di Safari biasa. Pilih **Bagikan → Tambahkan ke Layar Utama → Tambah**. Aktifkan **Buka sebagai App** jika tersedia. Gunakan ikon di Layar Utama untuk membuat akun dan mencatat. Tab Safari dan instalasi lain dapat memiliki penyimpanan berbeda.
3. Pilih nama pengguna dan kata sandi panjang yang unik, minimal 10 karakter. Simpan di pengelola kata sandi. **Tidak ada reset lewat email**. Login ini hanya membuka akun lokal di perangkat tersebut.
4. Bila ada catatan versi lama, pemiliknya harus membuat akun dahulu dan mengonfirmasi pemindahan. Catatan lama belum memiliki identitas untuk membuktikan kepemilikan. Lakukan sendiri sebelum meminjamkan perangkat. Setelah berhasil, semua catatan lama, termasuk catatan berlabel anggota, masuk ke satu buku pribadi pada platform **Dana lama**. Aplikasi tidak menyalinnya ke Duwit Bersama.
5. Buka **Dana**. Duwit Panas adalah uang sehari-hari, misalnya Tunai, BCA, atau GoPay. Duwit Dingin adalah dana yang disimpan, misalnya deposito. Ketuk **Tambah platform** di jenis dana yang sesuai dan isi saldo awal. Gunakan nama singkat tanpa PIN atau nomor rekening. Ketuk nama platform untuk mengubahnya.
6. Tekan **Catat** untuk pemasukan dan pengeluaran. Pilih platformnya. Gunakan **Dana → Pindah dana** jika hanya memindahkan uang antarplatform. Saldo awal dan pindahan tidak dihitung sebagai arus kas bulanan. Ketuk transaksi untuk mengubah atau menghapusnya.
7. Masukkan barang lewat **Dana → Tambah aset**. Nilai aset adalah jumlah unit dikali perkiraan harga jual per unit. Total kekayaan adalah Duwit Panas + Duwit Dingin + nilai aset. Mencatat kepemilikan barang tidak mengurangi saldo. Jika baru dibeli, catat pengeluarannya juga.
8. Pilih **Akun → Keluar** sebelum memberikan perangkat kepada orang lain. Aplikasi mengunci setelah 5 menit tanpa aktivitas atau saat halaman dimuat ulang. Ikon mata di beranda menyamarkan angka pada halaman itu saja.

Buku pribadi bisa dipakai tanpa internet setelah aplikasi dan berkasnya tersimpan. Jangan gunakan mode privat. Data setiap akun di perangkat dienkripsi dengan Web Crypto (AES-GCM dan PBKDF2). Nama akun tetap menjadi pengenal lokal. Jaga perangkat tetap terkunci dan jangan gunakan kode lain yang tidak dipercaya pada origin GitHub Pages yang sama. Kehilangan perangkat atau menghapus data situs dapat menghilangkan catatan. Unduh CSV transaksi dan aset dari **Akun** secara berkala. CSV tidak terenkripsi. Simpan di tempat pribadi.

## Google Sheets

Pemilik Duwit Bersama memerlukan satu spreadsheet **pribadi** dan Google Apps Script. Akun kedua cukup menerima undangan. Pencatatan pribadi tetap bisa dilakukan tanpa integrasi ini.

### Jika sudah pernah memasang skrip

Salin [Duwit.gs terbaru](https://github.com/adityamka/duwit/blob/main/sheets/Duwit.gs) dengan ikon **Copy raw file**. Buka spreadsheet di komputer → **Ekstensi → Apps Script**. Cadangkan kode lama. Ganti hanya isi skrip Duwit sebelumnya, lalu simpan. Jalankan **siapkanDuwit** lagi untuk meninjau izin baru termasuk akses layanan eksternal. Kode pribadi lama dipertahankan. Buka **Deploy → Manage deployments → Edit** (ikon pensil), pilih **New version → Deploy**. URL /exec yang sama bisa digunakan kembali. Jika belum pernah menerapkan skrip, lanjutkan dari langkah yang sesuai di bawah.

### Pemasangan pertama di Windows

1. Buka Google Sheets. Gunakan spreadsheet pribadi khusus dengan **Akses umum → Dibatasi**. Jangan memberikan akses file ke pasangan. Jika sudah ada editor atau service account yang tidak diperlukan, cabut aksesnya. Editor dapat membaca isi pribadi dan mengubah skrip. Tab **Transaksi** dan **Aset Duwit** harus kosong pada sambungan pertama. Ubah nama tab lama terlebih dahulu jika perlu menyimpan data lama.
2. Pilih **Ekstensi → Apps Script**. Ganti contoh kosong myFunction dengan isi [Duwit.gs](https://github.com/adityamka/duwit/blob/main/sheets/Duwit.gs) memakai **Copy raw file**. Jangan menimpa skrip lain. Bila ada proyek lain, lebih mudah memakai spreadsheet kosong khusus Duwit. Tekan **Ctrl + S**.
3. Pilih fungsi **siapkanDuwit**, lalu **Jalankan**. Periksa izin yang diminta. Skrip menggunakan spreadsheet dan dapat menghubungi SerpApi saat Anda meminta pencarian harga. Berikan izin hanya jika memahami dan mempercayai kode pada proyek sendiri.
4. Kembali ke tab spreadsheet. Salin kode pribadi 64 karakter dari kotak dialog, lalu klik **OK**. Simpan kode di pengelola kata sandi. Menjalankan ulang siapkanDuwit akan menampilkan kode yang sama.
5. Di Apps Script, pilih **Deploy → New deployment → roda gigi → Web app**. Pilih **Execute as → Me**, lalu **Who has access → Anyone**. Ini membuka endpoint skrip agar aplikasi dapat menghubungi Google tanpa login Google kedua. File spreadsheet tetap privat. Skrip memeriksa kode pribadi atau kredensial anggota untuk mengizinkan permintaan. Siapa pun yang mengetahui URL dapat mengirim permintaan dan memakai sebagian kuota. Ikuti kebijakan akun Google Anda. Jika akses itu tidak tersedia, gunakan buku lokal.
6. Klik **Deploy**. Salin **Web app URL** yang berakhir dengan /exec. URL ini menerima POST. Tidak perlu membukanya langsung.
7. Di iPhone, pilih **Pribadi → Akun → Hubungkan spreadsheet**. Isi URL /exec milik Anda dan kode pribadi. Ketuk **Hubungkan**. Periksa status **Tersinkron**, lalu cek kolom pada tab Transaksi dan Aset Duwit.
8. Uji dengan catatan kecil. Periksa perubahan di spreadsheet saat menambah, mengubah, lalu menghapus lewat Duwit. Jika offline, buka Duwit lagi setelah tersambung dan periksa status di **Akun**.

Salinan pribadi bersifat satu arah dari perangkat ke tab **Transaksi** dan **Aset Duwit**. Perubahan manual pada tab tersebut bisa tertimpa. Formula dan analisis pribadi sebaiknya di tab lain. Isi spreadsheet dapat dibaca semua orang yang punya izin langsung ke file. Gunakan spreadsheet terpisah untuk setiap akun pribadi. Belum ada pemulihan buku pribadi otomatis dari Sheets. Jangan memasukkan kunci service account JSON, token Meta, atau kredensial ke GitHub.

## Duwit Bersama

1. Pemilik membuka **Duwit Bersama → Buat buku bersama** setelah menghubungkan Sheets. Buku baru dimulai kosong pada tab terpisah. Tidak ada saldo masuk dari buku pribadi.
2. Tekan **Undang → Salin kode**. Kirim secara privat hanya ke satu orang yang dipercaya. Kode diawali DW2, berlaku sekali selama 15 menit. Kode baru membatalkan kode sebelumnya. Jangan kirim kode pribadi 64 karakter atau kata sandi.
3. Di perangkat kedua, buat akun lokal sendiri. Pilih **Duwit Bersama → Saya punya undangan**, tempel seluruh kode, lalu ketuk **Gabung**. Akun kedua tidak perlu membuka spreadsheet pemilik.
4. Keduanya bisa membaca, mengubah, atau menghapus data di buku bersama. Pilih tab **Pribadi** untuk mengelola dana sendiri. Periksa nama buku di formulir sebelum menyimpan. Buku bersama memerlukan internet. Saat terbuka, aplikasi memeriksa pembaruan sekitar setiap 30 detik di luar formulir. Gunakan **Segarkan** untuk memeriksa langsung. Jika ada perubahan bersamaan, tutup formulir dan segarkan sebelum mengulang perubahan.
5. Dari **Duwit Bersama → Akun**, pemilik dapat mencabut akses pasangan. Tindakan itu menghentikan permintaan berikutnya. Salinan yang sudah diunduh atau dilihat tidak bisa ditarik kembali. Anggota baru yang diundang kelak dapat membaca seluruh riwayat buku bersama.

Jangan ubah tab **Duwit Bersama** secara manual. Kolom terakhir menyimpan data terstruktur untuk aplikasi. Satu deployment mendukung satu buku bersama dan maksimal dua akun. Nama pencatat berfungsi sebagai keterangan. Kedua anggota punya hak mengedit isi buku bersama. Kredensial akses bersama tersimpan di dalam profil lokal terenkripsi. Pemilik spreadsheet tetap bisa mengakses data pada file melalui Google.

## Harga termurah dari marketplace

1. Untuk mengaktifkan pencarian, hubungkan spreadsheet pribadi akun yang akan mencari harga. Buka [SerpApi](https://serpapi.com/), tinjau paket dan batas pencarian, lalu salin API key akun Anda bila setuju. Kuota atau biaya dapat berlaku.
2. Di Apps Script spreadsheet sendiri, buka **Project Settings** (roda gigi) → **Script Properties**. Tambah properti bernama **SERPAPI_KEY**, isi dengan kunci SerpApi dan simpan. Jika sudah menjalankan versi skrip terbaru, perubahan properti tidak memerlukan deployment baru. Jangan masukkan kunci ke kode atau aplikasi. Kunci Gemini yang pernah disiapkan berbeda dan tidak diperlukan.
3. Di Duwit, pilih **Dana → Tambah aset**. Masukkan nama barang, model, kapasitas dan kondisi. Tekan **Cari harga termurah**. Hanya nama pencarian yang diteruskan ke SerpApi melalui Apps Script pribadi. Kunci layanan tetap di skrip. Hasil dapat disimpan sementara hingga satu jam untuk menghemat kuota.
4. Aplikasi memilih harga rupiah terendah dari hasil Google Shopping Indonesia yang cocok. Aplikasi menyaring sejumlah aksesori, cicilan, dan DP, tetapi hasil pencarian masih bisa keliru. Buka tautan penawaran, cek kondisi dan varian, kemudian pilih **Gunakan harga ini** bila sesuai. Harga iklan belum termasuk ongkir dan tidak menjamin harga jual kembali. Anda tetap bisa mengetik harga sendiri jika belum menyiapkan SerpApi atau hasilnya tidak cocok.

## Pengembangan

- Versi yang digunakan dari Safari berada di folder docs. Jalankan `python -m http.server 3000 --directory docs --bind 127.0.0.1`. Perbarui versi cache dalam docs/sw.js setiap mengganti berkas aplikasi. Foto struk diproses secara lokal menggunakan [Tesseract.js](docs/ocr/NOTICE.txt). Pengingat dibuat melalui unduhan .ics yang perlu ditambahkan ke kalender.
- Jalankan `node --test sheets/check.mjs` dengan Node 24 untuk menguji akun lokal, nominal, catatan, akses dua pengguna, harga dan sinkronisasi dengan layanan tiruan. GitHub Actions memeriksa berkas hasil deployment Pages. Pengujian Google dan SerpApi langsung memerlukan deployment dan izin pemilik.
- Folder ios berisi prototipe SwiftUI sebelumnya, tanpa fitur akun dan buku bersama versi web ini. Folder legacy/whatsapp adalah arsip aplikasi terdahulu. Gunakan aplikasi dari ikon Safari untuk versi terbaru.
