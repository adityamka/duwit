# Mengaktifkan tombol Masuk dengan Google

Lakukan sekali di komputer, memakai akun pemilik Duwit. Jika Anda sudah memasang layanan email, gunakan proyek Apps Script yang sama. Jangan membuat ulang folder data, menghapus properti lama, atau mengirim rahasia ke siapa pun.

## 1. Buat klien Google untuk Duwit

1. Buka [Google Auth Platform](https://console.cloud.google.com/auth/overview?project=duwit-2027). Pastikan proyek **Duwit** terpilih. Jika diminta, klik **Get started**.
2. Isi **App name** dengan **Duwit**. Gunakan email Anda untuk **User support email** dan **Contact information**. Pilih **External** untuk akun Gmail keluarga, lalu selesaikan formulir. Jika sudah dikonfigurasi, lanjutkan.
3. Di [Audience](https://console.cloud.google.com/auth/audience?project=duwit-2027), jika aplikasi masih **Testing** dan tersedia **Test users**, pilih **Add users** dan masukkan email Anda serta pasangan. Hanya akses identitas dasar dan email yang diperlukan.
4. Buka [Clients](https://console.cloud.google.com/auth/clients?project=duwit-2027) → **Create client**. Pilih **Web application**, beri nama **Duwit Web**.
5. Di **Authorized redirect URIs**, klik **Add URI** dan tempel alamat berikut persis, termasuk garis miring terakhir.

   ```text
   https://adityamka.github.io/duwit/
   ```

   Alamat tersebut adalah tujuan ketika Google selesai memverifikasi pengguna. Bagian **Authorized JavaScript origins** boleh kosong karena aplikasi menggunakan pengalihan halaman.
6. Klik **Create**. Simpan **Client ID** dan **Client secret** di tempat pribadi. Google mungkin hanya menampilkan secret sekali. Jangan tempel ke chat, kode aplikasi atau GitHub. File JSON service account lama tidak digunakan.

## 2. Perbarui layanan yang sudah terpasang

1. Buka [Apps Script](https://script.google.com/home) → proyek **Duwit Akun** yang sudah dipakai untuk verifikasi email. Cek **Deploy → Manage deployments** jika ada beberapa proyek. Pastikan URL layanan sama dengan [alamat di Duwit](../docs/config.js).
2. Buka **Project Settings** (roda gigi) → **Script properties**. Tambahkan dua baris ini. Pertahankan semua baris lain, terutama `folder`, akun, dan undangan.

   | Property | Value |
   |---|---|
   | `GOOGLE_CLIENT_ID` | Client ID dari Google Cloud, berakhiran `.apps.googleusercontent.com` |
   | `GOOGLE_CLIENT_SECRET` | Client secret dari Google Cloud |

   Klik **Save script properties**. Hanya pemilik tepercaya yang boleh memiliki akses edit proyek ini. Jika memakai `ALLOWED_EMAILS`, pastikan kedua email keluarga ada dalam daftar.
3. Buka [kode server terbaru](https://raw.githubusercontent.com/adityamka/duwit/main/server/Duwit.gs), tekan **Ctrl+A**, lalu **Ctrl+C**. Kembali ke editor Apps Script. Cadangkan kode lama, lalu ganti isi **Code.gs** dengan kode baru. Tekan **Ctrl+S**.
4. Pilih fungsi **setupDuwit**, klik **Run**. Tinjau izin baru untuk menghubungi layanan Google melalui internet. Fungsi ini menggunakan kembali folder yang ada. Tunggu **Execution completed**.
5. Pilih **Deploy → Manage deployments**. Klik ikon pensil pada aplikasi web aktif, pilih **New version** lalu **Deploy**. Pertahankan **Execute as Me** dan **Who has access Anyone**. URL `/exec` tetap sama.

## 3. Uji di iPhone

Buka ulang Duwit dengan koneksi internet. Uji di browser lain jika Anda masih masuk di perangkat utama. Pilih **Masuk dengan Google** atau **Daftar dengan Google** lalu pilih email yang sama dengan akun lama. Google menggantikan kode verifikasi email. Kata sandi Duwit tetap diperlukan untuk membuka kunci catatan pada perangkat baru. Jangan masukkan kata sandi Google di formulir Duwit.

Bila Google kembali ke Safari di jendela berbeda, ikuti petunjuk di layar untuk menyelesaikan proses di aplikasi yang memulainya. Jangan bagikan kode penghubung. Periksa **Akun → Penyimpanan pribadi** sesudah masuk.

- **redirect_uri_mismatch** — cek alamat pada langkah 1.5 dan pastikan Client ID sesuai. Perubahan Google Cloud bisa memerlukan waktu.
- **Akses ditolak** — periksa pengguna uji, daftar email yang diizinkan, dan kebijakan akun Google Workspace.
- **Google belum aktif** — pastikan nama kedua properti tepat, izin terbaru sudah diberikan, dan deployment menggunakan versi baru.
- Pengguna dengan alamat email eksternal di luar Gmail atau Google Workspace dapat menggunakan kode email Duwit.
