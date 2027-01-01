import { serverURL } from "./config.js";
import { randomSecret, proof, seal, sharedKey, openBox } from "./account.js";
import { uid, newLedger, validateLedger } from "./ledger.js";
export const available =
  /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(
    serverURL,
  );
const messages = {
  googleSetup:
    "Masuk dengan Google belum aktif. Gunakan email untuk sementara.",
  googleToken:
    "Verifikasi Google gagal. Coba masuk lagi atau gunakan kode email.",
  googleIdentity:
    "Akun ini perlu verifikasi melalui email. Pilih masuk dengan email.",
  googleState:
    "Sesi Google sudah tidak berlaku. Silakan mulai lagi dari Duwit.",
  googleTicket: "Kode penghubung salah atau sudah lewat 2 menit. Coba kembali.",
  setup: "Layanan belum siap. Pemilik perlu menjalankan setupDuwit.",
  wait: "Tunggu satu menit sebelum meminta kode lagi.",
  email: "Periksa alamat email.",
  restricted: "Email ini belum diizinkan oleh pemilik Duwit.",
  quota: "Kuota email hari ini habis. Coba lagi besok.",
  code: "Kode salah atau kedaluwarsa. Coba lagi atau minta kode baru.",
  auth: "Sesi daring berakhir. Verifikasi ulang email di Akun.",
  unavailable:
    "Penerima harus sudah terdaftar, tersinkron, dan belum bergabung di buku lain.",
  self: "Masukkan email pengguna lain.",
  register: "Sinkronkan akun pribadi dahulu.",
  room: "Buku bersama tidak tersedia. Segarkan halaman.",
  size: "Data terlalu besar. Ekspor Excel untuk menyimpan salinan.",
  full: "Buku ini sudah memiliki dua pengelola.",
  invite: "Kode tidak berlaku. Periksa email penerima dan minta undangan baru.",
  conflict: "Catatan sudah berubah di perangkat lain.",
  last: "Buku bersama perlu satu pengelola.",
};
export async function post(action, fields) {
  if (!available)
    throw Error("Layanan email belum diaktifkan oleh pemilik Duwit.");
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 45000);
  let result;
  try {
    const response = await fetch(serverURL, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ ...fields, action }),
      signal: controller.signal,
    });
    result = await response.json();
  } catch {
    throw Error(
      "Layanan belum dapat dijangkau. Periksa internet dan coba lagi.",
    );
  } finally {
    clearTimeout(timer);
  }
  if (result?.status !== "ok")
    throw Object.assign(
      Error(
        messages[result?.status] ||
          "Layanan belum dapat memproses permintaan. Coba lagi.",
      ),
      { status: result?.status },
    );
  return result;
}
export const connected = (s) =>
  available && s?.server === serverURL && !!s.token;
export const api = (session, email, action, fields = {}) => {
  if (!connected(session)) throw Error("Buka Akun untuk memverifikasi email.");
  return post(action, { ...fields, email, token: session.token });
};
const wrap = (session, id, secret) =>
  seal(session.key, session.id + ":" + id, { secret });
export async function invite(session, email, target, room) {
  const id = room?.id || uid(),
    secret = room?.secret || randomSecret();
  const code = ["DW3", id, randomSecret().slice(0, 32), secret].join(".");
  const payload = { room: id, target, proof: await proof(code) };
  if (!room) {
    payload.wrap = await wrap(session, id, secret);
    payload.box = await seal(await sharedKey(secret), id, newLedger());
  }
  await api(session, email, "invite", payload);
  return code;
}
export async function join(session, email, input) {
  const code = input.trim();
  if (!/^DW3\.[a-f0-9-]{36}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(code))
    throw Error("Tempel kode lengkap yang dimulai dengan DW3.");
  const [, room, , secret] = code.split(".");
  await api(session, email, "join", {
    room,
    proof: await proof(code),
    wrap: await wrap(session, room, secret),
  });
}
export async function getRoom(session, email, previous) {
  const result = await api(session, email, "room", {
    version: previous?.version,
    room: previous?.id,
  });
  if (!result.room) return null;
  if (result.unchanged) return { ...previous, paired: result.paired };
  const id = result.room;
  const { secret } = await openBox(
    session.key,
    session.id + ":" + id,
    result.wrap,
  );
  const key = await sharedKey(secret);
  const ledger = validateLedger(await openBox(key, id, result.snapshot.box));
  return {
    id,
    secret,
    key,
    ledger,
    version: result.snapshot.version,
    paired: result.paired,
  };
}
