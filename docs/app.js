import { money, day, amount, readTotal, csv } from "./model.js";
import { escape as esc, icon, expense, income } from "./icons.js";
import {
  profile,
  newLedger,
  balances,
  validateLedger,
  mirrorRows,
  assetCsv,
  monthly,
  walletName,
  addWallet,
  funds,
  uid,
} from "./ledger.js";
import {
  hasLegacy,
  hasAccount,
  register,
  unlock,
  save,
  randomSecret,
} from "./account.js";
import {
  endpoint,
  validSecret,
  post,
  sharedRequest,
  pushPrivate,
  inviteCode,
  parseInvitation,
} from "./connect.js";
import {
  month,
  monthName,
  guide,
  login,
  header,
  nav,
  home,
  fundPage,
  entries,
  accountPage,
  reports,
  sharedStart,
  action,
} from "./views.js";

const $ = (q) => document.querySelector(q);
const sheet = $("#sheet"),
  main = $("main");
let session,
  user,
  room,
  shared = false,
  page = "home",
  period = month(),
  hidden = false;
let timer,
  idle,
  activity,
  signup,
  loginBusy = false,
  busy = false,
  running = false,
  warning = "",
  polling = false;
const active = () => (shared ? room?.ledger : user.personal);
const author = () =>
  shared ? user.name + (room.owner ? " · Pemilik" : " · Mitra") : user.name;
function notify(msg) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 4000);
}
function issue(msg) {
  const target = $("#issue");
  if (target) target.textContent = msg;
  else if (sheet.open) alert(msg);
  else notify(msg);
}
function touch() {
  if (!session) return;
  if (activity && Date.now() - activity >= 300000) {
    lock();
    return;
  }
  activity = Date.now();
  clearTimeout(idle);
  idle = setTimeout(lock, 300000);
}
function lock() {
  session = user = room = photoOwner = null;
  shared = hidden = busy = running = polling = false;
  warning = "";
  page = "home";
  period = month();
  clearTimeout(idle);
  activity = 0;
  sheet.close();
  sheet.replaceChildren();
  $("#photo").value = "";
  $("#toast").hidden = true;
  $("header").replaceChildren();
  $("nav").replaceChildren();
  showLogin(false);
}
function showLogin(create) {
  signup = create;
  $("header").hidden = $("nav").hidden = true;
  main.innerHTML = login(create, hasLegacy());
  window.scrollTo(0, 0);
  $("#auth").onsubmit = async (e) => {
    e.preventDefault();
    if (loginBusy) return;
    const form = e.target,
      fields = Object.fromEntries(new FormData(form));
    if (create && fields.repeat !== fields.password)
      return issue("Kedua kata sandi harus sama.");
    if (create && hasLegacy() && !fields.claim)
      return issue("Konfirmasi kepemilikan data lama terlebih dahulu.");
    loginBusy = true;
    form.querySelector(".primary").disabled = true;
    try {
      const result = create
        ? await register(fields.name.trim(), fields.password, (old) => {
            const u = profile(fields.name.trim(), old);
            validateLedger(u.personal);
            return u;
          })
        : await unlock(fields.name.trim(), fields.password);
      session = result.session;
      user = result.data;
      touch();
      render();
      sync();
      window.scrollTo(0, 0);
      if (create && fields.claim)
        notify("Catatan lama sudah dikunci di akun Anda.");
    } catch (err) {
      issue(err.message);
    } finally {
      loginBusy = false;
      form.querySelector(".primary").disabled = false;
    }
  };
}
for (const event of ["pointerdown", "keydown", "input", "scroll"])
  document.addEventListener(event, touch, { passive: true });
window.addEventListener("pagehide", () => {
  if (session) lock();
});
window.addEventListener("storage", (e) => {
  if (session && (e.key === session.id || !e.key)) lock();
});
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle(
    "obscure",
    document.hidden && !!session,
  );
  if (document.hidden || !session) return;
  if (Date.now() - activity >= 300000) return lock();
  if (!sheet.open && page === "home") render();
  sync();
  refresh();
});

function render() {
  if (!session) return;
  $("header").hidden = false;
  $("header").innerHTML = header(user, shared);
  const b = active();
  $("nav").hidden = !b;
  if (!b) {
    main.innerHTML = sharedStart(user);
    return;
  }
  $("nav").innerHTML = nav(page);
  const ribbon = shared
    ? `<div class="ribbon split"><span>${icon("users")}Bersama · ${room.paired ? "2 akun" : "1 akun"}</span>${room.owner && !room.paired ? action("invite", "Undang", "link", "plus") + '<button aria-label="Segarkan" data-do="refresh">' + icon("refresh") + "</button>" : action("refresh", "Segarkan", "link", "refresh")}</div>`
    : "";
  const view = {
    home: () => home(b, hidden, shared),
    funds: () => fundPage(b),
    account: () => accountPage(user, room, shared),
    chart: () => reports(b, period),
    history: () =>
      `<div class="split"><h1>Riwayat</h1>${action("new", "Catat", "link", "plus")}</div><input id="search" type="search" aria-label="Cari transaksi" placeholder="Cari nama, kategori, atau platform"><div id="found">${entries(b, b.rows)}</div>`,
  };
  main.innerHTML = ribbon + view[page]();
  if ($("#search"))
    $("#search").oninput = (e) => {
      const q = e.target.value.trim().toLowerCase();
      const found = b.rows.filter((r) =>
        [
          r.title,
          r.category,
          r.member,
          r.date,
          r.value,
          walletName(b, r.wallet),
          walletName(b, r.to),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
      $("#found").innerHTML =
        q && !found.length
          ? "<p>Tidak ada transaksi yang cocok.</p>"
          : entries(b, found);
    };
  status();
}
function go(next) {
  page = next;
  render();
  window.scrollTo(0, 0);
}
function switchBook(both) {
  shared = both;
  room = null;
  hidden = false;
  period = month();
  go("home");
  if (shared && user.pair) refresh();
}

function modal(title, fields, apply, label = "Simpan") {
  sheet.dataset.task = uid();
  sheet.innerHTML = `<div class="split"><h2 id="sheetTitle">${esc(title)}</h2><button aria-label="Tutup" data-do="close">${icon("close")}</button></div>
 <form>${fields}${apply ? `<p role="alert" id="issue"></p><button class="primary submit">${label}</button>` : ""}</form>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  $("#sheet form").onsubmit = (e) => {
    e.preventDefault();
    if (apply) run(() => apply(Object.fromEntries(new FormData(e.target))));
  };
}
sheet.addEventListener("cancel", (e) => {
  if (busy) e.preventDefault();
});
sheet.addEventListener("close", () => {
  if (!sheet.open) sheet.replaceChildren();
});
async function run(fn) {
  if (!session || busy) return;
  const start = session;
  busy = true;
  const button = $(".submit");
  if (button) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
  }
  const delay = setTimeout(() => {
    if (session === start && !sheet.open) notify("Menghubungkan…");
  }, 700);
  if ($("#issue")) $("#issue").textContent = "";
  try {
    await fn();
  } catch (e) {
    if (session === start) issue(e.message);
  } finally {
    clearTimeout(delay);
    if (button) {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
    if (session === start) busy = false;
  }
}
// Only an encrypted private profile goes into browser storage. Shared snapshots
// stay in memory during the authorized session and use server-side revisions.
async function persist(update) {
  const start = session;
  const copy = structuredClone(user);
  update(copy);
  await save(start, copy, () => session === start);
  if (session !== start) throw Error("Sesi telah berakhir.");
  user = copy;
}
async function change(edit, message = "Tersimpan") {
  const b = structuredClone(active());
  edit(b);
  b.rows.sort((x, y) => y.date.localeCompare(x.date));
  validateLedger(b);
  if (shared) {
    const start = session;
    const result = await sharedRequest(user, "write", {
      ledger: b,
      revision: room.revision,
    });
    if (start !== session) return;
    room = { ...result, ledger: b };
  } else {
    await persist((u) => {
      u.personal = b;
      u.mirror.revision++;
    });
    warning = "";
  }
  sheet.close();
  render();
  notify(message);
  if (!shared) sync();
}
function status() {
  if (!session) return;
  const m = user.mirror;
  const state = !m.url
    ? "Di perangkat"
    : running
      ? "Menyalin…"
      : warning
        ? "Periksa koneksi"
        : m.sent === m.revision
          ? "Tersinkron"
          : "Menunggu";
  if ($("#status")) $("#status").textContent = warning || state;
  if ($("#privateStatus")) $("#privateStatus").textContent = state;
}
async function sync(force = false) {
  if (
    !session ||
    running ||
    !user.mirror.url ||
    (!force && user.mirror.sent === user.mirror.revision)
  )
    return;
  const start = session,
    rev = user.mirror.revision;
  running = true;
  status();
  try {
    const result = await pushPrivate(user);
    if (session !== start || rev !== user.mirror.revision) return;
    if (result.version !== 2) {
      warning = "Perbarui Apps Script untuk menyalin aset dan platform.";
      return;
    }
    // Acknowledgements do not need a second write that could race a subsequent edit.
    user.mirror.sent = rev;
    warning = "";
  } catch (err) {
    if (session === start) warning = err.message;
  } finally {
    if (start === session) {
      running = false;
      status();
      if (user.mirror.revision !== rev) sync();
    }
  }
}
async function refresh(manual = false) {
  if (
    !session ||
    !shared ||
    !user.pair ||
    sheet.open ||
    polling ||
    (!manual && busy)
  )
    return;
  const start = session,
    previous = room,
    connection = user.pair.token;
  polling = true;
  const valid = () =>
    session === start &&
    shared &&
    user.pair?.token === connection &&
    room === previous &&
    !sheet.open;
  try {
    const result = await sharedRequest(user, "read", {
      revision: previous?.revision,
    });
    if (!valid()) return;
    if (result.ledger) validateLedger(result.ledger);
    if (result.ledger || result.paired !== room?.paired) {
      room = { ...result, ledger: result.ledger || room.ledger };
      render();
    } else if (manual) notify("Data sudah terbaru.");
  } catch (e) {
    if (valid()) {
      room = null;
      render();
      $("#pairError").textContent = e.message;
    }
  } finally {
    if (session === start) polling = false;
  }
}
async function pair(op, url, invite) {
  const start = session;
  const token = user.pair?.url === url ? user.pair.token : randomSecret();
  // Persist the credential first so a lost HTTP response cannot strand the owner.
  if (!user.pair || token !== user.pair.token)
    await persist((u) => {
      u.pair = { url, token };
    });
  if (start !== session) return;
  const result = await sharedRequest(
    user,
    op,
    op === "create" ? { ledger: newLedger() } : { invite },
  );
  if (start !== session) return;
  validateLedger(result.ledger);
  room = result;
  sheet.close();
  go("home");
  notify("Buku bersama terhubung");
}
async function invitePartner() {
  const start = session,
    code = randomSecret();
  await sharedRequest(user, "invite", { invite: code });
  if (start !== session) return;
  modal(
    "Undang satu orang",
    `<p>Kirim kode hanya ke pasangan Anda. Berlaku sekali selama 15 menit. Kode baru menggantikan kode sebelumnya.</p>
 <label>Kode undangan<textarea id="invite" readonly rows="4">${inviteCode(user.pair.url, code)}</textarea></label>
 ${action("copy", "Salin kode", "primary")}
 <p>Di perangkat kedua, buat akun sendiri lalu pilih Duwit Bersama → Saya punya undangan. Kedua akun bisa mengubah dan menghapus semua data di buku bersama.</p>`,
  );
}
function connection() {
  modal(
    "Google Sheets pribadi",
    `${guide}
 <p>Gunakan deployment Duwit.gs terbaru di spreadsheet pribadi Anda. Jangan gunakan alamat dari orang lain.</p>
 <label>URL aplikasi web<input name="url" type="url" placeholder="https://script.google.com/macros/s/…/exec" required></label>
 <label>Kode pribadi<input name="key" type="password" autocomplete="off" required></label>
 <p>Transaksi dan aset pribadi disalin ke spreadsheet ini, termasuk perubahan dan penghapusan. Hanya buku bersama yang dapat diakses oleh akun kedua.</p>`,
    async (f) => {
      const url = f.url.trim(),
        key = f.key.trim();
      if (!endpoint(url) || !validSecret(key))
        throw Error("Periksa URL /exec dan kode pribadi 64 karakter.");
      const check = structuredClone(user);
      Object.assign(check.mirror, { url, key });
      check.mirror.revision++;
      const start = session;
      const result = await pushPrivate(check);
      if (start !== session) return;
      if (result.version !== 2)
        throw Error(
          "Perbarui deployment Apps Script ke versi terbaru terlebih dahulu.",
        );
      await persist((u) => {
        u.mirror = { ...check.mirror, sent: check.mirror.revision };
      });
      warning = "";
      sheet.close();
      render();
      notify("Google Sheets terhubung");
    },
    "Hubungkan",
  );
}

const options = (values, chosen) =>
  values
    .map((v) => `<option ${v === chosen ? "selected" : ""}>${esc(v)}</option>`)
    .join("");
const walletOptions = (chosen) =>
  active()
    .wallets.map(
      (w) =>
        `<option value="${w.id}" ${w.id === chosen ? "selected" : ""}>${esc(walletName(active(), w.id))}</option>`,
    )
    .join("");
const field = (name, label, value = "", hint = "0", required = true) =>
  `<label>${label}<input name="${name}" inputmode="numeric" maxlength="15" placeholder="${hint}" ${required ? "required" : ""} value="${esc(value)}"></label>`;
const removeBtn = (type, id) =>
  id
    ? `<button type="button" class="danger" data-remove="${type}" data-id="${id}">Hapus ${{ rows: "transaksi", wallets: "platform", assets: "aset" }[type]}</button>`
    : "";
const scope = () =>
  `<p class="scope">${icon(shared ? "users" : "lock")}${shared ? "Duwit Bersama" : "Pribadi"} · ${esc(user.name)}</p>`;
function editor(item = {}, scan = false, transfer = !!item.to) {
  const b = active();
  if (transfer && b.wallets.length < 2) {
    modal(
      "Pindah dana",
      "<p>Tambahkan platform kedua terlebih dahulu, misalnya rekening tabungan.</p>" +
        action("cold", "Tambah Duwit Dingin", "primary") +
        action("hot", "Tambah Duwit Panas", "secondary"),
    );
    return;
  }
  const positive = item.value > 0 || item.category === "Saldo awal";
  const target = b.wallets.find(
    (w) => w.id !== (item.wallet || b.wallets[0].id),
  );
  modal(
    transfer ? "Pindah dana" : item.id ? "Ubah transaksi" : "Catat transaksi",
    scope() +
      (scan
        ? "<p>Periksa hasil pembacaan struk dan lengkapi data yang kosong.</p>"
        : "") +
      (transfer
        ? "<p>Perpindahan antarplatform tidak mengubah total uang dan tidak dihitung sebagai pengeluaran.</p>"
        : `<div class="segment">
 <label><input type="radio" name="kind" value="out" ${!positive ? "checked" : ""}><span>Pengeluaran</span></label>
 <label><input type="radio" name="kind" value="in" ${positive ? "checked" : ""}><span>Pemasukan</span></label></div>`) +
      field("value", "Nominal (Rp)", Math.abs(item.value) || "") +
      `<label>${transfer ? "Dari platform" : "Sumber dana"}<select name="wallet">${walletOptions(item.wallet)}</select></label>
 ${transfer ? `<label>Ke platform<select name="to">${walletOptions(item.to || target?.id)}</select></label>` : ""}
 <label>Keterangan<input name="title" maxlength="100" value="${esc(item.title || "")}" placeholder="${transfer ? "Misalnya, menabung" : "Misalnya, makan siang"}"></label>
 ${transfer ? "" : `<label>Kategori<select name="category">${options(positive ? income : expense, item.category)}</select></label>`}
 <label>Tanggal<input name="date" type="date" required max="${day()}" value="${item.date || day()}"></label>
 ${item.member ? "<p>Dicatat oleh " + esc(item.member) + "</p>" : ""}${removeBtn("rows", item.id)}`,
    async (f) => {
      const n = amount(f.value);
      if (!n) throw Error("Isi nominal rupiah bulat, misalnya 25000.");
      if (transfer && f.wallet === f.to)
        throw Error("Pilih dua platform berbeda.");
      if (transfer) {
        const before = { ...b, rows: b.rows.filter((r) => r.id !== item.id) };
        const available = balances(before).byWallet.get(f.wallet);
        if (n > available)
          throw Error(
            "Saldo sumber tidak cukup. Tersedia " + money(available) + ".",
          );
      }
      const entry = {
        id: item.id || uid(),
        title: f.title.trim(),
        member: item.member || author(),
        category: transfer ? "Pindah dana" : f.category,
        value: f.kind === "in" ? n : -n,
        date: f.date,
        wallet: f.wallet,
      };
      if (transfer) entry.to = f.to;
      const rows = [entry, ...b.rows.filter((r) => r.id !== entry.id)];
      const { limit, spent } = monthly({ ...b, rows }, month());
      await change(
        (l) => {
          l.rows = rows;
        },
        limit && spent >= limit * 0.8
          ? "Tersimpan · Anggaran terpakai " +
              Math.floor((100 * spent) / limit) +
              "%"
          : "Transaksi tersimpan",
      );
    },
  );
  $("#sheet form").onchange = (e) => {
    if (e.target.name === "kind")
      $("select[name=category]").innerHTML = options(
        e.target.value === "in" ? income : expense,
      );
  };
}
function walletEditor(fund, item = {}) {
  const balance = item.id ? balances(active()).byWallet.get(item.id) : 0;
  modal(
    (item.id ? "Atur " : "Tambah ") + funds[fund],
    scope() +
      `<label>Nama platform<input name="name" maxlength="50" required placeholder="${fund === "hot" ? "Tunai, BCA, atau GoPay" : "Deposito, Jago, atau reksa dana"}" value="${esc(item.name || "")}"></label>
 <p>Gunakan nama penyimpanan saja, tanpa nomor rekening atau PIN.</p>` +
      (item.id
        ? `<b>Saldo ${money(balance)}</b>
 ${action("walletOpening", "Catat saldo awal", "secondary", "plus")}${action("walletTransfer", "Pindah dana dari sini", "secondary", "switch")}
 ${removeBtn("wallets", item.id)}`
        : field("initial", "Saldo awal (opsional)", "", "0", false)),
    async (f) => {
      const n = amount(f.initial || "0");
      if (f.initial && f.initial !== "0" && !n)
        throw Error("Periksa saldo awal.");
      await change((l) =>
        addWallet(
          l,
          { id: item.id || uid(), fund, name: f.name },
          n,
          user.name,
        ),
      );
    },
  );
  sheet.dataset.wallet = item.id || "";
}
function assetEditor(item = {}) {
  modal(
    item.id ? "Ubah aset" : "Tambah aset",
    scope() +
      `
 <label>Nama barang<input name="name" maxlength="100" required placeholder="Misalnya, iPhone 13 128GB bekas" value="${esc(item.name || "")}"></label>
 <small>Sertakan model dan kondisi barang. Pencarian mengirim nama barang ke SerpApi melalui Apps Script pribadi Anda.</small>
 ${action("prices", "Cari harga termurah", "secondary", "search")}
 <div id="offer" aria-live="polite"></div>
 ${field("qty", "Jumlah unit", item.qty || 1)}
 ${field("price", "Perkiraan harga jual per unit (Rp)", item.price || "")}
 <div class="summary"><small>Perkiraan nilai jual seluruh unit</small><h2 id="valuation"></h2></div>
 ${removeBtn("assets", item.id)}`,
    async (f) => {
      const a = {
        id: item.id || uid(),
        name: f.name.trim(),
        qty: amount(f.qty),
        price: amount(f.price),
      };
      if (!a.name || !a.price || !a.qty || a.qty > 9999)
        throw Error("Isi nama, jumlah 1–9.999 unit, dan harga per unit.");
      await change((l) => {
        l.assets = [a, ...l.assets.filter((x) => x.id !== a.id)];
      }, "Aset tersimpan");
    },
  );
  $("#sheet form").oninput = (e) => {
    if (e.target.name === "name") $("#offer").replaceChildren();
    const v = amount($("[name=qty]").value) * amount($("[name=price]").value);
    $("#valuation").textContent = v && Number.isSafeInteger(v) ? money(v) : "—";
  };
  $("[name=qty]").dispatchEvent(new Event("input", { bubbles: true }));
}
async function prices() {
  const target = $("#offer"),
    input = $("[name=name]"),
    query = input.value.trim();
  if (query.length < 3)
    throw Error("Isi nama barang dan model terlebih dahulu.");
  if (!user.mirror.url) {
    target.innerHTML =
      "<p>Hubungkan Google Sheets pribadi dan siapkan SerpApi di menu Akun terlebih dahulu. Anda tetap bisa mengisi harga manual.</p>" +
      guide;
    return;
  }
  target.textContent = "Mencari di Google Shopping Indonesia…";
  try {
    const { offer, checked } = await post(user.mirror.url, {
      action: "prices",
      key: user.mirror.key,
      query,
    });
    if (!target.isConnected || query !== input.value.trim()) return;
    if (
      !offer ||
      !Number.isSafeInteger(offer.price) ||
      offer.price < 1 ||
      !/^https:\/\//i.test(offer.link)
    ) {
      target.textContent =
        "Belum ada harga yang cocok. Ubah nama atau isi harga manual.";
      return;
    }
    target.innerHTML = `<div class="summary stack"><small>Termurah dari hasil yang cocok · ${esc(new Date(checked).toLocaleDateString("id-ID"))}</small>
 <h2>${money(offer.price)}</h2><a target="_blank" rel="noopener noreferrer" href="${esc(offer.link)}">${esc(offer.source)} · ${esc(offer.title)} ↗</a>
 <small>Periksa kondisi dan varian. Harga penawaran belum termasuk ongkir.</small>
 <button type="button" class="primary" data-value="${offer.price}">Gunakan harga ini</button></div>`;
  } catch (e) {
    if (target.isConnected && query === input.value.trim())
      target.textContent = e.message;
  }
}
function download(name, type, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const actions = {
  reminder: () =>
    modal(
      "Pengingat harian",
      '<label>Waktu<input name="time" type="time" required value="20:00"></label><p>Buka file .ics di Kalender dan tambahkan acara berulang. Notifikasi mengikuti izin Kalender.</p>',
      (f) => {
        const start =
          day().replaceAll("-", "") + "T" + f.time.replace(":", "") + "00";
        const stamp =
          new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
        const lines = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//Duwit//ID",
          "BEGIN:VEVENT",
          "UID:" + uid() + "@duwit",
          "DTSTAMP:" + stamp,
          "DTSTART:" + start,
          "DURATION:PT5M",
          "RRULE:FREQ=DAILY",
          "SUMMARY:Catat transaksi di Duwit",
          "BEGIN:VALARM",
          "TRIGGER:PT0S",
          "ACTION:DISPLAY",
          "DESCRIPTION:Catat transaksi",
          "END:VALARM",
          "END:VEVENT",
          "END:VCALENDAR",
          "",
        ];
        download("Duwit.ics", "text/calendar", lines.join("\r\n"));
        sheet.close();
      },
      "Unduh pengingat",
    ),
  close: () => sheet.close(),
  eye: () => {
    hidden = !hidden;
    render();
  },
  logout: lock,
  new: () => editor(),
  opening: () => editor({ category: "Saldo awal" }),
  transfer: () => editor({}, false, true),
  walletOpening: () =>
    editor({ category: "Saldo awal", wallet: sheet.dataset.wallet }),
  walletTransfer: () => editor({ wallet: sheet.dataset.wallet }, false, true),
  hot: () => walletEditor("hot"),
  cold: () => walletEditor("cold"),
  asset: () => assetEditor(),
  prices,
  photo: () => {
    photoOwner = session;
    photoSpace = shared;
    $("#photo").click();
  },
  prev: () => move(-1),
  next: () => move(1),
  csv: () =>
    download(
      "Duwit-" + day() + ".csv",
      "text/csv;charset=utf-8",
      csv(mirrorRows(active())),
    ),
  exportAssets: () =>
    download(
      "Aset-" + day() + ".csv",
      "text/csv;charset=utf-8",
      assetCsv(active().assets),
    ),
  budget: () =>
    modal(
      "Anggaran " + monthName(month()),
      scope() +
        field(
          "limit",
          "Batas pengeluaran (Rp)",
          active().budgets[month()] || "",
          "3000000",
          false,
        ) +
        "<p>Kosongkan untuk menghapus batas.</p>",
      (f) => {
        const value = amount(f.limit);
        if (f.limit && !value) throw Error("Masukkan nominal yang valid.");
        return change((b) => {
          if (value) b.budgets[month()] = value;
          else delete b.budgets[month()];
        });
      },
    ),
  sync: () => sync(true),
  connect: connection,
  disconnect: async () => {
    if (
      !confirm(
        "Hentikan salinan pribadi? Catatan di Sheets dan buku bersama tetap ada.",
      )
    )
      return;
    await persist((u) => {
      u.mirror = { book: u.mirror.book, revision: u.mirror.revision + 1 };
    });
    warning = "";
    render();
  },
  create: () => pair("create", user.mirror.url),
  join: () =>
    modal(
      "Gabung Duwit Bersama",
      '<p>Hanya gunakan kode dari orang yang Anda percaya. Buku pribadi tetap terpisah.</p><label>Kode undangan<textarea name="code" rows="4" autocapitalize="off" spellcheck="false" required></textarea></label>',
      (f) => {
        const { url, invite } = parseInvitation(f.code);
        return pair("join", url, invite);
      },
      "Gabung",
    ),
  invite: invitePartner,
  copy: async () => {
    try {
      await navigator.clipboard.writeText($("#invite").value);
      if ($("#invite")) $("[data-do=copy]").textContent = "Kode disalin";
    } catch {
      $("#invite")?.select();
      throw Error("Pilih Salin pada kode undangan.");
    }
  },
  refresh: () => refresh(true),
  revoke: async () => {
    if (
      !confirm(
        "Cabut akses akun kedua dan batalkan undangan? Data di buku bersama tetap ada.",
      )
    )
      return;
    const start = session;
    await sharedRequest(user, "revoke");
    if (session !== start) return;
    room.paired = false;
    render();
    notify("Akses dan undangan dicabut");
  },
  leave: async () => {
    if (
      !confirm(
        "Keluar dari Duwit Bersama? Anda perlu undangan baru untuk kembali.",
      )
    )
      return;
    const start = session;
    await sharedRequest(user, "leave");
    if (session !== start) return;
    await persist((u) => {
      delete u.pair;
    });
    switchBook(false);
  },
  forget: async () => {
    if (
      !confirm(
        "Lepas koneksi yang gagal di perangkat ini? Akun kedua perlu undangan baru.",
      )
    )
      return;
    await persist((u) => {
      delete u.pair;
    });
    switchBook(true);
  },
};
function move(n) {
  const d = new Date(period + "-01T12:00");
  d.setMonth(d.getMonth() + n);
  period = day(d).slice(0, 7);
  render();
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  const {
    go: dest,
    do: command,
    edit,
    remove,
    asset,
    wallet,
    fund,
    space,
    reveal,
    value,
  } = el.dataset;
  if (!session) {
    if (reveal) {
      const input = $("[name=" + reveal + "]");
      input.type = input.type === "password" ? "text" : "password";
      el.innerHTML = icon(input.type === "password" ? "eye" : "off");
      el.setAttribute(
        "aria-label",
        input.type === "password"
          ? "Tampilkan kata sandi"
          : "Sembunyikan kata sandi",
      );
    }
    if (command === "toggleLogin" && !loginBusy) showLogin(!signup);
    return;
  }
  if (el.form && el.type === "submit") return;
  if (busy && command !== "logout") return;
  if (command === "logout") {
    lock();
    return;
  }
  if (space) {
    if (shared !== (space === "shared")) switchBook(space === "shared");
    return;
  }
  if (dest) {
    go(dest);
    return;
  }
  if (fund) {
    go("funds");
    $("#fund-" + fund).scrollIntoView({ block: "center" });
    return;
  }
  if (command) {
    run(actions[command]);
    return;
  }
  const b = active();
  if (edit) editor(b.rows.find((r) => r.id === edit));
  if (asset) assetEditor(b.assets.find((a) => a.id === asset));
  if (wallet) {
    const w = b.wallets.find((w) => w.id === wallet);
    walletEditor(w.fund, w);
  }
  if (value) {
    const field = $("[name=price]");
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    el.textContent = "Harga diterapkan";
  }
  if (remove)
    run(async () => {
      const id = el.dataset.id;
      if (
        remove === "wallets" &&
        (b.wallets.length === 1 ||
          b.rows.some((r) => r.wallet === id || r.to === id))
      )
        throw Error(
          "Simpan minimal satu platform. Platform yang masih memiliki riwayat tidak dapat dihapus.",
        );
      if (
        confirm(
          "Hapus dari buku " +
            (shared ? "bersama" : "pribadi") +
            " dan salinan Sheets?",
        )
      )
        await change((next) => {
          next[remove] = next[remove].filter((item) => item.id !== id);
        }, "Dihapus");
    });
});
let photoOwner, photoSpace;
$("#photo").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file || !session || session !== photoOwner || shared !== photoSpace)
    return;
  const current = session;
  photoOwner = null;
  e.target.value = "";
  let worker;
  let info = { category: "Belanja" };
  modal(
    "Membaca struk",
    "<p>Foto diproses di perangkat Anda. Periksa nominal sebelum menyimpan.</p>",
  );
  const task = uid();
  sheet.dataset.task = task;
  try {
    const root = new URL("./ocr/", location.href).href;
    worker = await Tesseract.createWorker("ind", 1, {
      workerPath: root + "worker.min.js",
      workerBlobURL: false,
      corePath: root + "tesseract-core-lstm.wasm.js",
      langPath: root.slice(0, -1),
    });
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 1900 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const { data } = await worker.recognize(canvas);
    info.title = data.text.trim().split("\n")[0].slice(0, 80);
    info.value = -readTotal(data.text);
  } catch {
    if (current === session) notify("Struk belum terbaca. Isi secara manual.");
  } finally {
    worker?.terminate();
    if (
      current === session &&
      sheet.open &&
      sheet.dataset.task === task &&
      $("#sheetTitle").textContent === "Membaca struk"
    ) {
      sheet.close();
      editor(info, true);
    }
  }
};
window.addEventListener("online", () => {
  sync();
  refresh();
});
setInterval(() => {
  if (!document.hidden && navigator.onLine && session && !busy) {
    if (shared) refresh();
    else if (user.mirror.sent !== user.mirror.revision) sync();
  }
}, 30000);
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => notify("Akses luring belum tersedia."));
try {
  showLogin(!hasAccount());
} catch {
  main.textContent =
    "Penyimpanan perangkat tidak tersedia. Coba buka Duwit di luar mode privat.";
}
