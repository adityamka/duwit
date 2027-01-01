import { money, day, amount, readTotal, csv } from "./model.js";
const $ = (s) => document.querySelector(s);
const paths = {
  home: "M3 10 12 3l9 7v10h-6v-7H9v7H3Z",
  history: "M3 4v6h6 M3 10a9 9 0 1 1 1 7 M12 7v5l4 2",
  chart: "M10 3a9 9 0 1 0 11 11H10Z M14 3v7h7a8 8 0 0 0-7-7Z",
  settings:
    "M19 10V7H5a2 2 0 0 1 0-4h12v4M3 5v13a2 2 0 0 0 2 2h14v-4m2-6h-5a3 3 0 0 0 0 6h5zM16 13h.01",
  cloud: "M7 19h11a4 4 0 0 0 0-8 7 7 0 0 0-14-1 5 5 0 0 0 3 9Z",
  eye: "M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  plus: "M12 4v16M4 12h16",
  camera: "M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  down: "M5 19 19 5M5 8v11h11",
  up: "M5 19 19 5M8 5h11v11",
  target:
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1",
  next: "m9 6 6 6-6 6",
  back: "m15 6-6 6 6 6",
  close: "M5 5l14 14M19 5 5 19",
  food: "M4 3v6a4 4 0 0 0 8 0V3M8 3v18M20 3v18M20 3q-5 3-4 10h4",
  bag: "M4 8h16l1 13H3ZM8 10V6a4 4 0 0 1 8 0v4",
  car: "M3 17V10l3-6h12l3 6v7ZM3 10h18M6 14h1m10 0h1M5 17v3m14-3v3",
  bolt: "M14 2 4 14h7l-1 8 10-12h-7Z",
  file: "M5 3h10l4 4v14H5ZM9 11h6M9 15h6",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  paths[k] +
  '"/></svg>';
const expense = [
    "Makanan",
    "Transportasi",
    "Belanja",
    "Tagihan",
    "Kesehatan",
    "Hiburan",
    "Pendidikan",
    "Lainnya",
  ],
  income = ["Gaji", "Usaha", "Bonus", "Saldo awal", "Lain-lain"];
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const uid = () => crypto.randomUUID();
const dateName = (s, opts) =>
  new Date(s + "T12:00:00").toLocaleDateString("id-ID", opts);
const month = () => day().slice(0, 7);
const monthName = (s) =>
  dateName(s + "-01", { month: "long", year: "numeric" });
const num = (rows, positive) =>
  rows.reduce(
    (n, r) => n + (r.value > 0 === positive ? Math.abs(r.value) : 0),
    0,
  );
const store = "duwit.book.v1",
  sheet = $("#sheet"),
  main = $("#main");
let book,
  page = "home",
  period = month(),
  hidden = false,
  timer,
  running = false,
  warning = "",
  saved;
try {
  saved = localStorage.getItem(store);
  book = saved
    ? JSON.parse(saved)
    : { book: uid(), revision: 0, members: ["Saya"], rows: [], budgets: {} };
  if (!Array.isArray(book.rows) || !book.book || !book.members) throw Error();
} catch (e) {
  main.textContent =
    "Data tidak dapat dibuka. Jangan hapus data Safari. Coba buka lagi.";
  throw e;
}
function notify(msg) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 3600);
}
function change(fn) {
  try {
    if (saved !== localStorage.getItem(store))
      throw Error("Data berubah di tab lain. Muat ulang halaman ini.");
    const b = structuredClone(book);
    fn(b);
    b.revision++;
    b.rows.sort((a, b) => b.date.localeCompare(a.date));
    const text = JSON.stringify(b);
    localStorage.setItem(store, text);
    saved = text;
    book = b;
  } catch (e) {
    alert(
      e.message.startsWith("Data berubah")
        ? e.message
        : "Data belum tersimpan. Periksa ruang penyimpanan.",
    );
    return false;
  }
  sheet.close();
  warning = "";
  render();
  sync();
  return true;
}
const total = () => book.rows.reduce((n, r) => n + r.value, 0);
const entries = (rows) =>
  rows.length
    ? '<div class="card entries">' +
      rows
        .map((r) => {
          const i = expense.indexOf(r.category);
          const type =
            ["food", "car", "bag", "bolt"][i] ||
            (r.value > 0 ? "down" : "file");
          const c =
            ["#bf6708", "#326db1", "#b84476", "#7454b0"][i] || "#0a775c";
          return (
            '<button class="entry" data-edit="' +
            escape(r.id) +
            '"><span class="symbol" style="color:' +
            c +
            ";background:" +
            c +
            '16">' +
            icon(type) +
            "</span><span>" +
            escape(r.title || r.category) +
            "<small>" +
            escape(r.member) +
            " · " +
            dateName(r.date, {
              day: "numeric",
              month: "short",
              year: "2-digit",
            }) +
            '</small></span><b class="' +
            (r.value > 0 ? "in" : "") +
            '">' +
            (hidden && page === "home"
              ? "•••••"
              : (r.value > 0 ? "+" : "−") + money(Math.abs(r.value))) +
            "</b></button>"
          );
        })
        .join("") +
      "</div>"
    : '<div class="card empty"><span class="symbol">' +
      icon("settings") +
      '</span><h3>Belum ada transaksi</h3><p>Catat pengeluaran hari ini atau masukkan<br>saldo yang sudah Anda miliki.</p><button class="link" data-do="opening">Tambah saldo awal</button></div>';
const add = '<button data-do="new">' + icon("plus") + "Catat</button>";
const row = (title, value) =>
  '<div class="item"><span>' +
  escape(title) +
  "</span><b>" +
  escape(value) +
  "</b></div>";
function home() {
  const rows = book.rows.filter((r) => r.date.startsWith(month())),
    spent = num(rows, false),
    limit = book.budgets[month()];
  const display = (n) => (hidden ? "••••••" : money(n));
  return (
    '<section class="hero"><div class="split">Saldo keluarga<button aria-label="Tampilkan atau sembunyikan saldo" data-do="eye">' +
    icon("eye") +
    "</button></div><h1>" +
    display(total()) +
    '</h1><div class="period">' +
    monthName(month()) +
    '</div><div class="money"><div><span class="row">' +
    icon("down") +
    "Pemasukan</span><b>" +
    display(num(rows, true)) +
    '</b></div><div><span class="row">' +
    icon("up") +
    "Pengeluaran</span><b>" +
    display(spent) +
    "</b></div></div></section>" +
    '<div class="action">' +
    add +
    '<button data-do="photo">' +
    icon("camera") +
    "Foto struk</button></div>" +
    '<button class="card budget" data-do="budget"><div class="split"><div class="row">' +
    icon("target") +
    "Anggaran bulan ini</div>" +
    icon("next") +
    "</div>" +
    (limit
      ? '<progress class="' +
        (spent >= limit * 0.8 ? "warn" : "") +
        '" max="' +
        limit +
        '" value="' +
        Math.min(limit, spent) +
        '"></progress><small>' +
        (spent > limit ? "Melebihi " : "Sisa ") +
        display(Math.abs(limit - spent)) +
        " dari " +
        display(limit) +
        " · " +
        Math.floor((100 * spent) / limit) +
        "%</small>"
      : "<small>Atur batas pengeluaran keluarga</small>") +
    "</button>" +
    '<div class="heading"><h2>Transaksi terbaru</h2><button data-go="history">Semua ' +
    icon("next") +
    "</button></div>" +
    entries(book.rows.slice(0, 5))
  );
}
function reports() {
  const rows = book.rows.filter((r) => r.date.startsWith(period)),
    a = num(rows, true),
    b = num(rows, false);
  return (
    '<h1>Laporan</h1><div class="split"><button data-do="prev" aria-label="Sebelumnya">' +
    icon("back") +
    "</button><h2>" +
    monthName(period) +
    '</h2><button data-do="next" aria-label="Selanjutnya" ' +
    (period >= month() ? "disabled" : "") +
    ">" +
    icon("next") +
    '</button></div><div class="card entries">' +
    row("Pemasukan", money(a)) +
    row("Pengeluaran", money(b)) +
    row("Selisih", money(a - b)) +
    '</div><div class="card"><h2>Pengeluaran</h2>' +
    (b
      ? expense
          .map((k) => [
            k,
            num(
              rows.filter((r) => r.category === k),
              false,
            ),
          ])
          .sort((a, b) => b[1] - a[1])
          .filter((p) => p[1])
          .map(
            ([k, n]) =>
              row(k, money(n)) +
              '<progress max="' +
              b +
              '" value="' +
              n +
              '"></progress>',
          )
          .join("")
      : "<p>Belum ada pengeluaran.</p>") +
    '</div><div class="card stack"><h2>Per anggota</h2>' +
    book.members
      .map((m) => {
        const items = rows.filter((r) => r.member === m);
        return (
          "<div><b>" +
          escape(m) +
          "</b><p>Masuk " +
          money(num(items, true)) +
          " · Keluar " +
          money(num(items, false)) +
          "</p></div>"
        );
      })
      .join("") +
    "</div>"
  );
}
function settings() {
  return (
    '<h1>Dompet</h1><section class="card stack"><h2>Google Sheets</h2><p id="status"></p>' +
    (book.url
      ? '<button class="primary" data-do="sync">Sinkronkan sekarang</button><button class="danger" data-do="disconnect">Putuskan koneksi</button>'
      : '<button class="primary" data-do="connect">Hubungkan spreadsheet</button>') +
    "<p>Transaksi tersimpan di perangkat ini. Sinkronisasi satu arah akan memperbarui tab Transaksi. Gunakan satu perangkat saja.</p></section>" +
    '<section class="card stack"><h2>Keluarga</h2><p>' +
    book.members.map(escape).join(" · ") +
    '</p><button class="secondary" data-do="member">Tambah anggota</button><p>Pilih nama saat mencatat di perangkat ini.</p></section>' +
    '<section class="card stack"><h2>Data dan pengingat</h2><button class="secondary" data-do="csv">Unduh transaksi CSV</button><button class="secondary" data-do="reminder">Buat pengingat kalender</button><p>Unduh cadangan sebelum menghapus aplikasi atau data Safari. Simpan file hanya di tempat pribadi.</p></section>'
  );
}
function render() {
  $("nav").innerHTML = Object.entries({
    home: "Beranda",
    history: "Riwayat",
    chart: "Laporan",
    settings: "Dompet",
  })
    .map(
      ([k, v]) =>
        '<button data-go="' +
        k +
        '" ' +
        (page === k ? 'aria-current="page"' : "") +
        ">" +
        icon(k) +
        v +
        "</button>",
    )
    .join("");
  main.innerHTML =
    page === "home"
      ? home()
      : page === "chart"
        ? reports()
        : page === "settings"
          ? settings()
          : '<div class="split"><h1>Riwayat</h1>' +
            add +
            '</div><input id="search" type="search" placeholder="Cari transaksi, kategori, atau anggota"><div id="found">' +
            entries(book.rows) +
            "</div>";
  if ($("#search"))
    $("#search").oninput = (e) => {
      let q = e.target.value.trim().toLowerCase();
      const matches = book.rows.filter((r) =>
        [r.title, r.member, r.category, r.value, r.date]
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
      $("#found").innerHTML =
        q && !matches.length
          ? "<p>Transaksi tidak ditemukan.</p>"
          : entries(matches);
    };
  status();
}
function modal(title, fields, apply, label = "Simpan") {
  sheet.innerHTML =
    '<div class="split"><h2 id="sheetTitle">' +
    title +
    '</h2><button aria-label="Tutup" data-do="close">' +
    icon("close") +
    "</button></div><form>" +
    fields +
    (apply
      ? '<p id="issue" role="alert"></p><button class="primary">' +
        label +
        "</button>"
      : "") +
    "</form>";
  sheet.showModal();
  sheet.scrollTop = 0;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    if (apply) apply(Object.fromEntries(new FormData(e.target)));
  };
}
const options = (values, active) =>
  values
    .map(
      (v) =>
        "<option " +
        (v === active ? "selected" : "") +
        ">" +
        escape(v) +
        "</option>",
    )
    .join("");
function editor(item = {}, scan = false) {
  const plus = item.value > 0 || item.category === "Saldo awal";
  modal(
    item.id ? "Ubah transaksi" : "Catat transaksi",
    (scan
      ? "<p>Periksa hasil pembacaan struk. Isi bagian yang belum terbaca.</p>"
      : "") +
      '<div class="segment"><label><input type="radio" name="kind" value="out" ' +
      (!plus ? "checked" : "") +
      '><span>Pengeluaran</span></label><label><input type="radio" name="kind" value="in" ' +
      (plus ? "checked" : "") +
      "><span>Pemasukan</span></label></div>" +
      '<label>Nominal (Rp)<input name="value" inputmode="numeric" maxlength="15" placeholder="0" required value="' +
      (Math.abs(item.value) || "") +
      '"></label>' +
      '<label>Keterangan<input name="title" placeholder="Misalnya, makan siang" maxlength="100" value="' +
      escape(item.title || "") +
      '"></label>' +
      '<label>Kategori<select name="category">' +
      options(plus ? income : expense, item.category) +
      "</select></label>" +
      '<div class="action"><label>Anggota<select name="member">' +
      options(book.members, item.member) +
      '</select></label><label>Tanggal<input name="date" type="date" required max="' +
      day() +
      '" value="' +
      (item.date || day()) +
      '"></label></div>' +
      (item.id
        ? '<button type="button" class="danger" data-remove="' +
          item.id +
          '">Hapus transaksi</button>'
        : ""),
    (f) => {
      const n = amount(f.value);
      if (!n) {
        $("#issue").textContent = "Isi nominal rupiah bulat, misalnya 25000.";
        return;
      }
      const entry = {
        id: item.id || uid(),
        title: f.title.trim(),
        category: f.category,
        value: f.kind === "in" ? n : -n,
        member: f.member,
        date: f.date,
      };
      if (
        change((b) => {
          b.rows = b.rows.filter((r) => r.id !== item.id);
          b.rows.unshift(entry);
        })
      ) {
        const limit = book.budgets[month()],
          spent = num(
            book.rows.filter((r) => r.date.startsWith(month())),
            false,
          );
        notify(
          limit && spent >= limit * 0.8
            ? "Tersimpan · Anggaran terpakai " +
                Math.floor((100 * spent) / limit) +
                "%"
            : "Transaksi tersimpan",
        );
      }
    },
  );
  $("form").onchange = (e) => {
    if (e.target.name === "kind")
      $("select[name=category]").innerHTML = options(
        e.target.value === "in" ? income : expense,
      );
  };
}
function download(name, type, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function status() {
  const done = book.sent === book.revision;
  $("#sync").innerHTML =
    icon("cloud") +
    (!book.url
      ? "Di perangkat"
      : running
        ? "Mengirim…"
        : warning
          ? "Periksa koneksi"
          : done
            ? "Tersinkron"
            : "Menunggu");
  if ($("#status"))
    $("#status").textContent = !book.url
      ? "Belum terhubung."
      : running
        ? "Sedang menyalin transaksi…"
        : warning ||
          (done
            ? "Transaksi tersalin ke spreadsheet."
            : "Menunggu koneksi internet.");
}
async function sync(force = false) {
  if (running || !book.url || (!force && book.sent === book.revision)) return;
  const rev = book.revision;
  running = true;
  status();
  try {
    const { url, key, book: id, revision, rows } = book;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      credentials: "omit",
      referrerPolicy: "no-referrer",
      body: JSON.stringify({ key, book: id, revision, rows }),
      signal: AbortSignal.timeout(45000),
    });
    const { status: result } = await res.json();
    if (book.revision !== rev || saved !== localStorage.getItem(store)) return;
    if (result === "ok") {
      const updated = { ...book, sent: rev };
      const text = JSON.stringify(updated);
      localStorage.setItem(store, text);
      saved = text;
      book = updated;
      warning = "";
    } else
      warning =
        {
          key: "Kode pribadi tidak cocok.",
          device: "Spreadsheet sudah terhubung ke perangkat lain.",
          occupied: "Tab Transaksi berisi data lain. Gunakan tab kosong.",
          older: "Data spreadsheet lebih baru. Sinkronisasi dihentikan.",
        }[result] || "Periksa pengaturan Apps Script.";
  } catch {
    if (rev === book.revision)
      warning = "Tersimpan lokal. Periksa jaringan dan URL Apps Script.";
  } finally {
    running = false;
    status();
    if (rev !== book.revision) sync();
  }
}
const actions = {
  close: () => sheet.close(),
  new: () => editor(),
  opening: () => editor({ category: "Saldo awal" }),
  eye: () => {
    hidden = !hidden;
    render();
  },
  photo: () => $("#photo").click(),
  sync: () => sync(true),
  prev: () => move(-1),
  next: () => move(1),
  budget: () =>
    modal(
      "Anggaran " + monthName(month()),
      '<label>Batas pengeluaran (Rp)<input name="limit" inputmode="numeric" placeholder="3000000" value="' +
        (book.budgets[month()] || "") +
        '"></label><p>Kosongkan untuk menghapus batas.</p>',
      (f) => {
        const n = amount(f.limit);
        if (f.limit && !n) {
          $("#issue").textContent = "Masukkan nominal yang valid.";
          return;
        }
        change((b) => {
          if (n) b.budgets[month()] = n;
          else delete b.budgets[month()];
        });
      },
    ),
  member: () =>
    modal(
      "Tambah anggota",
      '<label>Nama<input name="member" maxlength="30" required></label>',
      (f) => {
        const m = f.member.trim();
        if (
          !m ||
          book.members.some((k) => k.toLowerCase() === m.toLowerCase())
        ) {
          $("#issue").textContent = "Gunakan nama yang berbeda.";
          return;
        }
        change((b) => b.members.push(m));
      },
    ),
  connect: () =>
    modal(
      "Hubungkan Google Sheets",
      '<p>Pasang Duwit.gs di spreadsheet pribadi Anda. Gunakan URL deployment Apps Script milik Anda sendiri.</p><label>URL aplikasi web<input type="url" name="url" placeholder="https://script.google.com/macros/s/…/exec" required></label><label>Kode pribadi<input autocomplete="off" type="password" name="key" required></label><p>Data di tab Transaksi akan mengikuti aplikasi, termasuk penghapusan. Kode disimpan di perangkat ini.</p>',
      (f) => {
        const url = f.url.trim(),
          key = f.key.trim();
        if (
          !/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(
            url,
          ) ||
          !/^[0-9a-f]{64}$/.test(key)
        ) {
          $("#issue").textContent = "Periksa URL /exec dan kode 64 karakter.";
          return;
        }
        change((b) => {
          b.url = url;
          b.key = key;
        });
      },
      "Hubungkan",
    ),
  disconnect: () => {
    if (
      confirm(
        "Hentikan sinkronisasi? Data yang sudah tersalin tetap ada di Sheets.",
      )
    )
      change((b) => {
        delete b.url;
        delete b.key;
        delete b.sent;
      });
  },
  csv: () =>
    download(
      "Duwit-" + day() + ".csv",
      "text/csv;charset=utf-8",
      csv(book.rows),
    ),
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
  const { go, do: action, edit, remove } = el.dataset;
  if (go) {
    page = go;
    render();
    window.scrollTo(0, 0);
  } else if (action) actions[action]();
  else if (edit) editor(book.rows.find((r) => r.id === edit));
  else if (
    remove &&
    confirm("Hapus transaksi ini dari Duwit dan salinan Sheets?")
  )
    change((b) => {
      b.rows = b.rows.filter((r) => r.id !== remove);
    });
});
$("#photo").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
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
    notify("Struk belum terbaca. Isi secara manual.");
  } finally {
    worker?.terminate();
    if (
      sheet.open &&
      sheet.dataset.task === task &&
      $("#sheetTitle").textContent === "Membaca struk"
    ) {
      sheet.close();
      editor(info, true);
    }
  }
};
window.addEventListener("online", () => sync());
window.addEventListener("storage", (e) => {
  if (e.key === store && !sheet.open) location.reload();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    if (!sheet.open && page === "home") render();
    sync();
  }
});
setInterval(() => {
  if (!document.hidden && navigator.onLine && !warning.startsWith("Kode"))
    sync();
}, 90000);
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => notify("Akses luring belum tersedia."));
render();
sync();
