import { day } from "./model.js";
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
    name: old?.rows?.length ? "Dana lama" : "Tunai",
  };
  const wallets = [pocket];
  const entries = (old?.rows || []).map((row) => ({
    ...row,
    wallet: pocket.id,
  }));
  return { wallets, rows: entries, assets: [], budgets: old?.budgets || {} };
}
export function profile(name, old) {
  if (old && (!old.book || !Array.isArray(old.rows)))
    throw Error("Buku lama tidak dapat dibaca. Jangan hapus data Safari.");
  const { book = uid(), revision = 0, key, url } = old || {};
  return {
    name,
    account: uid(),
    personal: newLedger(old),
    mirror: {
      book,
      revision: revision + 1,
      ...(url && key ? { key, url } : {}),
    },
  };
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
export function addWallet(ledger, wallet, initial, member) {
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
  else {
    ledger.wallets.push({ ...wallet, name });
    if (initial)
      ledger.rows.unshift({
        id: uid(),
        date: day(),
        category: "Saldo awal",
        title: "Saldo awal",
        value: initial,
        member,
        wallet: wallet.id,
      });
  }
}
export function mirrorRows(ledger) {
  return ledger.rows.map((r) => ({
    ...r,
    fund: walletName(ledger, r.wallet),
    target: r.to ? walletName(ledger, r.to) : "",
  }));
}
export function validateLedger(l) {
  const uuid = (s) => typeof s === "string" && /^[a-f\d-]{36}$/i.test(s);
  const text = (s, max = 100) => typeof s === "string" && s.length <= max;
  const positive = (n) => Number.isSafeInteger(n) && n > 0 && n <= 999999999999;
  const ids = new Set();
  const unique = (id) => uuid(id) && !ids.has(id) && ids.add(id);
  if (
    !l ||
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
export function assetCsv(assets) {
  const quote = (t) =>
    '"' +
    String(t)
      .trim()
      .replace(/^([=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  return (
    "\ufeff" +
    [
      ["Aset", "Jumlah", "Harga per unit", "Nilai jual"],
      ...assets.map((a) => [a.name, a.qty, a.price, a.price * a.qty]),
    ]
      .map((row) => row.map(quote).join(","))
      .join("\r\n")
  );
}
