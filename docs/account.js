// Each profile has an independent password-derived, non-exportable encryption key.
// Names are local identifiers. No password or decryption key goes to the server.
const prefix = "duwit.account.v2.";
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
export const hasAccount = () =>
  Object.keys(localStorage).some((k) => k.startsWith(prefix));

export async function register(name, password, initialize) {
  const id = slot(name);
  if (!/^[\p{L}\p{N} ._-]{2,30}$/u.test(name.trim()))
    throw Error("Gunakan nama 2–30 karakter, misalnya Aditya.");
  if (password.trim().length < 10)
    throw Error("Gunakan kata sandi minimal 10 karakter.");
  if (localStorage.getItem(id) !== null)
    throw Error("Nama ini sudah dipakai di perangkat ini.");
  const salt = encode(bytes(16));
  const key = await derive(password, salt);
  const old = localStorage.getItem(legacy);
  const session = { id, key, salt, saved: null };
  const data = initialize(old ? JSON.parse(old) : null);
  await save(session, data, () => old === localStorage.getItem(legacy));
  // Remove plaintext only after a successful, durable replacement.
  if (old && localStorage.getItem(legacy) === old)
    localStorage.removeItem(legacy);
  return { session, data };
}
export async function unlock(name, password) {
  try {
    const id = slot(name),
      saved = localStorage.getItem(id);
    const { salt, iv, ciphertext } = JSON.parse(saved);
    const key = await derive(password, salt);
    const plain = await crypto.subtle.decrypt(
      params(id, iv),
      key,
      decode(ciphertext),
    );
    return {
      session: { id, key, salt, saved },
      data: JSON.parse(new TextDecoder().decode(plain)),
    };
  } catch {
    throw Error(
      "Nama atau kata sandi tidak cocok. Pastikan Anda memakai perangkat yang sama.",
    );
  }
}
export async function save(session, data, current) {
  const { id, key, salt } = session;
  const iv = encode(bytes(12));
  const ciphertext = encode(
    await crypto.subtle.encrypt(
      params(id, iv),
      key,
      utf8.encode(JSON.stringify(data)),
    ),
  );
  const text = JSON.stringify({ salt, iv, ciphertext });
  if (!current() || localStorage.getItem(id) !== session.saved)
    throw Error("Data berubah. Masuk kembali sebelum menyimpan.");
  try {
    localStorage.setItem(id, text);
  } catch {
    throw Error("Penyimpanan penuh. Unduh cadangan dan periksa ruang kosong.");
  }
  session.saved = text;
}
