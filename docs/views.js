import { icon, expense, escape as esc } from "./icons.js";
import { money, day } from "./model.js";
import { balances, funds, monthly, walletName } from "./ledger.js";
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
export function login(signup, old) {
  const password = (name, label) =>
    `<label>${label}<span class="password"><input name="${name}" type="password" required minlength="10" maxlength="128" placeholder="${name === "repeat" ? "Ulangi kata sandi" : "Minimal 10 karakter"}" autocomplete="${signup ? "new" : "current"}-password"><button type="button" aria-label="Tampilkan kata sandi" data-reveal="${name}">${icon("eye")}</button></span></label>`;
  return `<section class="login">
 ${brand}
 <img class="art" src="./art.svg" alt="">
 <h1>${signup ? "Buat akun pribadi" : "Selamat datang kembali"}</h1>
 <p>${signup ? "Catat uang sendiri. Pilih apa yang ingin dibagi." : "Masuk untuk membuka catatan di perangkat ini."}</p>
 <form id="auth" class="card">
 <label>Nama pengguna<input name="name" placeholder="Misalnya, Aditya" autocomplete="username" required minlength="2" maxlength="30" autocapitalize="none" spellcheck="false"></label>
 ${password("password", "Kata sandi")}
 ${signup ? password("repeat", "Konfirmasi kata sandi") : ""}
 ${signup && old ? '<label class="notice consent"><input type="checkbox" name="claim" required>Saya pemilik catatan lama di perangkat ini. Pindahkan ke akun pribadi saya dan kunci dengan kata sandi ini.</label>' : ""}
 ${signup ? "<small>Ingat kata sandi Anda. Akun tersimpan di perangkat ini dan tidak bisa direset lewat email.</small>" : ""}
 <p role="alert" id="issue"></p>
 <button class="primary">${icon(signup ? "lock" : "user")}${signup ? "Buat akun" : "Masuk"}</button>
 </form><button class="link" data-do="toggleLogin">${signup ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}</button></section>`;
}
export function header(user, shared) {
  return `<div class="split">${brand}<button class="profile" data-go="account"><span>${esc(user.name)}</span>${icon("user")}</button></div>
 <div class="tabs"><button aria-pressed="${!shared}" data-space="private">${icon("lock")}Pribadi</button><button aria-pressed="${shared}" data-space="shared">${icon("users")}Duwit Bersama</button></div>`;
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
    return `<section class="card empty"><span class="symbol">${icon("file")}</span><h3>Belum ada transaksi</h3><p>Mulai dari uang yang sudah Anda miliki.</p>${action("opening", "Catat saldo awal", "link", "plus")}</section>`;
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
 <div class="split"><span>Total kekayaan ${shared ? "bersama" : "pribadi"}</span><button aria-label="Tampilkan atau sembunyikan saldo" data-do="eye">${icon(hidden ? "off" : "eye")}</button></div>
 <h1>${display(totals.total)}</h1>
 <div class="breakdown"><span>Uang ${display(totals.cash)}</span> · <span>Aset ${display(totals.assets)}</span></div>
 <div class="money"><div><span class="row">${icon("down")}Pemasukan</span><b>${display(income)}</b></div><div><span class="row">${icon("up")}Pengeluaran</span><b>${display(spent)}</b></div></div>
 <div class="period">Arus kas · ${monthName(month())}</div></section>
 <div class="action">${action("new", "Catat", "primary", "plus")}${action("photo", "Foto struk", "secondary", "camera")}</div>
 ${!book.rows.length && !book.assets.length ? `<div class="starter"><div><h3>Baru mulai?</h3><p>Masukkan saldo pertama Anda.</p></div>${action("opening", "Saldo awal", "link", "plus")}</div>` : ""}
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
export const guide =
  '<a class="link" href="https://github.com/adityamka/duwit#google-sheets" target="_blank" rel="noopener noreferrer">Panduan menghubungkan Google Sheets ↗</a>';
export function sharedStart(user) {
  return `<section class="card empty stack"><span class="symbol warm">${icon("users")}</span><h1>Duwit Bersama</h1><p>Kelola satu buku untuk dua akun. Hanya transaksi, anggaran, platform, dan aset yang dicatat di sini yang bisa dilihat bersama.</p>
 ${
   user.pair
     ? `<p id="pairError" role="alert">Menghubungkan…</p>${action("refresh", "Coba lagi", "primary", "refresh")}${action("forget", "Lepas koneksi di perangkat ini", "link")}`
     : `
 ${user.mirror.url ? action("create", "Buat buku bersama", "primary", "plus") : action("connect", "Hubungkan Google Sheets", "primary", "cloud")}
 ${action("join", "Saya punya undangan", "secondary", "users")}
 <small>Pemilik menghubungkan spreadsheet pribadi sekali saja. Akun kedua cukup memasukkan kode undangan.</small>${guide}`
 }
 </section>`;
}
export function accountPage(user, room, shared) {
  const online = !!user.mirror.url;
  return `<div class="split"><h1>Akun</h1>${action("logout", "Keluar", "link", "lock")}</div>
 <div class="card stack"><h2>${esc(user.name)}</h2><p>Akun pribadi di perangkat ini. Duwit terkunci saat dibuka ulang atau setelah 5 menit tanpa aktivitas.</p></div>
 ${
   shared
     ? `<div class="card stack"><h2>Duwit Bersama</h2><p>${room.paired ? "2 dari 2 akun terhubung" : "Hanya Anda. Undang satu orang untuk mengelola buku ini."}</p>
 ${room.owner ? (!room.paired ? action("invite", "Buat undangan", "primary", "users") : "") + action("revoke", room.paired ? "Cabut akses pasangan" : "Batalkan undangan", "danger") : action("leave", "Keluar dari buku bersama", "danger")}</div>`
     : `<section class="card stack"><h2>Google Sheets pribadi</h2><p id="status"></p>${online ? action("sync", "Sinkronkan sekarang", "primary", "refresh") + action("disconnect", "Putuskan koneksi", "danger") : action("connect", "Hubungkan spreadsheet", "primary", "cloud")}
 <p>Satu arah dari perangkat ke spreadsheet pribadi Anda. Jangan berikan tautan edit atau kode pribadi kepada pasangan.</p>${guide}</section>`
 }
 <section class="card stack"><h2>Data ${shared ? "bersama" : "pribadi"}</h2>
 ${action("csv", "Unduh transaksi CSV", "secondary", "file")}${action("exportAssets", "Unduh aset CSV", "secondary", "assets")}${action("reminder", "Buat pengingat kalender", "secondary", "history")}
 <p>Simpan CSV di tempat aman. Catatan pribadi akan hilang jika data situs dihapus. Kata sandi tidak dapat dipulihkan.</p></section>`;
}
