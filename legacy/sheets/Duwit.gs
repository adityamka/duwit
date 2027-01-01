// Pasang di spreadsheet privat. Kode pemilik hanya untuk menghubungkan buku pribadi.
// Akun kedua memakai undangan sekali pakai dan tidak mendapat akses ke tab pribadi.
function siapkanDuwit() {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  const key =
    props.getProperty("key") ||
    (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  props.setProperties({ key, file: file.getId() });
  SpreadsheetApp.getUi().alert(
    "Salin kode pribadi ini ke Duwit. Jangan bagikan kepada siapa pun.\n\n" +
      key,
  );
}
function output_(status, payload) {
  return ContentService.createTextOutput(
    JSON.stringify(Object.assign({ status }, payload)),
  ).setMimeType(ContentService.MimeType.JSON);
}
function safe_(v) {
  if (typeof v !== "string" || v.length > 1000) throw Error("text");
  return /^[\s]*[=+@'-]/.test(v) ? "'" + v : v;
}
function id_(s) {
  return typeof s === "string" && /^[a-f0-9-]{36}$/i.test(s);
}
function secret_(s) {
  return typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
}
function price_(n) {
  return Number.isSafeInteger(n) && n > 0 && n <= 999999999999;
}
function asset_(a) {
  return (
    id_(a.id) &&
    typeof a.name === "string" &&
    !!a.name.trim() &&
    a.name.length <= 100 &&
    price_(a.price) &&
    price_(a.qty) &&
    a.qty <= 9999 &&
    Number.isSafeInteger(a.price * a.qty)
  );
}
function transaction_(r) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(r.date) &&
    Number.isSafeInteger(r.value) &&
    price_(Math.abs(r.value)) &&
    id_(r.id)
  );
}
function digest_(secret) {
  return Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, secret),
  );
}

function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(e.postData.contents);
    const admin = !!data.key && data.key === props.getProperty("key");
    if (data.action === "prices")
      return admin ? prices_(props, data.query) : output_("key");
    if (!admin && data.action !== "shared") return output_("key");
    lock.waitLock(10000);
    if (data.action === "shared") return shared_(data, props, admin);
    if (data.action) return output_("version");
    return mirror_(data, props);
  } catch (err) {
    return output_("failed");
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

const privateHeader_ = [
  "Tanggal",
  "Keterangan",
  "Kategori",
  "Masuk",
  "Keluar",
  "Anggota",
  "ID Duwit",
  "Platform",
  "Tujuan",
  "Nilai pindahan",
];
const assetHeader_ = [
  "Barang",
  "Jumlah",
  "Harga per unit",
  "Perkiraan nilai jual",
  "ID Aset Duwit",
];
function matches_(sheet, header) {
  return (
    sheet.getLastColumn() === header.length &&
    JSON.stringify(sheet.getRange(1, 1, 1, header.length).getValues()[0]) ===
      JSON.stringify(header)
  );
}
function write_(sheet, table) {
  const existing = sheet.getLastRow();
  while (table.length < existing) table.push(Array(table[0].length).fill(""));
  if (sheet.getMaxRows() < table.length)
    sheet.insertRowsAfter(
      sheet.getMaxRows(),
      table.length - sheet.getMaxRows(),
    );
  sheet.getRange(1, 1, table.length, table[0].length).setValues(table);
  if (!existing) {
    sheet.setFrozenRows(1);
    sheet
      .getRange(1, 1, 1, table[0].length)
      .setFontWeight("bold")
      .setBackground("#6AB0AF")
      .setFontColor("#102e34");
    sheet.setColumnWidth(2, 220);
  }
}
function mirror_(data, props) {
  if (
    !id_(data.book) ||
    !Number.isSafeInteger(data.revision) ||
    data.revision < 0 ||
    !Array.isArray(data.rows) ||
    data.rows.length > 20000
  )
    return output_("format");
  const owner = props.getProperty("book");
  if (owner && owner !== data.book) return output_("device");
  if (Number(props.getProperty("revision") || "-1") > data.revision)
    return output_("older");
  const ids = new Set();
  const rows = data.rows.map((r) => {
    if (!transaction_(r) || ids.has(r.id)) throw Error("row");
    ids.add(r.id);
    return [
      r.date,
      safe_(r.title),
      safe_(r.category),
      Math.max(0, r.value),
      r.to ? 0 : Math.max(0, -r.value),
      safe_(r.member),
      r.id,
      safe_(r.fund || ""),
      safe_(r.target || ""),
      r.to ? -r.value : 0,
    ];
  });
  const file = SpreadsheetApp.openById(props.getProperty("file"));
  const sheet =
    file.getSheetByName("Transaksi") || file.insertSheet("Transaksi");
  if (
    sheet.getLastRow() &&
    (!owner ||
      (!matches_(sheet, privateHeader_) &&
        !matches_(sheet, privateHeader_.slice(0, 7))))
  )
    return output_("occupied");
  if (data.assets) {
    if (
      !Array.isArray(data.assets) ||
      data.assets.length > 5000 ||
      !data.assets.every(asset_)
    )
      return output_("format");
    const assetSheet =
      file.getSheetByName("Aset Duwit") || file.insertSheet("Aset Duwit");
    if (
      assetSheet.getLastRow() &&
      (!owner || !matches_(assetSheet, assetHeader_))
    )
      return output_("occupied");
    write_(
      assetSheet,
      [assetHeader_].concat(
        data.assets.map((a) => [
          safe_(a.name),
          a.qty,
          a.price,
          a.price * a.qty,
          a.id,
        ]),
      ),
    );
  }
  if (!owner) props.setProperty("book", data.book);
  write_(sheet, [privateHeader_].concat(rows));
  SpreadsheetApp.flush();
  props.setProperty("revision", String(data.revision));
  return output_("ok", { version: 2 });
}

// Only this tab is read by shared requests. Column J contains individual records,
// so a single cell never needs to hold the entire ledger.
const sharedHeader_ = [
  "Duwit Bersama",
  "Tanggal",
  "Keterangan",
  "Platform",
  "Masuk",
  "Keluar",
  "Jumlah",
  "Nilai",
  "Pencatat",
];
function sharedTable_(data, version) {
  const { wallets, rows, budgets, assets } = data;
  if (
    !Array.isArray(wallets) ||
    !wallets.length ||
    !Array.isArray(rows) ||
    !Array.isArray(assets) ||
    !budgets ||
    rows.length + wallets.length + assets.length > 20000
  )
    throw Error("data");
  const table = [sharedHeader_.concat(String(version))];
  const names = new Map(),
    ids = new Set();
  function push(type, id, cells, record) {
    if (!id_(id) || ids.has(id) || JSON.stringify(record).length > 5000)
      throw Error("id");
    ids.add(id);
    table.push([type].concat(cells, [JSON.stringify(record)]));
  }
  for (const w of wallets) {
    if (!["hot", "cold"].includes(w.fund)) throw Error("wallet");
    const name = w.name + " · " + (w.fund === "hot" ? "Panas" : "Dingin");
    names.set(w.id, name);
    push(
      "Platform",
      w.id,
      ["", safe_(w.name), safe_(name), "", "", "", "", ""],
      { id: w.id, name: w.name, fund: w.fund },
    );
  }
  for (const r of rows) {
    if (
      !transaction_(r) ||
      !names.has(r.wallet) ||
      (r.to && (!names.has(r.to) || r.to === r.wallet || r.value >= 0))
    )
      throw Error("transaction");
    const route = names.get(r.wallet) + (r.to ? " → " + names.get(r.to) : "");
    push(
      r.to ? "Pindahan" : safe_(r.category),
      r.id,
      [
        r.date,
        safe_(r.title),
        safe_(route),
        Math.max(0, r.value),
        r.to ? 0 : Math.max(0, -r.value),
        "",
        r.to ? -r.value : "",
        safe_(r.member),
      ],
      {
        id: r.id,
        date: r.date,
        title: r.title,
        category: r.category,
        value: r.value,
        member: r.member,
        wallet: r.wallet,
        to: r.to,
      },
    );
  }
  for (const a of assets) {
    if (!asset_(a)) throw Error("asset");
    push(
      "Aset",
      a.id,
      ["", safe_(a.name), "", "", "", a.qty, a.qty * a.price, ""],
      { id: a.id, name: a.name, price: a.price, qty: a.qty },
    );
  }
  for (const month of Object.keys(budgets)) {
    if (!/^\d{4}-\d{2}$/.test(month) || !price_(budgets[month]))
      throw Error("budget");
    table.push([
      "Anggaran",
      month,
      "",
      "",
      "",
      "",
      "",
      budgets[month],
      "",
      JSON.stringify({ month, limit: budgets[month] }),
    ]);
  }
  return table;
}
function readShared_(sheet) {
  const book = { wallets: [], rows: [], assets: [], budgets: {} };
  for (const [text] of sheet
    .getRange(2, 10, sheet.getLastRow() - 1, 1)
    .getValues()) {
    if (!text) continue;
    const item = JSON.parse(text);
    if (item.month) book.budgets[item.month] = item.limit;
    else if (item.fund) book.wallets.push(item);
    else if (item.price) book.assets.push(item);
    else book.rows.push(item);
  }
  return book;
}
function shared_(data, props, admin) {
  const { op, account, token, invite } = data;
  if (!id_(account) || !secret_(token)) return output_("denied");
  const member = { account, hash: digest_(token) };
  let room = JSON.parse(props.getProperty("pair") || "null");
  function persist() {
    props.setProperty("pair", JSON.stringify(room));
  }
  function matches(user) {
    return user && user.account === account && user.hash === member.hash;
  }
  function getFile() {
    return SpreadsheetApp.openById(props.getProperty("file"));
  }
  const tab = "Duwit Bersama";
  if (op === "create" && !room) {
    if (!admin) return output_("key");
    const f = getFile(),
      s = f.getSheetByName(tab) || f.insertSheet(tab);
    if (s.getLastRow()) return output_("occupied");
    write_(s, sharedTable_(data.ledger, 0));
    SpreadsheetApp.flush();
    room = { owner: member };
    persist();
  }
  if (!room) return output_("denied");
  // Let the original local owner recover a lost pairing token after reconnecting.
  if (
    op === "create" &&
    admin &&
    room.owner.account === account &&
    !matches(room.owner)
  ) {
    room.owner = member;
    persist();
  }
  const owner = matches(room.owner);
  if (op === "join" && !matches(room.partner)) {
    if (
      room.partner ||
      room.owner.account === account ||
      !secret_(invite) ||
      room.invite !== digest_(invite) ||
      Date.now() >= room.expires
    )
      return output_("invite");
    room.partner = member;
    delete room.invite;
    persist();
  }
  if (!owner && !matches(room.partner)) return output_("denied");
  if (op === "invite") {
    if (!owner || room.partner || !secret_(invite)) return output_("denied");
    room.invite = digest_(invite);
    room.expires = Date.now() + 15 * 60 * 1000;
    persist();
    return output_("ok");
  }
  if (op === "revoke" || op === "leave") {
    if ((op === "revoke") !== owner) return output_("denied");
    delete room.partner;
    delete room.invite;
    persist();
    return output_("ok");
  }
  if (!["read", "write", "join", "create"].includes(op))
    return output_("denied");
  const s = getFile().getSheetByName(tab);
  if (!s || s.getLastColumn() !== 10) return output_("occupied");
  const header = s.getRange(1, 1, 1, 10).getValues()[0];
  const rev = Number(header[9]);
  if (
    !Number.isSafeInteger(rev) ||
    JSON.stringify(header.slice(0, 9)) !== JSON.stringify(sharedHeader_)
  )
    return output_("occupied");
  const info = { owner: !!owner, paired: !!room.partner, revision: rev };
  if (op === "write") {
    if (data.revision !== rev) return output_("conflict");
    write_(s, sharedTable_(data.ledger, rev + 1));
    SpreadsheetApp.flush();
    return output_("ok", Object.assign(info, { revision: rev + 1 }));
  }
  if (data.revision !== rev) info.ledger = readShared_(s);
  return output_("ok", info);
}

// A price is an advertised item price. Shipping, discounts and final sale are unknown.
function cheapest_(query, results) {
  function words(s) {
    return (
      s
        .toLowerCase()
        .replace(/(\d)\s+(gb|tb|mb|inch|pro)\b/g, "$1$2")
        .match(/[a-z0-9]+/g) || []
    );
  }
  const required = words(query);
  if (!required.length) return null;
  const accessory =
    /\b(casing|case|cover|box|dus|kotak|sparepart|kabel|strap|charger|pelindung|tempered|screen protector|lcd|baterai|aksesoris|adaptor|sarung|remote|pengganti|suku cadang|replika|dummy|rusak|minus|kanibal)\b/i;
  const exclude =
    /\b(cicilan|angsuran|dp|kredit|sewa|per bulan|per minggu|bayar awal|rental)\b|\/\s*(bln|bulan|mo)\b/i;
  let best = null;
  for (const r of results) {
    const title = r.title || "",
      source = r.source || "",
      priceLabel = r.price || "";
    const link = r.product_link || r.link || "";
    if (
      !title ||
      !source ||
      !/^https:\/\//i.test(link) ||
      !/^\s*(rp\.?|idr)\s*\d/i.test(priceLabel) ||
      exclude.test(title + " " + priceLabel)
    )
      continue;
    const tokens = words(title);
    if (!required.every((w) => tokens.includes(w))) continue;
    if (accessory.test(title) && !accessory.test(query)) continue;
    // Parse the displayed rupiah format. Some search feeds parse 1.200.000 as 1.2.
    const match = priceLabel
      .trim()
      .match(/^(?:rp\.?|idr)\s*(\d{1,3}(?:[., ]\d{3})+|\d+)(?:[.,]00)?$/i);
    if (!match) continue;
    const price = Number(match[1].replace(/\D/g, ""));
    if (price_(price) && (!best || price < best.price))
      best = {
        price,
        title: title.slice(0, 180),
        source: source.slice(0, 80),
        link: link.slice(0, 3000),
      };
  }
  return best;
}
function prices_(props, q) {
  const token = props.getProperty("SERPAPI_KEY");
  if (!token) return output_("noPrices");
  if (typeof q !== "string" || q.trim().length < 3 || q.length > 100)
    return output_("format");
  const query = q.trim().replace(/\s+/g, " ");
  const cache = CacheService.getScriptCache(),
    key = "price:" + digest_(query.toLowerCase());
  const saved = cache.get(key);
  if (saved) return output_("ok", JSON.parse(saved));
  const url =
    "https://serpapi.com/search.json?engine=google_shopping&gl=id&hl=id&google_domain=google.co.id&location=Indonesia&q=" +
    encodeURIComponent(query) +
    "&api_key=" +
    encodeURIComponent(token);
  const response = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    followRedirects: false,
  });
  if (response.getResponseCode() !== 200) return output_("provider");
  const data = JSON.parse(response.getContentText());
  if (data.error) return output_("provider");
  const result = {
    offer: cheapest_(query, data.shopping_results || []),
    checked: Date.now(),
  };
  cache.put(key, JSON.stringify(result), 3600);
  return output_("ok", result);
}
