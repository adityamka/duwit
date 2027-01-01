import test from "node:test";
import assert from "node:assert/strict";
import { amount, readTotal } from "../docs/model.js";

test("IDR and receipt validation", () => {
  assert.equal(amount("12.500"), 12500);
  assert.equal(amount("1,5"), 0);
  assert.equal(
    readTotal("SUBTOTAL 60.000\nTOTAL Rp 50.000,00\nTunai 100.000"),
    50000,
  );
  assert.equal(readTotal("Subtotal 25.000\nKembali 15.000"), 0);
});
import {
  newLedger,
  addWallet,
  balances,
  monthly,
  validateLedger,
} from "../docs/ledger.js";
test("Bookkeeping separates transfers, assets, opening balances and monthly movements", () => {
  const l = newLedger(),
    cold = { id: crypto.randomUUID(), name: "BCA", fund: "cold" };
  addWallet(l, cold);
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
  l.rows.push(
    {
      ...item,
      id: crypto.randomUUID(),
      wallet: cold.id,
      category: "Saldo awal",
      value: 4000000,
    },
    item,
    {
      ...item,
      id: crypto.randomUUID(),
      category: "Pindah dana",
      to: cold.id,
      value: -10000,
    },
  );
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
    addWallet(l, { ...cold, id: crypto.randomUUID(), name: " bca " }),
  );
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
  const a = await register({
    name: "Ayu",
    email: "ayu@example.com",
    password: pass,
    claim: true,
  });
  assert.ok(!data.has("duwit.book.v1"));
  assert.equal(a.data.version, 0);
  a.data.personal.assets.push({
    id: crypto.randomUUID(),
    name: "Rahasia",
    price: 12345,
    qty: 1,
  });
  await save(a.session, a.data, () => true);
  assert.doesNotMatch(a.session.saved, /Rahasia|examplePassword123/);
  await assert.rejects(unlock("ayu@example.com", "wrongpass1"));
  const b = await register({
    name: "Dina",
    email: "dina@example.com",
    password: pass,
  });
  assert.equal(b.data.personal.assets.length, 0);
  await assert.rejects(
    register({ name: "Ayu", email: "ayu@example.com", password: pass }),
  );
  const unlocked = await unlock("ayu@example.com", pass);
  assert.deepEqual(unlocked.data, a.data);
  await save(unlocked.session, a.data, () => true);
  await assert.rejects(save(a.session, b.data, () => true));
  data.set(b.session.id, data.get(a.session.id));
  await assert.rejects(unlock("dina@example.com", pass));
});
import {
  backup,
  recover,
  unsealProfile,
  seal,
  openBox,
  sharedKey,
  randomSecret,
} from "../docs/account.js";
import { hasOpening } from "../docs/ledger.js";
import { income } from "../docs/icons.js";
import { home } from "../docs/views.js";
import { excel } from "../docs/excel.js";
import { inflateRawSync } from "node:zlib";

function store(t) {
  const map = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => map.get(key) ?? null,
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  return map;
}
test("Migrate v2 with password, recover on another device without reusing old credentials", async (t) => {
  const db = store(t);
  const password = "test-access-781",
    email = "satu@example.com";
  const { session } = await register({
    name: "Tester",
    email: "another@example.com",
    password,
  });
  const oldId = "duwit.account.v2.tester",
    personal = newLedger();
  personal.wallets[0].name = "Dana lama";
  personal.budgets["2026-12"] = 7000;
  const old = {
    name: "Tester",
    personal,
    mirror: { url: "old", key: "private" },
    pair: { token: "secret" },
  };
  db.set(
    oldId,
    JSON.stringify({
      salt: session.salt,
      ...(await seal(session.key, oldId, old)),
    }),
  );
  const fields = { name: "Tester", email, password, previous: true };
  await assert.rejects(register({ ...fields, password: "wrong-secret" }));
  const moved = await register(fields);
  assert.equal(moved.data.personal.wallets[0].name, "Dana siap pakai");
  assert.equal(moved.data.personal.budgets["2026-12"], 7000);
  assert.equal(moved.data.pair, undefined);
  assert.ok(db.has(oldId));
  const snapshot = {
    version: 2,
    box: await backup(moved.session, {
      ...moved.data,
      token: "test-token",
      mirror: old.mirror,
    }),
  };
  assert.doesNotMatch(
    JSON.stringify(snapshot),
    /test-token|7000|Tester|example.com/,
  );
  const data = await openBox(moved.session.key, moved.session.id, snapshot.box);
  assert.deepEqual(Object.keys(data).sort(), ["email", "name", "personal"]);
  await assert.rejects(unsealProfile(session, snapshot));
  db.clear();
  await assert.rejects(recover(email, "wrong phrase", snapshot));
  const again = await recover(email, password, snapshot);
  assert.deepEqual(again.data.personal, moved.data.personal);
  assert.equal(again.data.version, 2);
  const key = await sharedKey(randomSecret()),
    sealed = await seal(key, "room", personal);
  await assert.rejects(openBox(again.session.key, "room", sealed));
  await assert.rejects(openBox(key, "other", sealed));
  assert.deepEqual(await openBox(key, "room", sealed), personal);
});
test("One opening prompt per book, independent of any other transaction", () => {
  const book = newLedger();
  const row = {
    id: crypto.randomUUID(),
    date: "2026-12-01",
    value: 9000,
    title: "Pekerjaan",
    category: "Gaji",
    member: "Saya",
    wallet: book.wallets[0].id,
  };
  book.rows.push(row);
  assert.equal(hasOpening(book), false);
  assert.match(home(book), /data-do="opening"/);
  assert.ok(!income.includes("Saldo awal"));
  book.rows.push({
    ...row,
    id: crypto.randomUUID(),
    category: "Saldo awal",
    value: 75000,
  });
  assert.doesNotMatch(home(book), /data-do="opening"/);
  assert.equal(monthly(book, "2026-12").income, 9000);
  assert.equal(balances(book).total, 84000);
});
test("Excel exports separate numbered sheets with amounts and user-entered strings", async () => {
  const book = newLedger();
  book.assets.push({
    id: crypto.randomUUID(),
    name: "=1+1 & Kamera",
    price: 8400,
    qty: 3,
  });
  const file = excel(book, true);
  assert.match(file.name, /Bersama.*\.xlsx$/);
  const buffer = Buffer.from(await file.arrayBuffer()),
    contents = {};
  let i = 0;
  while (buffer.readUInt32LE(i) === 0x04034b50) {
    const length = buffer.readUInt32LE(i + 18),
      n = buffer.readUInt16LE(i + 26),
      offset = i + 30 + n + buffer.readUInt16LE(i + 28);
    const name = buffer.toString("utf8", i + 30, i + 30 + n);
    const compressed = buffer.subarray(offset, offset + length);
    contents[name] = (
      buffer.readUInt16LE(i + 8) === 8 ? inflateRawSync(compressed) : compressed
    ).toString();
    i = offset + length;
  }
  assert.equal(
    Object.keys(contents).filter((k) => k.startsWith("xl/worksheets/")).length,
    5,
  );
  const assets = contents["xl/worksheets/sheet4.xml"];
  assert.match(assets, /inlineStr[^>]*><is><t[^>]*>=1\+1 &amp; Kamera/);
  assert.match(assets, /<v>25200<\/v>/);
  assert.doesNotMatch(assets, /<f>/);
});
