import {
  startGoogle,
  pendingGoogle,
  exchangeGoogle,
  googleCallback,
  clearGoogle,
} from "./google.js";
import { themes, paint, compressPhoto } from "./wallpaper.js";
import { money, day, amount, readTotal } from "./model.js";
import { escape as esc, icon, expense, income } from "./icons.js";
import {
  hasOpening,
  balances,
  validateLedger,
  monthly,
  walletName,
  addWallet,
  funds,
  uid,
} from "./ledger.js";
import {
  hasLegacy,
  hasAccount,
  oldAccount,
  isLocal,
  register,
  unlock,
  save,
  seal,
  address,
  recover,
  backup,
  unsealProfile,
  remember,
  forget,
  restore,
} from "./account.js";
import {
  connected,
  available,
  api,
  post,
  getRoom,
  invite,
  join,
} from "./connect.js";
import { serverURL } from "./config.js";
import { excel } from "./excel.js";
import {
  month,
  monthName,
  verifyForm,
  brand,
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
  loginBusy = false,
  busy = false,
  running = false,
  polling = false,
  warning = "",
  pairError = "",
  conflict,
  writing = Promise.resolve();
const active = () => (shared ? room?.ledger : user.personal);

const ready = () => connected(session) && user.version > 0;
function notify(msg) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 4500);
}
function issue(msg) {
  const target = $("#issue");
  if (target) target.textContent = msg;
  else if (sheet.open) alert(msg);
  else notify(msg);
}
function lock() {
  session = user = room = photoOwner = conflict = null;
  shared = hidden = busy = running = polling = false;
  warning = pairError = "";
  page = "home";
  period = month();
  sheet.close();
  sheet.replaceChildren();
  $("#photo").value = "";
  $("#toast").hidden = true;
  $("header").replaceChildren();
  $("nav").replaceChildren();
  showLogin("login");
}
async function logout() {
  const start = session;
  if (connected(start)) api(start, user.email, "logout").catch(() => {});
  localStorage.setItem("duwit.logout", uid());
  lock();
  try {
    await forget();
  } catch {
    notify("Sesi dinonaktifkan di perangkat ini.");
  }
}
async function keepLogin() {
  try {
    await remember(session);
  } catch {
    notify(
      "Perangkat tidak dapat mengingat sesi. Anda perlu masuk lagi saat membuka Duwit.",
    );
  }
}
async function enter(result, token) {
  session = result.session;
  user = result.data;
  if (token) {
    session.token = token;
    session.server = serverURL;
  }
  await keepLogin();
  render();
  window.scrollTo(0, 0);
  sync();
}
function formHandler(apply) {
  const form = $("#auth");
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (loginBusy) return;
    loginBusy = true;
    const button = form.querySelector(".primary");
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    $("#issue").textContent = "";
    try {
      await apply(Object.fromEntries(new FormData(form)));
    } catch (err) {
      issue(err.message);
    } finally {
      loginBusy = false;
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  };
}
async function chooseGoogle(button) {
  if (loginBusy) return;
  loginBusy = true;
  button.disabled = true;
  const feedback = $("#google-message");
  feedback.hidden = false;
  feedback.textContent = "Menghubungkan ke Google…";
  try {
    const url = await startGoogle(button.dataset.mode);
    showPendingGoogle(pendingGoogle());
    location.assign(url);
  } catch (e) {
    if (e.status === "email" || e.status === "googleSetup") {
      feedback.innerHTML = `Masuk dengan Google belum diaktifkan oleh pemilik Duwit. Gunakan email di bawah. <a href="https://github.com/adityamka/duwit/blob/main/server/GOOGLE.md" target="_blank" rel="noopener noreferrer">Panduan aktivasi</a>`;
    } else feedback.textContent = e.message;
  } finally {
    loginBusy = false;
    button.disabled = false;
  }
}
function googleUnlock({ email, token, snapshot }) {
  email = address(email);
  const local = isLocal(email);
  const create = !local && !snapshot;
  main.innerHTML = login(
    create ? "signup" : "login",
    hasLegacy(),
    false,
    true,
    email,
  );
  formHandler(async (f) => {
    let account;
    if (local) {
      account = await unlock(email, f.password);
      if (snapshot && snapshot.box.salt !== account.session.salt)
        throw Error(
          "Akun di perangkat ini berbeda. Masuk dengan email dan ekspor data lokal terlebih dahulu.",
        );
    } else if (snapshot) {
      account = await recover(email, f.password, snapshot);
    } else {
      if (f.repeat !== f.password) throw Error("Kedua kata sandi harus sama.");
      if (hasLegacy() && !f.claim)
        throw Error("Konfirmasi kepemilikan catatan lama.");
      account = await register({ ...f, email });
    }
    await enter(account, token);
  });
}
function showPendingGoogle(pending) {
  main.innerHTML = `<section class="login">${brand}<h1>Lanjutkan dari Google</h1>
 <p>Jika Google terbuka di Safari terpisah, masukkan kode penghubung dari jendela tersebut.</p>
 <form id="auth" class="card">
 <label>Kode penghubung<input name="ticket" autocapitalize="off" spellcheck="false" required minlength="12" maxlength="12" placeholder="12 karakter"></label>
 <p id="issue" role="alert"></p><button class="primary">Lanjutkan</button></form>
 ${action(pending.mode, "Kembali", "link")}</section>`;
  formHandler(async (f) => {
    const result = await exchangeGoogle({
      state: pending.state,
      ticket: f.ticket.trim().toLowerCase(),
    });
    googleUnlock(result);
  });
}
function showHandoff({ state, code }) {
  main.innerHTML = `<section class="login">${brand}<h1>Kembali ke Duwit</h1>
 <p>Gunakan langkah ini hanya jika Anda sendiri baru memilih Google dari aplikasi Duwit di perangkat ini.</p>
 <form id="auth" class="card">
 <p id="issue" role="alert"></p><button class="primary">Buat kode penghubung</button></form>
 ${action("login", "Batal", "link")}</section>`;
  formHandler(async () => {
    const { ticket } = await post("googleHandoff", { state, code });
    $("#auth").innerHTML =
      `<label>Kode penghubung<input readonly value="${esc(ticket)}"></label><p>Kembali ke ikon Duwit dan masukkan kode ini dalam 2 menit. Jangan kirim kode kepada siapa pun.</p>`;
  });
}
async function handleGoogle(callback) {
  const pending = pendingGoogle();
  if (callback.error || !callback.code) {
    clearGoogle();
    showLogin(pending?.mode || "login");
    issue("Proses Google dibatalkan. Coba lagi atau gunakan email.");
    return;
  }
  if (!pending) return showHandoff(callback);
  if (callback.state !== pending.state) {
    showLogin("login");
    issue("Sesi Google tidak cocok. Mulai kembali dari Duwit.");
    return;
  }
  main.innerHTML = `<section class="login">${brand}<h1>Memeriksa akun Google…</h1></section>`;
  try {
    googleUnlock(await exchangeGoogle(callback));
  } catch (err) {
    showLogin(pending.mode);
    issue(err.message);
  }
}

function showLogin(mode) {
  clearGoogle();
  $("header").hidden = $("nav").hidden = true;
  main.innerHTML = login(mode, hasLegacy(), oldAccount(), available);
  window.scrollTo(0, 0);
  formHandler(async (fields) => {
    const email = (fields.email = address(fields.email));
    fields.previous = mode === "migrate";
    if (mode === "signup" && fields.repeat !== fields.password)
      throw Error("Kedua kata sandi harus sama.");
    if (mode === "signup" && hasLegacy() && !fields.claim)
      throw Error("Konfirmasi pemindahan catatan lama terlebih dahulu.");
    const local = isLocal(email);
    if (
      mode === "signup" &&
      (fields.password.trim().length < 10 || fields.name.trim().length < 2)
    )
      throw Error(
        "Nama minimal 2 karakter dan kata sandi minimal 10 karakter.",
      );
    if (mode !== "login" && local)
      throw Error("Email sudah dipakai di perangkat ini. Pilih Masuk.");
    if (mode === "login" && (local || !available)) {
      const result = await unlock(email, fields.password);
      if (!available || !navigator.onLine) return enter(result);
      try {
        return await loginCode(mode, fields, result);
      } catch (e) {
        if (
          confirm(
            e.message +
              " Buka catatan di perangkat ini dan verifikasi email nanti?",
          )
        )
          return enter(result);
        throw e;
      }
    }
    if (!available) return enter(await register(fields));
    return loginCode(mode, fields);
  });
}
async function loginCode(mode, fields, existing) {
  const { email, password } = fields;
  let { challenge } = await post("request", { email });
  main.innerHTML = `<section class="login">${brand}<img class="art" src="./art.svg" alt=""><h1>Periksa email Anda</h1><form id="auth" class="card">${verifyForm(email)}<p id="issue" role="alert"></p><button class="primary">Verifikasi dan masuk</button></form>${action(mode, "Kembali", "link")}</section>`;
  window.scrollTo(0, 0);
  const retry = document.createElement("button");
  retry.className = "link";
  retry.textContent = "Kirim ulang kode";
  retry.onclick = async () => {
    if (loginBusy) return;
    loginBusy = true;
    retry.disabled = true;
    try {
      challenge = (await post("request", { email })).challenge;
      $("#auth [name=code]").value = "";
      $("#issue").textContent = "";
      notify("Kode baru dikirim.");
    } catch (e) {
      issue(e.message);
    } finally {
      loginBusy = false;
      retry.disabled = false;
    }
  };
  $("#auth").after(retry);
  formHandler(async ({ code }) => {
    const { token, snapshot } = await post("verify", {
      email,
      challenge,
      code,
    });
    if (existing) {
      if (snapshot && snapshot.box.salt !== existing.session.salt)
        throw Error(
          "Email ini terhubung dengan akun berbeda. Catatan lokal tetap aman.",
        );
      return enter(existing, token);
    }
    if (mode === "login") {
      if (!snapshot)
        throw Error(
          "Email belum memiliki catatan daring. Kembali dan pilih Daftar atau verifikasi dari perangkat asal.",
        );
      return enter(await recover(email, password, snapshot), token);
    }
    if (snapshot)
      throw Error("Email sudah terdaftar. Kembali dan pilih Masuk.");
    await enter(await register(fields), token);
  });
}
async function verifyLocal() {
  const start = session,
    email = user.email;
  const { challenge } = await post("request", { email });
  if (start !== session) return;
  modal(
    "Verifikasi email",
    verifyForm(email),
    async ({ code }) => {
      const { token, snapshot } = await post("verify", {
        email,
        challenge,
        code,
      });
      if (start !== session) return;
      if (snapshot && snapshot.box.salt !== start.salt)
        throw Error(
          "Alamat ini sudah terhubung ke akun lain. Tidak ada data yang ditimpa.",
        );
      start.token = token;
      start.server = serverURL;
      await keepLogin();
      sheet.close();
      render();
      sync();
    },
    "Verifikasi dan sinkronkan",
  );
}
window.addEventListener("storage", (e) => {
  if (!session) return;
  if (!e.key || e.key === "duwit.logout") lock();
  else if (e.key === session.id) {
    lock();
    notify("Akun diperbarui di tab lain. Buka ulang Duwit.");
  }
});
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle(
    "obscure",
    document.hidden && !!session,
  );
  if (document.hidden || !session || sheet.open || busy) return;
  if (page === "home") render();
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
    main.innerHTML = sharedStart(ready(), available, polling, pairError);
    return;
  }
  $("nav").innerHTML = nav(page);
  const ribbon = shared
    ? `<div class="ribbon split"><span>${icon("users")}Bersama · ${room.paired ? "2 akun" : "1 akun"}</span>${!room.paired ? action("invite", "Undang", "link", "plus") + '<button aria-label="Segarkan" data-do="refresh">' + icon("refresh") + "</button>" : action("refresh", "Segarkan", "link", "refresh")}</div>`
    : "";
  const view = {
    home: () => home(b, hidden, shared),
    funds: () => fundPage(b),
    account: () =>
      accountPage(user, room, shared, connected(session), available),
    chart: () => reports(b, period),
    history: () =>
      `<div class="split"><h1>Riwayat</h1>${action("new", "Catat", "link", "plus")}</div><input id="search" type="search" aria-label="Cari transaksi" placeholder="Cari nama, kategori, atau platform"><div id="found">${entries(b, b.rows)}</div>`,
  };
  main.innerHTML = ribbon + view[page]();
  if (page === "home") paint($(".hero"), b.wallpaper);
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
  pairError = "";
  hidden = false;
  period = month();
  go("home");
  if (shared) refresh(true);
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
  if (!sheet.open) {
    const afterInvite = !!$("#invite");
    sheet.replaceChildren();
    if (afterInvite) refresh(true);
  }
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
// Serialize local writes. Network responses may arrive while a later change
// is being saved, so only acknowledge the exact revision that was uploaded.
function persist(update, guard = () => true) {
  const start = session;
  const write = async () => {
    if (session !== start) return;
    const copy = structuredClone(user);
    if (update(copy) === false) return;
    await save(start, copy, () => session === start && guard());
    if (session === start) user = copy;
  };
  const next = writing.then(write);
  writing = next.catch(() => {});
  return next;
}
async function change(edit, message = "Tersimpan") {
  const b = structuredClone(active()),
    start = session;
  edit(b);
  b.rows.sort((x, y) => y.date.localeCompare(x.date));
  validateLedger(b);
  if (shared) {
    const box = await seal(room.key, room.id, b);
    try {
      const { version } = await api(start, user.email, "sharedWrite", {
        room: room.id,
        version: room.version,
        box,
      });
      if (session !== start) return;
      room = { ...room, version, ledger: b };
    } catch (err) {
      if (err.status === "conflict")
        throw Error(
          "Buku telah diperbarui pasangan. Tutup formulir, ketuk Segarkan, lalu coba lagi.",
        );
      throw err;
    }
  } else {
    await persist((u) => {
      u.personal = b;
      u.dirty = true;
      u.edit = uid();
    });
  }
  if (start !== session) return;
  sheet.close();
  render();
  notify(message);
  if (!shared) sync();
}
function status() {
  if (!session) return;
  const el = $("#status");
  if (!el) return;
  el.textContent =
    warning ||
    (!available
      ? "Hanya di perangkat ini. Sinkronisasi email menunggu aktivasi pemilik Duwit."
      : !connected(session)
        ? "Hanya di perangkat ini. Verifikasi email untuk memakai perangkat lain."
        : running
          ? "Menyinkronkan…"
          : user.dirty
            ? "Perubahan tersimpan di perangkat dan menunggu sinkronisasi."
            : "Tersinkron dengan akun email Anda.");
  if ($("#resolve")) $("#resolve").hidden = !conflict;
}
async function sync() {
  if (!connected(session) || running || conflict) return;
  const start = session,
    before = user;
  running = true;
  status();
  try {
    if (before.dirty) {
      const box = await backup(start, before);
      const { version } = await api(start, before.email, "push", {
        version: before.version,
        box,
      });
      if (session !== start) return;
      await persist((u) => {
        u.version = version;
        u.dirty = u.edit !== before.edit;
      });
    } else {
      const { snapshot } = await api(start, before.email, "pull", {
        version: before.version,
      });
      if (session !== start) return;
      if (snapshot) {
        const updated = await unsealProfile(start, snapshot);
        if (
          session !== start ||
          user !== before ||
          sheet.open ||
          (busy && !$("#status"))
        )
          return;
        await persist(
          (u) => {
            if (user !== before || sheet.open) return false;
            Object.assign(u, updated);
          },
          () => !sheet.open,
        );
        if (
          session === start &&
          !shared &&
          !sheet.open &&
          user.version === snapshot.version
        )
          render();
      }
    }
    if (session === start) warning = "";
  } catch (err) {
    if (session !== start) return;
    warning = err.message;
    if (err.status === "auth") {
      start.token = null;
      await keepLogin();
      if (session === start) {
        room = null;
        switchBook(false);
        go("account");
      }
    }
    if (err.status === "conflict") {
      conflict = true;
      warning =
        "Versi perangkat dan versi daring berbeda. Pilih versi yang ingin disimpan.";
      notify("Sinkronisasi terhenti. Tinjau versi di Akun.");
    }
  } finally {
    if (session === start) {
      running = false;
      status();
      if (shared && before.version === 0 && ready() && !room) refresh(true);
      if (user.dirty && before.edit !== user.edit && !conflict) sync();
    }
  }
}
async function review() {
  const start = session;
  const { snapshot } = await api(start, user.email, "pull");
  const remote = await unsealProfile(start, snapshot);
  if (start !== session) return;
  const info = (b) =>
    b.rows.length + " transaksi · " + money(balances(b).total);
  modal(
    "Tinjau dua versi",
    `<p>Perubahan dari dua perangkat tidak digabung otomatis. Unduh kedua versi dahulu agar catatan yang berbeda tetap tersedia.</p>
 <h3>Di perangkat ini</h3><p>${info(user.personal)}</p>${action("excel", "Ekspor versi perangkat", "secondary", "file")}
 <h3>Di akun daring</h3><p>${info(remote.personal)}</p><button class="secondary" id="cloudExcel" type="button">Ekspor versi daring</button>
 <label>Versi yang dipertahankan<select required name="choice"><option value="">Pilih satu</option><option value="cloud">Daring</option><option value="device">Perangkat ini</option></select></label>`,
    async ({ choice }) => {
      if (!confirm("Ganti isi versi lainnya dengan versi pilihan Anda?"))
        return;
      await persist((u) => {
        if (choice === "cloud") Object.assign(u, remote);
        else u.version = snapshot.version;
      });
      conflict = false;
      warning = "";
      sheet.close();
      render();
      sync();
    },
    "Gunakan versi pilihan",
  );
  $("#cloudExcel").onclick = () =>
    run(() => exportBook(remote.personal, false));
}
async function refresh(manual = false) {
  if (!shared || !ready() || sheet.open || polling || (!manual && busy)) return;
  const start = session,
    previous = room;
  polling = true;
  pairError = "";
  if (!previous) render();
  try {
    const result = await getRoom(start, user.email, previous);
    if (start !== session || !shared || room !== previous || sheet.open) return;
    room = result;
    if (
      !previous ||
      previous.version !== room?.version ||
      previous.paired !== room?.paired
    )
      render();
    else if (manual) notify("Buku bersama sudah terbaru.");
  } catch (err) {
    if (start === session && shared && room === previous && !sheet.open) {
      if (err.status === "auth") {
        start.token = null;
        await keepLogin();
      }
      room = null;
      pairError = err.message;
    }
  } finally {
    if (start === session) {
      polling = false;
      if (shared && !room && !sheet.open) render();
    }
  }
}
function requireOnline() {
  if (ready()) return true;
  modal(
    "Aktifkan Duwit Bersama",
    available
      ? "<p>Verifikasi email dan tunggu sampai akun tersinkron sebelum menggunakan undangan.</p>" +
          action("account", "Buka Akun", "primary")
      : '<p>Layanan email belum aktif. Pemilik Duwit perlu memasang Apps Script satu kali agar dua perangkat bisa terhubung.</p><a class="link" href="https://github.com/adityamka/duwit/blob/main/server/README.md" target="_blank" rel="noopener noreferrer">Panduan pemilik Duwit ↗</a>',
  );
  return false;
}
function invitePartner() {
  if (!requireOnline()) return;
  modal(
    "Buat undangan",
    `<p>Masukkan email pengguna Duwit yang ingin Anda jadikan pengelola. Anda berdua bisa melihat dan mengedit seluruh isi buku bersama.</p>
 <label>Email penerima<input name="target" type="email" autocapitalize="none" autocomplete="off" required placeholder="nama@contoh.com"></label>
 <small>Kode baru menggantikan undangan sebelumnya.</small>`,
    async (f) => {
      const start = session;
      const code = await invite(start, user.email, address(f.target), room);
      if (start !== session) return;
      modal(
        "Undangan siap",
        `<p>Bagikan kode ini secara pribadi kepada <strong>${esc(f.target)}</strong>. Berlaku satu kali selama 15 menit.</p>
 <label>Kode undangan<textarea id="invite" readonly rows="5">${code}</textarea></label>
 ${action("copy", "Salin kode", "primary")}
 <p>Penerima membuka Duwit Bersama → Saya punya undangan, lalu menempelkan kode.</p>`,
      );
    },
    "Buat kode",
  );
}
function joinBook() {
  if (!requireOnline()) return;
  modal(
    "Saya punya undangan",
    '<p>Gunakan kode yang ditujukan untuk email Anda. Kedua pengelola bisa mengubah isi buku bersama.</p><label>Kode undangan<textarea name="code" rows="4" placeholder="DW3.…" autocapitalize="off" spellcheck="false" required></textarea></label>',
    async (f) => {
      const start = session;
      await join(start, user.email, f.code);
      if (start !== session) return;
      sheet.close();
      await refresh(true);
      if (room) notify("Berhasil bergabung");
    },
    "Gabung",
  );
}
async function exportBook(book, both) {
  const file = excel(book, both);
  // Standalone iOS apps can save to Files directly from the system share sheet.
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  download(file.name, file.type, file);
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
  `<p class="scope">${icon(shared ? "users" : "lock")}${shared ? "Duwit Bersama" : "Duwit Pribadi"} · ${esc(user.name)}</p>`;
function editor(
  item = {},
  scan = false,
  transfer = !!item.to,
  incoming = false,
) {
  const opening = item.category === "Saldo awal";
  if (opening && !item.id && hasOpening(active()))
    throw Error("Saldo awal sudah ada. Ubah jumlahnya di Riwayat.");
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
  const positive = incoming || item.value > 0 || opening;
  const target = b.wallets.find(
    (w) => w.id !== (item.wallet || b.wallets[0].id),
  );
  modal(
    transfer
      ? "Pindah dana"
      : opening
        ? item.id
          ? "Ubah saldo awal"
          : "Saldo awal"
        : (item.id ? "Ubah " : "Catat ") +
          (positive ? "Pemasukan" : "Pengeluaran"),
    scope() +
      (scan
        ? "<p>Periksa hasil pembacaan struk dan lengkapi data yang kosong.</p>"
        : "") +
      (transfer
        ? "<p>Perpindahan antarplatform tidak mengubah total uang dan tidak dihitung sebagai pengeluaran.</p>"
        : opening
          ? "<p>Saldo awal tidak dihitung sebagai pemasukan. Ubah jumlahnya kapan saja di Riwayat.</p>"
          : "") +
      field("value", "Nominal (Rp)", Math.abs(item.value) || "") +
      `<label>${transfer ? "Dari platform" : positive ? "Simpan di" : "Sumber dana"}<select name="wallet">${walletOptions(item.wallet)}</select></label>
 ${transfer ? `<label>Ke platform<select name="to">${walletOptions(item.to || target?.id)}</select></label>` : ""}
 ${opening ? "" : `<label>Keterangan<input name="title" maxlength="100" value="${esc(item.title || "")}" placeholder="${transfer ? "Misalnya, menabung" : positive ? "Misalnya, gaji bulanan" : "Misalnya, makan siang"}"></label>`}
 ${transfer || opening ? "" : `<label>Kategori<select name="category">${options(positive ? income : expense, item.category)}</select></label>`}
 <label>Tanggal<input name="date" type="date" required max="${day()}" value="${item.date || day()}"></label>
 ${item.member ? "<p>Dicatat oleh " + esc(item.member) + "</p>" : ""}${opening ? "" : removeBtn("rows", item.id)}`,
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
        title: opening ? "Saldo awal" : f.title.trim(),
        member: item.member || user.name,
        category: transfer
          ? "Pindah dana"
          : opening
            ? "Saldo awal"
            : f.category,
        value: positive ? n : -n,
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
 ${action("walletTransfer", "Pindah dana dari sini", "secondary", "switch")}
 ${removeBtn("wallets", item.id)}`
        : ""),
    async (f) =>
      change((l) => addWallet(l, { id: item.id || uid(), fund, name: f.name })),
  );
  sheet.dataset.wallet = item.id || "";
}
function wallpaperEditor() {
  const original = active().wallpaper || "default";
  let selected = original;
  modal(
    "Wallpaper kartu saldo",
    `<p>${shared ? "Wallpaper Duwit Bersama terlihat oleh kedua pengelola." : "Wallpaper ini hanya terlihat di Duwit Pribadi Anda."}</p>
  <div class="hero wall-preview ${shared ? "together" : ""}"><div>Total kekayaan ${shared ? "bersama" : "pribadi"}</div><strong>${hidden ? "••••••" : money(balances(active()).total)}</strong></div>
  <div class="wall-options">${Object.entries(themes)
    .map(
      ([key, label]) =>
        `<button type="button" data-theme="${key}"><span class="wall-tile ${shared ? "together" : ""}">${icon("check")}</span>${label}</button>`,
    )
    .join("")}</div>
  <input type="file" hidden id="background-photo" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif">
  <button type="button" id="choose-photo" class="secondary">${icon("picture")}Pilih foto dari galeri</button>
  <small>Foto dipotong di bagian tengah. Pilih Bawaan untuk menghapus wallpaper.</small>`,
    async () => {
      if (selected === original) return sheet.close();
      await change((book) => {
        if (selected === "default") delete book.wallpaper;
        else book.wallpaper = selected;
      }, "Wallpaper disimpan");
    },
    "Simpan wallpaper",
  );
  const input = $("#background-photo"),
    save = $("#sheet .submit"),
    choose = $("#choose-photo");
  const options = Array.from(sheet.querySelectorAll("[data-theme]"));
  function preview(value) {
    selected = value;
    paint($(".wall-preview"), selected);
    for (const el of options)
      el.setAttribute("aria-pressed", String(el.dataset.theme === value));
    choose.setAttribute("aria-pressed", String(!Object.hasOwn(themes, value)));
  }
  for (const el of options) {
    paint(el.firstElementChild, el.dataset.theme);
    el.onclick = () => {
      $("#issue").textContent = "";
      preview(el.dataset.theme);
    };
  }
  preview(original);
  choose.onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    input.value = "";
    for (const el of [...options, choose, save]) el.disabled = true;
    $("#issue").textContent = "";
    try {
      const data = await compressPhoto(file);
      if (input.isConnected) preview(data);
    } catch (e) {
      if (input.isConnected) issue(e.message);
    } finally {
      for (const el of [...options, choose, save]) el.disabled = false;
    }
  };
}

function assetEditor(item = {}) {
  modal(
    item.id ? "Ubah aset" : "Tambah aset",
    scope() +
      `
 <label>Nama barang<input name="name" maxlength="100" required placeholder="Misalnya, iPhone 13 128GB bekas" value="${esc(item.name || "")}"></label>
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
  $("#sheet form").oninput = () => {
    const v = amount($("[name=qty]").value) * amount($("[name=price]").value);
    $("#valuation").textContent = v && Number.isSafeInteger(v) ? money(v) : "—";
  };
  $("[name=qty]").dispatchEvent(new Event("input", { bubbles: true }));
}
function download(name, type, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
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
  wallpaper: wallpaperEditor,
  eye: () => {
    hidden = !hidden;
    render();
  },
  logout,
  new: () =>
    modal(
      "Catat transaksi",
      action("expense", "Catat Pengeluaran", "primary", "up") +
        action("income", "Catat Pemasukan", "secondary", "down"),
    ),
  expense: () => editor(),
  income: () => editor({}, false, false, true),
  opening: () => editor({ category: "Saldo awal" }),
  transfer: () => editor({}, false, true),
  walletTransfer: () => editor({ wallet: sheet.dataset.wallet }, false, true),
  hot: () => walletEditor("hot"),
  cold: () => walletEditor("cold"),
  asset: () => assetEditor(),

  photo: () => {
    photoOwner = session;
    photoSpace = shared;
    $("#photo").click();
  },
  prev: () => move(-1),
  next: () => move(1),
  excel: () => exportBook(active(), shared),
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
  sync,
  verify: verifyLocal,
  resolve: review,
  account: () => {
    sheet.close();
    switchBook(false);
    go("account");
  },
  join: joinBook,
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
  cancel: async () => {
    await api(session, user.email, "cancel", { room: room.id });
    notify("Undangan dibatalkan");
  },
  leave: async () => {
    if (
      !confirm(
        "Keluar dari buku bersama? Pengelola lain tetap memiliki akses. Anda perlu undangan baru untuk kembali.",
      )
    )
      return;
    const start = session;
    await api(start, user.email, "leave", { room: room.id });
    if (start === session) switchBook(false);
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
  } = el.dataset;
  if (!session) {
    if (command === "google") return chooseGoogle(el);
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
    if (["signup", "login", "migrate"].includes(command) && !loginBusy)
      showLogin(command);
    return;
  }
  if (el.form && el.type === "submit") return;
  if (busy) return;
  if (space) {
    if (shared !== (space === "shared")) switchBook(space === "shared");
    return;
  }
  if (dest) {
    if (shared && !room) switchBook(false);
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
      if (confirm("Hapus dari buku " + (shared ? "bersama" : "pribadi") + "?"))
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
    if (!shared || user.dirty) sync();
  }
}, 30000);
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => notify("Akses luring belum tersedia."));
async function boot() {
  const launch = $("#launch");
  try {
    const callback = googleCallback();
    if (callback) return handleGoogle(callback);
    const recent = await restore().catch(() => null);
    if (recent) {
      session = recent.session;
      user = recent.data;
      render();
      sync();
    } else if (pendingGoogle()) showPendingGoogle(pendingGoogle());
    else
      showLogin(hasAccount() ? "login" : oldAccount() ? "migrate" : "signup");
  } catch {
    main.textContent =
      "Penyimpanan perangkat tidak tersedia. Buka Duwit di luar mode privat.";
  } finally {
    const delay = matchMedia("(prefers-reduced-motion:reduce)").matches
      ? 0
      : Math.max(0, 980 - performance.now());
    setTimeout(() => {
      launch.classList.add("done");
      setTimeout(() => launch.remove(), 240);
    }, delay);
  }
}
boot();
