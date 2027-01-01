import { createHmac, timingSafeEqual } from "node:crypto";
import { handle } from "../public/ledger.js";

import { scan, preview } from "./receipt.js";
import { scheduled } from "./schedule.js";

export function config(env) {
  const keys = [
    "WHATSAPP_TOKEN",
    "WHATSAPP_PHONE_ID",
    "META_APP_SECRET",
    "VERIFY_TOKEN",
    "OWNER_WA_ID",
    "SPREADSHEET_ID",
  ];
  for (const key of keys) if (!env[key]?.trim()) throw new Error("Isi " + key);
  const version = env.GRAPH_VERSION || "v23.0";
  if (
    !/^v\d+\.\d+$/.test(version) ||
    !/^\d+$/.test(env.WHATSAPP_PHONE_ID) ||
    !/^\d{8,15}$/.test(env.OWNER_WA_ID)
  )
    throw new Error("Periksa versi API dan ID WhatsApp");
  const members = new Map([[env.OWNER_WA_ID, "Pemilik"]]);
  for (const pair of (env.FAMILY_MEMBERS || "").split(",").filter(Boolean)) {
    const match = pair.trim().match(/^(\d{8,15}):([\p{L}][\p{L} ]{0,23})$/u);
    if (
      !match ||
      members.has(match[1]) ||
      [...members.values()].includes(match[2]) ||
      members.size >= 12
    )
      throw new Error("Periksa FAMILY_MEMBERS");
    members.set(match[1], match[2]);
  }
  return {
    phone: env.WHATSAPP_PHONE_ID,
    members,
    gemini: env.GEMINI_API_KEY,
    model: env.GEMINI_MODEL || "gemini-2.5-flash",
    token: env.WHATSAPP_TOKEN,
    secret: env.META_APP_SECRET,
    verify: env.VERIFY_TOKEN,
    version,
  };
}

export function validSignature(body, header, secret) {
  if (!/^sha256=[a-f0-9]{64}$/.test(header || "")) return false;
  return timingSafeEqual(
    createHmac("sha256", secret).update(body).digest(),
    Buffer.from(header.slice(7), "hex"),
  );
}

export async function send(config, text, request = fetch) {
  const response = await request(
    `https://graph.facebook.com/${config.version}/${config.phone}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + config.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: config.to,
        ...(typeof text === "string"
          ? { type: "text", text: { body: text, preview_url: false } }
          : { type: "template", template: text }),
      }),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!response.ok) throw new Error("WhatsApp HTTP " + response.status);
}

// All read–append sequences run serially within this one server process.
export function inbox(config, sheet, reply = send, readReceipt = scan) {
  let queue = Promise.resolve();
  function enqueue(fn) {
    const task = queue.then(fn);
    queue = task.catch(() => {});
    return task;
  }
  async function processMessage(msg) {
    const dest = {
      ...config,
      to: msg.from,
      member: config.members.get(msg.from),
    };
    const now = new Date(Number(msg.timestamp) * 1000);
    if (!Number.isFinite(+now)) return;
    if (msg.type === "image" && msg.image?.id) {
      if (!config.gemini)
        return reply(
          dest,
          "Pemindaian struk belum aktif. Ketik transaksi secara manual.",
        );
      const rows = await sheet.read();
      const previous = rows.find((r) => r.id === msg.id);
      const draft = previous ?? (await readReceipt(dest, msg, now));
      if (!draft)
        return reply(
          dest,
          "Struk tidak terbaca. Coba foto lebih jelas atau ketik transaksi.",
        );
      if (!previous) await sheet.write([draft]);
      return reply(dest, preview(draft));
    }
    if (msg.type !== "text" || typeof msg.text?.body !== "string")
      return reply(dest, "Kirim teks atau foto struk.");
    const rows = await sheet.read();
    const result = handle(msg.text.body, rows, msg.id, now, dest.member);
    await sheet.write(result.additions);
    await reply(dest, result.reply);
  }
  async function receive(payload) {
    if (payload?.object !== "whatsapp_business_account") return;
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        if (
          change.field !== "messages" ||
          change.value?.metadata?.phone_number_id !== config.phone
        )
          continue;
        for (const msg of change.value.messages ?? []) {
          if (
            !config.members.has(msg.from) ||
            typeof msg.id !== "string" ||
            !msg.id
          )
            continue;
          await enqueue(() => processMessage(msg));
        }
      }
    }
  }
  receive.tick = (now = new Date()) =>
    enqueue(async () => {
      const rows = await sheet.read();
      for (const [to, member] of config.members) {
        for (const job of scheduled(rows, member, now)) {
          try {
            await reply({ ...config, to, member }, job.template);
            await sheet.write([job.marker]);
          } catch {
            console.error("Pengiriman otomatis gagal:", job.template.name);
          }
        }
      }
    });
  return receive;
}
