import test from "node:test";
import assert from "node:assert/strict";
import { service } from "./mock.mjs";
import { amount, csv, readTotal } from "../docs/model.js";

test("IDR and receipt validation", () => {
  assert.equal(amount("12.500"), 12500);
  assert.equal(amount("1,5"), 0);
  assert.equal(
    readTotal("SUBTOTAL 60.000\nTOTAL Rp 50.000,00\nTunai 100.000"),
    50000,
  );
  assert.equal(readTotal("Subtotal 25.000\nKembali 15.000"), 0);
});
test("Google Apps Script mirror, wrong key, foreign data, edits, replay, deletion and formula safety", () => {
  const s = service();
  const item = {
    date: "2026-08-15",
    value: -35000,
    title: "=1+1",
    member: "Saya",
    category: "Belanja",
    id: crypto.randomUUID(),
  };
  const data = {
    book: crypto.randomUUID(),
    revision: 1,
    rows: [item],
    key: "secret",
  };
  assert.equal(service([["data lain"]]).post(data), "occupied");
  assert.equal(s.post({ ...data, key: "x" }), "key");
  assert.equal(s.grid().length, 0);
  assert.equal(s.post(data), "ok");
  assert.equal(s.post(data), "ok");
  assert.equal(s.grid().length, 2);
  assert.equal(s.grid()[1][1], "'=1+1");
  assert.match(csv([item]), /'=1\+1/);
  assert.equal(s.grid()[1][4], 35000);
  assert.equal(s.post({ ...data, book: crypto.randomUUID() }), "device");
  assert.equal(
    s.post({ ...data, revision: 2, rows: [{ ...item, value: 4000 }] }),
    "ok",
  );
  assert.equal(s.grid()[1][3], 4000);
  assert.equal(s.post(data), "older");
  assert.equal(s.post({ ...data, revision: 3, rows: [] }), "ok");
  assert.equal(s.grid()[1].join(""), "");
});
import {
  newLedger,
  addWallet,
  balances,
  monthly,
  validateLedger,
  profile,
} from "../docs/ledger.js";
import { inviteCode, parseInvitation } from "../docs/connect.js";
import { randomSecret } from "../docs/account.js";
const token = () => ({ account: crypto.randomUUID(), token: randomSecret() });
test("Bookkeeping separates transfers, assets, opening balances and monthly movements", () => {
  const l = newLedger(),
    cold = { id: crypto.randomUUID(), name: "BCA", fund: "cold" };
  addWallet(l, cold, 4000000, "A");
  const wallet = l.wallets[0].id;
  const item = {
    id: crypto.randomUUID(),
    member: "D",
    title: "",
    category: "Makanan",
    date: "2026-10-20",
    wallet,
    value: -7000,
  };
  l.rows.push(item, {
    ...item,
    id: crypto.randomUUID(),
    category: "Pindah dana",
    to: cold.id,
    value: -10000,
  });
  l.assets.push({
    id: crypto.randomUUID(),
    name: "Kamera",
    price: 1500000,
    qty: 2,
  });
  const stats = balances(validateLedger(l));
  assert.equal(stats.total, 6993000);
  assert.equal(stats.cash, 3993000);
  assert.equal(stats.units, 2);
  assert.equal(stats.cold, 4010000);
  assert.equal(stats.hot, -17000);
  assert.equal(monthly(l, "2026-10").spent, 7000);
  assert.throws(() => validateLedger({ ...l, wallets: [cold] }));
  assert.throws(() =>
    addWallet(l, { ...cold, id: crypto.randomUUID(), name: " bca " }, 0, "D"),
  );
  const prior = profile("Adi", {
    rows: [item],
    book: crypto.randomUUID(),
    budgets: {},
    revision: 4,
  });
  assert.equal(balances(prior.personal).cash, -7000);
  assert.equal(prior.mirror.revision, 5);
});
test("Two members only, single-use invite, independent credential, CAS, revocation and no private data", () => {
  const s = service(),
    ledger = newLedger(),
    owner = token(),
    guest = token(),
    third = token();
  const url = "https://script.google.com/macros/s/test/exec";
  const invite = randomSecret();
  assert.deepEqual(parseInvitation(inviteCode(url, invite)), { url, invite });
  const call = (person, op, fields = {}) =>
    s.request({ action: "shared", op, ...person, ...fields });
  const secret = {
    id: crypto.randomUUID(),
    price: 83000,
    qty: 2,
    name: "Personal asset",
  };
  assert.equal(
    s.post({
      key: "secret",
      book: crypto.randomUUID(),
      rows: [],
      assets: [secret],
      revision: 3,
    }),
    "ok",
  );
  assert.equal(s.grid("Aset Duwit")[1][3], 166000);
  assert.equal(call(guest, "create", { ledger }).status, "key");
  assert.equal(call(owner, "create", { key: "secret", ledger }).owner, true);
  assert.equal(call(owner, "invite", { invite }).status, "ok");
  assert.equal(call(owner, "join", { invite }).status, "invite");
  assert.equal(call(guest, "join", { invite }).paired, true);
  assert.equal(call(third, "join", { invite }).status, "invite");
  assert.equal(call({ ...owner, token: guest.token }, "read").status, "denied");
  assert.equal(
    call({ ...guest, token: randomSecret() }, "write", { ledger, revision: 0 })
      .status,
    "denied",
  );
  assert.equal(call(guest, "invite", { invite }).status, "denied");
  assert.equal(call(guest, "revoke").status, "denied");
  assert.ok(!JSON.stringify(call(guest, "read")).includes(secret.name));
  addWallet(
    ledger,
    { id: crypto.randomUUID(), fund: "cold", name: "Jago" },
    12000,
    "B",
  );
  ledger.budgets["2026-05"] = 200000;
  ledger.assets.push({ ...secret, name: "Kulkas" });
  assert.equal(call(guest, "write", { revision: 0, ledger }).revision, 1);
  assert.equal(
    call(owner, "write", { revision: 0, ledger: newLedger() }).status,
    "conflict",
  );
  assert.deepEqual(call(owner, "read").ledger, ledger);
  assert.equal(call(owner, "revoke").status, "ok");
  assert.equal(call(guest, "read").status, "denied");
  assert.equal(call(guest, "join", { invite }).status, "invite");
  assert.equal(call(owner, "invite", { invite }).status, "ok");
  const pair = JSON.parse(s.props.get("pair"));
  pair.expires = 0;
  s.props.set("pair", JSON.stringify(pair));
  assert.equal(call(guest, "join", { invite }).status, "invite");
});
test("Marketplace selection keeps matching IDR offers only and refuses unauthorized queries", () => {
  const s = service();
  const query = { action: "prices", query: "iPhone 13 128GB", key: "secret" };
  assert.equal(s.post(query), "noPrices");
  const base = {
    title: "iPhone 13 128 GB",
    source: "Toko",
    link: "https://example.org/product",
    price: "Rp 6.200.000",
  };
  s.offers([
    base,
    { ...base, title: "Casing iPhone 13 128GB", price: "Rp 99.000" },
    { ...base, price: "Rp300.000/bulan" },
    { ...base, title: "iPhone 12 128GB", price: "Rp3.000.000" },
    { ...base, price: "Rp 5.650.000,00" },
    { ...base, price: "Rp100", link: "javascript:alert(1)" },
    { ...base, price: "US$400" },
    { ...base, price: "Rp 100.000", title: "iPhone 13 128GB DP" },
  ]);
  assert.equal(s.post({ ...query, key: "wrong" }), "key");
  assert.equal(s.request(query).offer.price, 5650000);
  assert.equal(s.request({ ...query, query: "iPhone 13 64GB" }).offer, null);
});
import { register, unlock, save } from "../docs/account.js";
test("Locking separates local accounts, preserves old balances, and rejects stale writes", async (t) => {
  const data = new Map([
    [
      "duwit.book.v1",
      JSON.stringify({
        rows: [],
        book: crypto.randomUUID(),
        revision: 4,
        budgets: {},
      }),
    ],
  ]);
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, v) => data.set(key, v),
      removeItem: (key) => data.delete(key),
    },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  });
  const pass = "examplePassword123";
  const a = await register("Ayu", pass, (book) => profile("Ayu", book));
  assert.ok(!data.has("duwit.book.v1"));
  assert.equal(a.data.mirror.revision, 5);
  a.data.personal.assets.push({
    id: crypto.randomUUID(),
    name: "Rahasia",
    price: 12345,
    qty: 1,
  });
  await save(a.session, a.data, () => true);
  assert.doesNotMatch(a.session.saved, /Rahasia|examplePassword123/);
  await assert.rejects(unlock("Ayu", "wrongpass1"));
  const b = await register("Dina", pass, (book) => profile("Dina", book));
  assert.equal(b.data.personal.assets.length, 0);
  await assert.rejects(register("AYU", pass, () => a.data));
  const unlocked = await unlock("ayu", pass);
  assert.deepEqual(unlocked.data, a.data);
  await save(unlocked.session, a.data, () => true);
  await assert.rejects(save(a.session, b.data, () => true));
  data.set(b.session.id, data.get(a.session.id));
  await assert.rejects(unlock("Dina", pass));
});
