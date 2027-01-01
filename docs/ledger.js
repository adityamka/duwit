import { validWallpaper } from "./wallpaper.js";
export const uid = () => crypto.randomUUID();
export const funds = {
  hot: "Duwit Panas",
  cold: "Duwit Dingin",
  assets: "Aset",
};
export function newLedger(old) {
  const pocket = {
    id: uid(),
    fund: "hot",
    name: "Dana siap pakai",
  };
  const wallets = [pocket];
  const entries = (old?.rows || []).map((row) => ({
    ...row,
    wallet: pocket.id,
  }));
  return { wallets, rows: entries, assets: [], budgets: old?.budgets || {} };
}
export function migrateLedger(book) {
  for (const wallet of book.wallets)
    if (wallet.name === "Dana lama") wallet.name = "Dana siap pakai";
  return validateLedger(book);
}
export function hasOpening(book) {
  return book.rows.some((row) => row.category === "Saldo awal");
}
export function balances(ledger) {
  const byWallet = new Map(ledger.wallets.map((w) => [w.id, 0]));
  const result = { hot: 0, cold: 0, assets: 0, units: 0, byWallet };
  for (const r of ledger.rows) {
    byWallet.set(r.wallet, byWallet.get(r.wallet) + r.value);
    if (r.to) byWallet.set(r.to, byWallet.get(r.to) - r.value);
  }
  for (const w of ledger.wallets) result[w.fund] += byWallet.get(w.id);
  for (const a of ledger.assets) {
    result.assets += a.price * a.qty;
    result.units += a.qty;
  }
  result.cash = result.hot + result.cold;
  result.total = result.cash + result.assets;
  if (
    ![
      ...byWallet.values(),
      result.hot,
      result.cold,
      result.assets,
      result.cash,
      result.total,
    ].every(Number.isSafeInteger)
  )
    throw Error("Jumlah di luar batas. Periksa nominal atau jumlah unit.");
  return result;
}
export function monthly(ledger, period) {
  const rows = ledger.rows.filter(
    (r) => !r.to && r.category !== "Saldo awal" && r.date.startsWith(period),
  );
  const income = rows.reduce((n, r) => n + Math.max(r.value, 0), 0);
  const spent = rows.reduce((n, r) => n + Math.max(-r.value, 0), 0);
  return { income, spent, rows, limit: ledger.budgets[period] };
}
export function walletName(ledger, id) {
  const w = ledger.wallets.find((w) => w.id === id);
  return w ? w.name + " · " + funds[w.fund] : "";
}
export function addWallet(ledger, wallet) {
  const name = wallet.name.trim();
  if (
    !name ||
    ledger.wallets.some(
      (w) =>
        w.id !== wallet.id &&
        w.fund === wallet.fund &&
        w.name.toLowerCase() === name.toLowerCase(),
    )
  )
    throw Error("Gunakan nama platform berbeda untuk jenis dana ini.");
  const index = ledger.wallets.findIndex((w) => w.id === wallet.id);
  if (index >= 0) ledger.wallets[index] = { ...wallet, name };
  else ledger.wallets.push({ ...wallet, name });
}
export function validateLedger(l) {
  const uuid = (s) => typeof s === "string" && /^[a-f\d-]{36}$/i.test(s);
  const text = (s, max = 100) => typeof s === "string" && s.length <= max;
  const positive = (n) => Number.isSafeInteger(n) && n > 0 && n <= 999999999999;
  const ids = new Set();
  const unique = (id) => uuid(id) && !ids.has(id) && ids.add(id);
  if (
    !l ||
    !validWallpaper(l.wallpaper) ||
    !Array.isArray(l.wallets) ||
    !Array.isArray(l.rows) ||
    !Array.isArray(l.assets) ||
    !l.budgets ||
    !l.wallets.length ||
    !l.wallets.every(
      (w) =>
        unique(w.id) &&
        text(w.name, 50) &&
        w.name.trim() &&
        ["hot", "cold"].includes(w.fund),
    ) ||
    !l.assets.every(
      (a) =>
        unique(a.id) &&
        text(a.name) &&
        a.name.trim() &&
        positive(a.price) &&
        positive(a.qty) &&
        a.qty <= 9999,
    ) ||
    !Object.entries(l.budgets).every(
      ([k, v]) => /^\d{4}-\d{2}$/.test(k) && positive(v),
    )
  )
    throw Error("Periksa nama, platform, dan nilai aset.");
  const wallets = new Set(l.wallets.map((w) => w.id));
  if (
    !l.rows.every(
      (r) =>
        unique(r.id) &&
        text(r.category) &&
        text(r.member) &&
        text(r.title) &&
        positive(Math.abs(r.value)) &&
        typeof r.value === "number" &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
        Number.isFinite(Date.parse(r.date)) &&
        wallets.has(r.wallet) &&
        (!r.to || (wallets.has(r.to) && r.to !== r.wallet && r.value < 0)),
    )
  )
    throw Error("Periksa tanggal, nominal, dan platform transaksi.");
  balances(l);
  return l;
}
