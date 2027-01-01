import { newLedger, migrateLedger } from "./ledger.js";
// One encrypted local profile per email. The server only receives a sealed copy
// of the private ledger. Device sessions are kept separate from both.
const prefix = "duwit.account.v3.";
const v2 = "duwit.account.v2.";
const legacy = "duwit.book.v1";
const utf8 = new TextEncoder();
const slot = (name) => prefix + name.trim().normalize("NFC").toLowerCase();
const bytes = (size) => crypto.getRandomValues(new Uint8Array(size));
export const randomSecret = () =>
  Array.from(bytes(32), (n) => n.toString(16).padStart(2, "0")).join("");
function encode(data) {
  const u = new Uint8Array(data);
  let result = "";
  for (let n = 0; n < u.length; n += 8192)
    result += String.fromCharCode(...u.subarray(n, n + 8192));
  return btoa(result);
}
function decode(value) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
async function derive(password, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    utf8.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: decode(salt), iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
const params = (id, iv) => ({
  name: "AES-GCM",
  iv: decode(iv),
  additionalData: utf8.encode(id),
});
export const hasLegacy = () => localStorage.getItem(legacy) !== null;
export const oldAccount = () =>
  Object.keys(localStorage).some((k) => k.startsWith(v2));
export const hasAccount = () =>
  Object.keys(localStorage).some((k) => k.startsWith(prefix));
export const isLocal = (email) => localStorage.getItem(slot(email)) !== null;
export function address(value) {
  const email = value.trim().toLowerCase();
  if (
    email.length > 254 ||
    !/^[a-z0-9._%+\-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)
  )
    throw Error("Periksa alamat email Anda.");
  return email;
}
export async function seal(key, id, data) {
  const iv = encode(bytes(12));
  const ciphertext = encode(
    await crypto.subtle.encrypt(
      params(id, iv),
      key,
      utf8.encode(JSON.stringify(data)),
    ),
  );
  return { iv, ciphertext };
}
export async function openBox(key, id, { iv, ciphertext }) {
  try {
    const plain = await crypto.subtle.decrypt(
      params(id, iv),
      key,
      decode(ciphertext),
    );
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw Error("Kata sandi tidak cocok atau catatan tidak dapat dibuka.");
  }
}
export async function sharedKey(secret) {
  if (!/^[a-f0-9]{64}$/.test(secret)) throw Error("Kunci bersama tidak valid.");
  return crypto.subtle.importKey(
    "raw",
    Uint8Array.from(secret.match(/../g), (c) => parseInt(c, 16)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
}
export async function proof(code) {
  const digest = await crypto.subtle.digest("SHA-256", utf8.encode(code));
  return Array.from(new Uint8Array(digest), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
export async function backup(session, { name, email, personal }) {
  return {
    salt: session.salt,
    ...(await seal(session.key, session.id, { name, email, personal })),
  };
}
export async function unsealProfile(session, snapshot) {
  if (snapshot.box.salt !== session.salt)
    throw Error(
      "Akun di perangkat ini berbeda dari akun daring. Ekspor data Anda sebelum melanjutkan.",
    );
  const { name, email, personal } = await openBox(
    session.key,
    session.id,
    snapshot.box,
  );
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    slot(email) !== session.id
  )
    throw Error("Akun tidak cocok.");
  return {
    name,
    email,
    personal: migrateLedger(personal),
    version: snapshot.version,
    dirty: false,
  };
}
export async function recover(email, password, snapshot) {
  const id = slot(email),
    salt = snapshot.box.salt;
  const session = { id, salt, key: await derive(password, salt), saved: null };
  const data = await unsealProfile(session, snapshot);
  await save(session, data);
  return { session, data };
}
export async function register({ name, password, email, claim, previous }) {
  if (isLocal(email))
    throw Error("Email sudah ada di perangkat ini. Pilih Masuk.");
  name = name.trim();
  if (name.length < 2 || name.length > 30)
    throw Error("Gunakan nama 2–30 karakter.");
  if (password.trim().length < 10)
    throw Error("Gunakan kata sandi minimal 10 karakter.");
  const id = slot(email),
    salt = encode(bytes(16));
  const old = claim ? localStorage.getItem(legacy) : null;
  const original = old ? JSON.parse(old) : null;
  if (original && !Array.isArray(original.rows))
    throw Error("Catatan lama tidak dapat dibaca.");
  let personal;
  if (previous) {
    const keyId = v2 + name.normalize("NFC").toLowerCase();
    const file = JSON.parse(localStorage.getItem(keyId));
    if (!file)
      throw Error("Nama pengguna lama tidak ditemukan di perangkat ini.");
    const data = await openBox(await derive(password, file.salt), keyId, file);
    personal = data.personal;
  } else personal = newLedger(original);
  const data = {
    name,
    email,
    personal: migrateLedger(personal),
    version: 0,
    dirty: true,
  };
  const session = { id, key: await derive(password, salt), salt, saved: null };
  await save(
    session,
    data,
    () => !claim || old === localStorage.getItem(legacy),
  );
  if (old && localStorage.getItem(legacy) === old)
    localStorage.removeItem(legacy);
  return { session, data };
}
export async function unlock(email, password) {
  const id = slot(email),
    saved = localStorage.getItem(id);
  if (!saved) throw Error("Email belum terdaftar di perangkat ini.");
  const doc = JSON.parse(saved),
    salt = doc.salt,
    key = await derive(password, salt);
  const data = await openBox(key, id, doc);
  migrateLedger(data.personal);
  return { session: { id, key, salt, saved }, data };
}
export async function save(session, data, current = () => true) {
  const { id, key, salt } = session;
  const text = JSON.stringify({ salt, ...(await seal(key, id, data)) });
  if (!current() || localStorage.getItem(id) !== session.saved)
    throw Error("Data berubah. Buka ulang Duwit sebelum menyimpan.");
  try {
    localStorage.setItem(id, text);
  } catch {
    throw Error("Penyimpanan penuh. Unduh Excel dan periksa ruang kosong.");
  }
  session.saved = text;
}
// IndexedDB structured-clones a non-exportable CryptoKey, never the password.
function device(mode, action) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("duwit-sessions", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("active");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("active", mode);
        const op = action(tx.objectStore("active"));
        tx.oncomplete = () => resolve(op.result);
        tx.onabort = () => reject(tx.error);
      } catch (e) {
        reject(e);
      } finally {
        db.close();
      }
    };
  });
}
export const remember = ({ id, key, salt, token, server }) =>
  device("readwrite", (s) =>
    s.put(
      {
        id,
        key,
        salt,
        token,
        server,
        epoch: localStorage.getItem("duwit.logout"),
      },
      "login",
    ),
  );
export const forget = () => device("readwrite", (s) => s.delete("login"));
export async function restore() {
  const session = await device("readonly", (s) => s.get("login"));
  if (!session || session.epoch !== localStorage.getItem("duwit.logout"))
    return;
  const saved = localStorage.getItem(session.id);
  if (!saved) return;
  const data = await openBox(session.key, session.id, JSON.parse(saved));
  migrateLedger(data.personal);
  return { session: { ...session, saved }, data };
}
