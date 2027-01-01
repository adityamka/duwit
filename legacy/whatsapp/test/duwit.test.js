import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { handle, active, totals, dateWIB } from "../public/ledger.js";
import { spreadsheet } from "../src/sheets.js";
import { config, inbox, send } from "../src/whatsapp.js";
import { scan } from "../src/receipt.js";
import { server } from "../src/server.js";

const now = new Date("2026-02-28T17:15:00Z");
function family() {
  const rows = [];
  let id = 0;
  function chat(text, member = "A", date = now) {
    const result = handle(text, rows, String(++id), date, member);
    rows.push(...result.additions);
    return result.reply;
  }
  return { rows, chat };
}
test("rupiah, kategori, tanggal WIB dan rekap lintas bulan", () => {
  const { rows, chat } = family();
  assert.equal(dateWIB(now), "2026-03-01");
  chat(
    "kemarin kopi 12,5rb\ngaji Rp5.000.000\n+ 1,5 juta freelance\n- 25K buku #Sekolah",
  );
  assert.deepEqual(totals(active(rows)), {
    income: 6500000,
    expense: 37500,
    balance: 6462500,
  });
  assert.equal(rows[0].category, "Makanan");
  assert.match(chat("bulan lalu"), /12.500/);
  assert.match(chat("laporan 2026-03"), /Sekolah Rp25.000/);
  assert.match(chat("hari ini"), /3 transaksi/);
});
test("pesan ambigu, tanggal salah dan batch parsial tidak dicatat", () => {
  for (const text of [
    "kopi 10k makan 20k",
    "kopi 0",
    "kopi 10.5k",
    "20k",
    "2026-02-30 nasi 10k",
    "gaji 3jt\n???",
    "=SUM(A1) 25k",
    "kopi 1,5",
    "besok nasi 20rb",
    "kopi 12.000.00",
    "anggaran 0",
  ]) {
    assert.equal(handle(text, [], "1", now).additions.length, 0, text);
  }
});
test("anggaran bersama, pembatalan hanya atas pesan milik sendiri", () => {
  const { rows, chat } = family();
  chat("anggaran 100k");
  chat("kopi 20k\nbakso 20k");
  assert.match(chat("ojol 40k", "B"), /80%/);
  assert.match(chat("keluarga"), /B: masuk Rp0, keluar Rp40.000/);
  assert.match(chat("beras 30k", "B"), /Melebihi/);
  chat("batal terakhir");
  assert.equal(active(rows).length, 2);
  assert.match(chat("anggaran"), /70%/);
  assert.match(chat("anggaran", "A", new Date("2026-04-01")), /Belum/);
});
const settings = config({
  WHATSAPP_PHONE_ID: "123",
  WHATSAPP_TOKEN: "fake",
  META_APP_SECRET: "test-secret",
  VERIFY_TOKEN: "test-verify",
  OWNER_WA_ID: "62800000000",
  SPREADSHEET_ID: "fake",
  FAMILY_MEMBERS: "62800000001:B",
  GEMINI_API_KEY: "test",
});
const message = (id, body, from = "62800000000") => ({
  id,
  from,
  timestamp: String(+now / 1000),
  type: "text",
  text: { body },
});
function payload(...messages) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: { metadata: { phone_number_id: "123" }, messages },
          },
        ],
      },
    ],
  };
}
function fakeSheet() {
  const values = [];
  const sheet = spreadsheet(
    "fake",
    { getAccessToken: async () => "oauth" },
    async (url, options) => {
      assert.equal(options.headers.Authorization, "Bearer oauth");
      if (options.method === "GET") return Response.json({ values });
      assert.match(url, /valueInputOption=RAW/);
      const data = JSON.parse(options.body).values;
      values.push(...data);
      return Response.json({ updates: { updatedRows: data.length } });
    },
  );
  return { sheet, values };
}
test("webhook asli, token, HMAC, filter keluarga, retry serentak dan Sheets RAW", async (t) => {
  const { sheet, values } = fakeSheet();
  const replies = [];
  const app = server(
    settings,
    inbox(settings, sheet, async (dest, text) => replies.push([dest.to, text])),
  );
  await new Promise((resolve) => app.listen(0, "127.0.0.1", resolve));
  t.after(() => app.close());
  const url = "http://127.0.0.1:" + app.address().port + "/webhook";
  assert.equal(
    (
      await fetch(
        url + "?hub.mode=subscribe&hub.verify_token=x&hub.challenge=7",
      )
    ).status,
    403,
  );
  assert.equal(
    await (
      await fetch(
        url +
          "?hub.mode=subscribe&hub.verify_token=test-verify&hub.challenge=7",
      )
    ).text(),
    "7",
  );
  const body = JSON.stringify(
    payload(
      message("a", "gaji 1jt"),
      message("b", "kopi 20k", "62800000001"),
      message("c", "gaji 7jt", "unknown"),
    ),
  );
  const signature =
    "sha256=" +
    createHmac("sha256", settings.secret).update(body).digest("hex");
  const post = (sig) =>
    fetch(url, {
      method: "POST",
      body,
      headers: { "x-hub-signature-256": sig },
    });
  assert.equal((await post("sha256=" + "0".repeat(64))).status, 403);
  assert.equal(values.length, 0);
  const responses = await Promise.all([post(signature), post(signature)]);
  assert.ok(responses.every((r) => r.ok));
  assert.equal(values.length, 3);
  assert.equal(values[2][8], "B");
  assert.equal(totals(active(await sheet.read())).balance, 980000);
  assert.ok(replies.every(([to]) => settings.members.has(to)));
});
test("gangguan WhatsApp sesudah simpan tidak menggandakan transaksi", async () => {
  const { sheet } = fakeSheet();
  let fail = true;
  const receive = inbox(settings, sheet, async () => {
    if (fail) throw new Error("offline");
  });
  const data = payload(message("x", "makan 5k"));
  await assert.rejects(receive(data));
  fail = false;
  await receive(data);
  assert.equal((await sheet.read()).length, 1);
});
test("struk dari Meta melalui Gemini, hanya pemilik dapat konfirmasi sekali", async () => {
  const { sheet } = fakeSheet();
  const msg = { ...message("img", ""), type: "image", image: { id: "1" } };
  const fetchMock = async (url, options) => {
    if (String(url).startsWith("https://graph.facebook.com/"))
      return Response.json({
        file_size: 3,
        mime_type: "image/jpeg",
        url: "https://lookaside.fbsbx.com/photo",
      });
    if (String(url).startsWith("https://lookaside.fbsbx.com/"))
      return new Response("abc");
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(
      JSON.parse(options.body).contents[0].parts[1].inlineData.data,
      "YWJj",
    );
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  toko: "Toko Kopi",
                  kategori: "Makanan",
                  total: 34000,
                }),
              },
            ],
          },
        },
      ],
    });
  };
  const receive = inbox(
    settings,
    sheet,
    async () => {},
    (dest, m, d) => scan(dest, m, d, fetchMock),
  );
  await receive(payload(msg, message("z", "simpan struk", "62800000001")));
  assert.equal(active(await sheet.read()).length, 0);
  await receive(
    payload(message("ok", "simpan struk"), message("again", "simpan struk")),
  );
  assert.equal(totals(active(await sheet.read())).balance, -34000);
  await receive(
    payload(
      { ...msg, id: "img2" },
      message("no", "abaikan struk"),
      message("late", "simpan struk"),
    ),
  );
  assert.equal(active(await sheet.read()).length, 1);
  const draft = (await sheet.read())[0];
  assert.equal(
    handle(
      "simpan struk",
      [draft],
      "expired",
      new Date(+now + 900001),
      draft.member,
    ).additions.length,
    0,
  );
});
test("media di luar domain Meta tidak menerima token", async () => {
  let calls = 0;
  const draft = await scan(settings, { image: { id: "5" } }, now, async () => {
    calls++;
    return Response.json({
      url: "https://example.org/a",
      file_size: 1,
      mime_type: "image/jpeg",
    });
  });
  assert.equal(draft, null);
  assert.equal(calls, 1);
});
test("jadwal opt-in WIB, parameter template, restart dan opt-out", async () => {
  const { sheet } = fakeSheet();
  const sent = [];
  const reply = async (dest, text) =>
    send(dest, text, async (url, options) => {
      assert.match(url, /123\/messages$/);
      const data = JSON.parse(options.body);
      if (data.type === "template") sent.push(data.template);
      return Response.json({ messages: [{ id: "abc" }] });
    });
  const receive = inbox(settings, sheet, reply);
  await receive(
    payload(
      message("1", "kemarin makan 20k"),
      message("2", "laporan otomatis on"),
      message("3", "ingatkan 08:00 catat kopi"),
    ),
  );
  await receive.tick(now);
  assert.equal(sent.length, 0);
  await receive.tick(new Date("2026-03-01T00:00Z"));
  assert.equal(sent.length, 1);
  assert.deepEqual(
    sent[0].components[0].parameters.map((p) => p.text),
    ["2026-02-28", "Rp0", "Rp20.000", "−Rp20.000"],
  );
  await receive.tick(new Date("2026-03-01T01:00Z"));
  await inbox(settings, sheet, reply).tick(new Date("2026-03-01T01:01Z"));
  assert.equal(sent.length, 2);
  assert.equal(sent[1].name, "duwit_pengingat");
  await receive(
    payload(
      message("4", "hapus pengingat"),
      message("5", "laporan otomatis off"),
    ),
  );
  await receive.tick(new Date("2026-03-02T01:00Z"));
  assert.equal(sent.length, 2);
});
