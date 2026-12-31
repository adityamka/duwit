import { spreadsheet } from "./sheets.js";
const sheet = spreadsheet(process.env.SPREADSHEET_ID);
try {
  await sheet.read();
  console.log(
    "Tab Transaksi terbaca. Jumlah baris data:",
    (await sheet.read()).length,
  );
} catch (error) {
  console.error(
    "Gagal memeriksa tab Transaksi. Periksa akses Google, ID, dan struktur tabel.",
    error.response?.status ?? error.code ?? "",
  );
  process.exitCode = 1;
}
