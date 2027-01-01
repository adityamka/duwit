import { icon, expense, escape as esc } from "./icons.js";
import { money, day } from "./model.js";
import { balances, funds, monthly, hasOpening } from "./ledger.js";
export const month = () => day().slice(0, 7);
const dateName = (s, opts) =>
  new Date(s + "T12:00:00").toLocaleDateString("id-ID", opts);
export const monthName = (s) =>
  dateName(s + "-01", { month: "long", year: "numeric" });
export const brand =
  '<div class="brand"><img src="./icon.png" alt="">Duwit</div>';
export const action = (id, label, style = "", symbol = "") =>
  `<button type="button" data-do="${id}" class="${style}">${symbol ? icon(symbol) : ""}${label}</button>`;
const heading = (title, to, label = "Lihat semua") =>
  `<div class="heading"><h2>${title}</h2><button data-go="${to}">${label} ${icon("next")}</button></div>`;
const row = (a, b) =>
  `<div class="item"><span>${esc(a)}</span><b>${esc(b)}</b></div>`;
const googleButton = (
  signup,
) => `<button class="google-sign" data-do="google" data-mode="${signup ? "signup" : "login"}" type="button">
<svg aria-hidden="true" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65Z"/><path fill="#FBBC05" d="M10.53 28.59a14.52 14.52 0 0 1 0-9.18l-7.97-6.19A23.92 23.92 0 0 0 0 24c0 3.87.92 7.53 2.56 10.78z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.91 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>
${signup ? "Daftar" : "Masuk"} dengan Google</button>
<div id="google-message" role="status" hidden></div>
<div class="separator">atau gunakan email</div>`;

export function login(mode, old, previous, cloud, googleEmail = "") {
  const signup = mode === "signup",
    migrate = mode === "migrate";
  const password = (name, label) =>
    `<label>${label}<span class="password"><input name="${name}" type="password" required minlength="10" maxlength="128" placeholder="${name === "repeat" ? "Ulangi kata sandi" : "Minimal 10 karakter"}" autocomplete="${signup ? "new" : "current"}-password"><button type="button" aria-label="Tampilkan kata sandi" data-reveal="${name}">${icon("eye")}</button></span></label>`;
  return `<section class="login">
 ${brand}<img class="art" src="./art.svg" alt="">
 <h1>${signup ? "Buat akun pribadi" : migrate ? "Pindahkan akun lama" : "Selamat datang kembali"}</h1>
 <p>${googleEmail ? (signup ? "Buat kata sandi Duwit untuk mengenkripsi catatan." : "Masukkan kata sandi Duwit untuk membuka catatan terenkripsi.") : migrate ? "Pakai nama dan kata sandi lama. Pilih email untuk catatan pribadi Anda." : signup ? "Atur uang sendiri dan kelola dana bersama." : "Masuk untuk membuka catatan Anda."}</p>
 <form id="auth" class="card">
 ${cloud && !migrate && !googleEmail ? googleButton(signup) : ""}
 ${signup || migrate ? `<label>${migrate ? "Nama pengguna lama" : "Nama panggilan"}<input name="name" placeholder="Misalnya, Aditya" autocomplete="nickname" required minlength="2" maxlength="30"></label>` : ""}
 <label>${googleEmail ? "Email Google terverifikasi" : "Email"}<input name="email" type="email" ${googleEmail ? `readonly value="${esc(googleEmail)}"` : ""} autocomplete="username" placeholder="nama@contoh.com" maxlength="254" autocapitalize="none" spellcheck="false" required></label>
 ${password("password", migrate ? "Kata sandi lama" : googleEmail ? "Kata sandi Duwit" : "Kata sandi")}
 ${signup ? password("repeat", "Konfirmasi kata sandi") : ""}
 ${signup && old ? '<label class="notice consent"><input type="checkbox" name="claim" required>Saya pemilik catatan lama di perangkat ini dan ingin memindahkannya ke akun ini.</label>' : ""}
 <small>${googleEmail ? "Jangan masukkan kata sandi Google di sini." : cloud ? "Verifikasi email untuk membuka catatan di perangkat lain." : "Sinkronisasi email belum aktif. Catatan hanya tersimpan di perangkat ini."} Duwit akan tetap masuk sampai Anda keluar.</small>
 ${signup ? "<small>Simpan kata sandi ini. Tanpanya, catatan terenkripsi tidak bisa dipulihkan.</small>" : ""}
 <p role="alert" id="issue"></p>
 <button class="primary">${icon(signup ? "lock" : "user")}${signup ? "Buat akun" : migrate ? "Pindahkan catatan" : "Masuk"}</button>
 </form>
 ${googleEmail ? action("login", "Gunakan akun lain", "link") : mode !== "login" ? action("login", "Sudah punya akun? Masuk", "link") : ""}
 ${!signup && !googleEmail ? action("signup", "Belum punya akun? Daftar", "link") : ""}
 ${!migrate && previous ? action("migrate", "Masuk dengan akun lama", "link") : ""}
 </section>`;
}
export const verifyForm = (
  email,
) => `<p>Kami mengirim kode ke <strong>${esc(email)}</strong>. Periksa juga folder spam. Kode berlaku 10 menit.</p>
 <label>Kode verifikasi<input name="code" placeholder="8 karakter" required autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="8" minlength="8"></label>`;

export function header(user, shared) {
  return `<div class="split">${brand}<button class="profile" data-go="account"><span>${esc(user.name)}</span>${icon("user")}</button></div>
 <div class="tabs"><button aria-pressed="${!shared}" data-space="private">${icon("lock")}Duwit Pribadi</button><button aria-pressed="${shared}" data-space="shared">${icon("users")}Duwit Bersama</button></div>`;
}
export function nav(page) {
  return Object.entries({
    home: "Beranda",
    settings: "Dana",
    history: "Riwayat",
    chart: "Laporan",
    user: "Akun",
  })
    .map(([ic, label]) => {
      const to = ic === "settings" ? "funds" : ic === "user" ? "account" : ic;
      return `<button data-go="${to}" ${page === to ? 'aria-current="page"' : ""}>${icon(ic)}${label}</button>`;
    })
    .join("");
}
export function entries(book, rows, hidden = false) {
  if (!rows.length)
    return `<section class="card empty"><span class="symbol">${icon("file")}</span><h3>Belum ada transaksi</h3><p>Catatan dari Beranda akan muncul di sini.</p></section>`;
  return (
    '<div class="card entries">' +
    rows
      .map((r) => {
        const type = r.to
          ? "switch"
          : ["food", "car", "bag", "bolt"][expense.indexOf(r.category)] ||
            (r.value > 0 ? "down" : "file");
        const from = book.wallets.find((w) => w.id === r.wallet).name;
        const detail =
          from +
          (r.to ? " → " + book.wallets.find((w) => w.id === r.to).name : "");
        return `<button class="entry" data-edit="${esc(r.id)}"><span class="symbol ${r.value < 0 && !r.to ? "warm" : ""}">${icon(type)}</span><span>${esc(r.title || r.category)}<small>${esc(detail)} · ${dateName(r.date, { day: "numeric", month: "short", year: "2-digit" })}</small></span><b class="${r.value > 0 ? "in" : ""}">${hidden ? "•••••" : (r.to ? "" : r.value > 0 ? "+" : "−") + money(Math.abs(r.value))}</b></button>`;
      })
      .join("") +
    "</div>"
  );
}
export function home(book, hidden, shared) {
  const totals = balances(book),
    { spent, income, limit } = monthly(book, month());
  const display = (n) => (hidden ? "••••••" : money(n));
  return `<section class="hero ${shared ? "together" : ""}">
 <div class="split"><span>Total kekayaan ${shared ? "bersama" : "pribadi"}</span><div class="row hero-tools"><button aria-label="Ubah wallpaper" title="Ubah wallpaper" data-do="wallpaper">${icon("picture")}</button><button aria-label="Tampilkan atau sembunyikan saldo" data-do="eye">${icon(hidden ? "off" : "eye")}</button></div></div>
 <h1>${display(totals.total)}</h1>
 <div class="breakdown"><span>Uang ${display(totals.cash)}</span> · <span>Aset ${display(totals.assets)}</span></div>
 <div class="money"><div><span class="row">${icon("down")}Pemasukan</span><b>${display(income)}</b></div><div><span class="row">${icon("up")}Pengeluaran</span><b>${display(spent)}</b></div></div>
 <div class="period">Arus kas · ${monthName(month())}</div></section>
 <div class="action">
 <button data-do="expense" class="primary">${icon("up")}Catat Pengeluaran${icon("next")}</button>
 <button data-do="income" class="receive">${icon("down")}Catat Pemasukan${icon("next")}</button>
 <button data-do="photo" class="secondary">${icon("camera")}Foto Struk${icon("next")}</button>
 </div>
 ${!hasOpening(book) ? `<div class="starter"><div><h3>Uang yang sudah ada</h3><p>Isi sekali, ubah di Riwayat.</p></div>${action("opening", "Saldo awal", "link", "plus")}</div>` : ""}
 ${heading("Dana & aset", "funds", "Kelola")}
 <section class="card funds">${Object.entries(funds)
   .map(([k, label]) => {
     const names = book.wallets.filter((w) => w.fund === k).map((w) => w.name);
     const detail =
       k === "assets"
         ? totals.units
           ? totals.units + " unit · " + book.assets.length + " jenis"
           : "Tambah barang"
         : names.join(", ") ||
           (k === "hot" ? "Pengeluaran harian" : "Tabungan & cadangan");
     return `<button class="entry" data-fund="${k}"><span class="symbol ${k}">${icon(k)}</span><span>${label}<small>${esc(detail)}</small></span><b>${display(totals[k])}</b>${icon("next")}</button>`;
   })
   .join("")}</section>
 <button class="card budget" data-do="budget"><div class="split"><div class="row">${icon("target")}Anggaran bulan ini</div>${icon("next")}</div>${limit ? `<progress class="${spent >= limit * 0.8 ? "warn" : ""}" max="${limit}" value="${Math.min(spent, limit)}"></progress><small>${spent > limit ? "Melebihi " : "Sisa "}${display(Math.abs(limit - spent))} dari ${display(limit)} · ${Math.floor((100 * spent) / limit)}%</small>` : "<small>Atur batas pengeluaran bulanan</small>"}</button>
 ${heading("Transaksi terbaru", "history")}${entries(book, book.rows.slice(0, 5), hidden)}`;
}
export function fundPage(book) {
  const stats = balances(book);
  return `<div class="split"><h1>Dana & aset</h1>${action("transfer", "Pindah dana", "link", "switch")}</div>
 <div class="summary"><small>Total kekayaan</small><h2>${money(stats.total)}</h2><p>Uang tersedia dan perkiraan nilai jual barang.</p></div>
 ${Object.entries(funds)
   .map(([k, label]) => {
     const assets = k === "assets",
       items = assets ? book.assets : book.wallets.filter((w) => w.fund === k);
     const title = assets ? "Aset · " + stats.units + " unit" : label;
     return `<section class="card group" id="fund-${k}">
 <div class="split"><h2 class="row"><span class="symbol ${k}">${icon(k)}</span>${title}</h2><b>${money(stats[k])}</b></div>
 <p>${assets ? "Barang yang Anda miliki. Nilai jual belum masuk saldo uang." : k === "hot" ? "Uang untuk kebutuhan sehari-hari." : "Uang yang disimpan untuk nanti."}</p>
 ${items.map((w) => `<button class="entry" data-${assets ? "asset" : "wallet"}="${esc(w.id)}"><span class="detail">${esc(w.name)}<small>${assets ? w.qty + " × " + money(w.price) : "Ketuk untuk mengatur"}</small></span><b>${money(assets ? w.qty * w.price : stats.byWallet.get(w.id))}</b>${icon("next")}</button>`).join("")}
 ${action(assets ? "asset" : k, assets ? "Tambah aset" : "Tambah platform", "link", "plus")}</section>`;
   })
   .join("")}`;
}
export function reports(book, period) {
  const { rows, income, spent } = monthly(book, period);
  const categories = [
    ...new Set(rows.filter((r) => r.value < 0).map((r) => r.category)),
  ];
  return `<h1>Laporan</h1>
 <div class="split"><button data-do="prev" class="arrow" aria-label="Bulan sebelumnya">${icon("back")}</button><h2>${monthName(period)}</h2><button data-do="next" class="arrow" aria-label="Selanjutnya" ${period >= month() ? "disabled" : ""}>${icon("next")}</button></div>
 <div class="card entries">${row("Pemasukan", money(income))}${row("Pengeluaran", money(spent))}${row("Selisih", money(income - spent))}</div>
 <p>Saldo awal, pindahan dana, dan nilai aset tidak masuk arus kas.</p>
 <section class="card"><h2>Pengeluaran</h2>
 ${
   spent
     ? categories
         .map((k) => [
           k,
           rows.reduce(
             (n, r) => n + (r.category === k ? Math.max(0, -r.value) : 0),
             0,
           ),
         ])
         .sort((a, b) => b[1] - a[1])
         .map(
           ([k, n]) =>
             row(k, money(n)) +
             `<progress max="${spent}" value="${n}"></progress>`,
         )
         .join("")
     : "<p>Belum ada pengeluaran bulan ini.</p>"
 }</section>
 <section class="card stack"><h2>Per pencatat</h2>
 ${
   [...new Set(rows.map((r) => r.member))]
     .map((m) => {
       const { income, spent } = monthly(
         { ...book, rows: rows.filter((r) => r.member === m) },
         period,
       );
       return `<div><b>${esc(m)}</b><p>Masuk ${money(income)} · Keluar ${money(spent)}</p></div>`;
     })
     .join("") || "<p>Belum ada catatan.</p>"
 }</section>`;
}
export function sharedStart(ready, cloud, loading, error) {
  return `<section class="card empty stack"><span class="symbol warm">${icon("users")}</span><h1>Duwit Bersama</h1>
 <p>Catat pengeluaran dan kelola dana berdua. Kedua akun bisa menambah, mengubah, dan menghapus isi buku bersama. Buku pribadi tetap terpisah.</p>
 ${
   loading
     ? '<p role="status" aria-busy="true">Membuka buku bersama…</p>'
     : error
       ? `<p id="pairError" role="alert">${esc(error)}</p>${action("refresh", "Coba lagi", "secondary", "refresh")}`
       : `${action("invite", "Buat undangan", "primary", "plus")}${action("join", "Saya punya undangan", "secondary", "users")}
 ${ready ? "<small>Undang satu orang yang sudah terdaftar di Duwit.</small>" : cloud ? action("account", "Buka Akun untuk verifikasi email", "link") : "<small>Pemilik Duwit perlu mengaktifkan layanan email agar undangan dapat digunakan.</small>"}`
 }
 </section>`;
}
export function accountPage(user, room, shared, ready, cloud) {
  return `<div class="split"><h1>Akun</h1>${action("logout", "Keluar", "link", "lock")}</div>
 <div class="card stack identity"><h2>${esc(user.name)}</h2><p>${esc(user.email)}</p><small>Duwit tetap masuk di perangkat ini. Keluar sebelum meminjamkan perangkat.</small></div>
 ${
   shared
     ? `<section class="card stack"><h2>Duwit Bersama</h2><p>${room.paired ? "Dua pengelola dengan akses yang sama." : "Anda pengelola pertama. Undang satu pengguna lain."}</p>
 ${room.paired ? action("leave", "Keluar dari buku bersama", "danger") : action("invite", "Buat undangan", "primary", "users") + action("cancel", "Batalkan undangan", "secondary")}</section>`
     : `<section class="card stack"><h2 class="row">${icon("cloud")}Penyimpanan pribadi</h2><p role="status" id="status"></p>
 ${ready ? action("sync", "Sinkronkan sekarang", "primary", "refresh") : cloud ? action("verify", "Verifikasi email", "primary", "user") : ""}
 <div id="resolve" hidden>${action("resolve", "Tinjau dua versi", "secondary", "refresh")}</div></section>`
 }
 <section class="card stack"><h2>Data ${shared ? "bersama" : "pribadi"}</h2>
 ${action("excel", "Ekspor Excel (.xlsx)", "secondary", "file")}
 <p>File Excel berisi catatan buku ini tanpa kata sandi. Di iPhone, pilih Simpan ke File.</p>
 ${action("reminder", "Buat pengingat kalender", "secondary", "history")}</section>`;
}
