import { mirrorRows } from "./ledger.js";

export const endpoint = (url) =>
  /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url);
export const validSecret = (value) => /^[0-9a-f]{64}$/.test(value);
const problems = {
  key: "Periksa kode pribadi dan versi skrip Google Sheets.",
  version: "Perbarui deployment Apps Script Duwit ke versi terbaru.",
  denied: "Akses bersama ditolak. Periksa koneksi atau minta undangan baru.",
  invite: "Undangan tidak valid, kedaluwarsa, atau buku sudah berisi dua akun.",
  occupied:
    "Tab tujuan berisi data lain. Periksa spreadsheet tanpa menghapus catatan Anda.",
  conflict:
    "Ada perubahan dari akun lain. Tutup formulir, ketuk Segarkan lalu ulangi perubahan.",
  older: "Data spreadsheet lebih baru. Pengiriman dihentikan.",
  device: "Spreadsheet ini sudah terhubung dengan buku pribadi lain.",
  format: "Data tidak sesuai. Periksa kembali isian.",
  noPrices:
    "Pemilik perlu memasang SERPAPI_KEY di Apps Script untuk mencari harga. Anda tetap bisa mengisi harga manual.",
  provider: "Pencarian tidak tersedia. Periksa kunci dan kuota SerpApi.",
};
export async function post(url, data) {
  if (!endpoint(url))
    throw Error("Periksa URL Apps Script yang berakhir dengan /exec.");
  let result;
  try {
    const response = await fetch(url, {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw Error();
    result = await response.json();
  } catch {
    throw Error(
      "Tidak dapat terhubung. Periksa internet dan deployment Apps Script.",
    );
  }
  if (result.status !== "ok")
    throw Error(
      problems[result.status] ||
        "Gagal memproses data. Periksa versi Apps Script.",
    );
  return result;
}
export function pushPrivate(profile) {
  const { url, key, book, revision } = profile.mirror;
  return post(url, {
    key,
    book,
    revision,
    rows: mirrorRows(profile.personal),
    assets: profile.personal.assets,
  });
}
export function sharedRequest(profile, op, params = {}) {
  const { url, token } = profile.pair;
  const data = {
    action: "shared",
    op,
    account: profile.account,
    token,
    ...params,
  };
  if (op === "create" && url === profile.mirror.url)
    data.key = profile.mirror.key;
  return post(url, data);
}
export function inviteCode(url, secret) {
  return "DW2." + url.split("/")[5] + "." + secret;
}
export function parseInvitation(code) {
  const [, deployment, invite] =
    code.trim().match(/^DW2\.([a-zA-Z0-9_-]+)\.([0-9a-f]{64})$/) || [];
  if (!deployment)
    throw Error("Salin seluruh kode undangan dari pemilik buku.");
  return {
    url: "https://script.google.com/macros/s/" + deployment + "/exec",
    invite,
  };
}
