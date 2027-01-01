import test from "node:test";
import assert from "node:assert/strict";
import { service } from "./mock.mjs";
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
import { newLedger, addWallet } from "../../docs/ledger.js";
import { randomSecret } from "../../docs/account.js";
const token = () => ({ account: crypto.randomUUID(), token: randomSecret() });
test("Two members only, single-use invite, independent credential, CAS, revocation and no private data", () => {
  const s = service(),
    ledger = newLedger(),
    owner = token(),
    guest = token(),
    third = token();
  const invite = randomSecret();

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
