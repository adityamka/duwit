import { GoogleAuth } from "google-auth-library";

const header = [
  "Tanggal WIB",
  "Jenis",
  "Keterangan",
  "Kategori",
  "Masuk",
  "Keluar",
  "ID Pesan",
  "Membatalkan ID",
  "Anggota",
  "Nilai tambahan",
  "Referensi",
  "Waktu perintah (ms)",
];
const events = [
  "Struk",
  "Anggaran",
  "Laporan",
  "Pengingat",
  "Terkirim",
  "Diabaikan",
];

function encode(row) {
  const amount = row.event || row.cancel ? 0 : row.amount;
  return [
    row.date,
    row.event || (row.cancel ? "Batal" : amount > 0 ? "Masuk" : "Keluar"),
    row.note || "",
    row.category || "",
    Math.max(0, amount),
    Math.max(0, -amount),
    row.id,
    row.cancel || "",
    row.member,
    row.event ? row.amount : 0,
    row.ref || "",
    row.time || 0,
  ];
}

function decode(
  [
    date,
    type,
    note,
    category,
    income,
    expense,
    id,
    cancel,
    member,
    value,
    ref,
    time,
  ],
  index,
) {
  if (
    /^\d{4}-\d\d-\d\d$/.test(date) &&
    typeof id === "string" &&
    id &&
    member
  ) {
    if (type === "Batal" && cancel && income === 0 && expense === 0)
      return { date, id, cancel, member };
    if (
      events.includes(type) &&
      income === 0 &&
      expense === 0 &&
      Number.isSafeInteger(value)
    ) {
      return {
        date,
        id,
        member,
        event: type,
        note,
        category,
        amount: value,
        ref,
        time,
      };
    }
    const amount = income - expense;
    if (
      note &&
      category &&
      !cancel &&
      Number.isSafeInteger(income) &&
      Number.isSafeInteger(expense) &&
      ((type === "Masuk" && income > 0 && expense === 0) ||
        (type === "Keluar" && expense > 0 && income === 0))
    ) {
      return { date, id, note, category, amount, member, ref };
    }
  }
  throw new Error("Periksa data Transaksi baris " + (index + 2));
}

export function spreadsheet(
  sheetId,
  auth = new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  }),
  request = fetch,
) {
  if (!/^[\w-]+$/.test(sheetId || ""))
    throw new Error("SPREADSHEET_ID belum valid");
  const base =
    "https://sheets.googleapis.com/v4/spreadsheets/" +
    sheetId +
    "/values/Transaksi!A:L";
  async function api(suffix, values) {
    const token = await auth.getAccessToken();
    const response = await request(base + suffix, {
      method: values ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: values ? JSON.stringify({ values }) : undefined,
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw new Error("Google Sheets HTTP " + response.status);
    return response.json();
  }
  async function append(values) {
    const result = await api(
      ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
      values,
    );
    if (result.updates?.updatedRows !== values.length)
      throw new Error("Jumlah baris berbeda");
  }
  return {
    async read() {
      const { values = [] } = await api("?valueRenderOption=UNFORMATTED_VALUE");
      if (!values.length) {
        await append([header]);
        return [];
      }
      if (JSON.stringify(values[0]) !== JSON.stringify(header))
        throw new Error("Header Transaksi tidak cocok");
      return values.slice(1).map(decode);
    },
    async write(rows) {
      if (rows.length) await append(rows.map(encode));
    },
  };
}
