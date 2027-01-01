import { randomSecret } from "./account.js";
import { post } from "./connect.js";
const key = "duwit.oauth.pending";
export const redirect = "https://adityamka.github.io/duwit/";
export const clearGoogle = () => sessionStorage.removeItem(key);

export function pendingGoogle() {
  const pending = JSON.parse(sessionStorage.getItem(key) || "null");
  if (!pending || pending.expires < Date.now()) {
    clearGoogle();
    return null;
  }
  return pending;
}
export async function startGoogle(mode) {
  const verifier = randomSecret();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
  const { client, state } = await post("googleStart", { challenge });
  if (
    !/^[a-f0-9]{64}$/.test(state) ||
    !/^[\w-]+\.apps\.googleusercontent\.com$/.test(client)
  )
    throw Error("Konfigurasi Google tidak valid.");
  sessionStorage.setItem(
    key,
    JSON.stringify({ verifier, mode, state, expires: Date.now() + 600000 }),
  );
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: client,
    redirect_uri: redirect,
    response_type: "code",
    scope: "openid email",
    prompt: "select_account",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return url.href;
}
// Strip the callback immediately. Never include codes in the app's stored profile.
export function googleCallback() {
  const q = new URLSearchParams(location.search);
  if (!q.has("state") || !(q.has("code") || q.has("error"))) return null;
  history.replaceState(null, "", location.pathname);
  return { state: q.get("state"), code: q.get("code"), error: q.get("error") };
}
export async function exchangeGoogle({ state, code, ticket }) {
  const pending = pendingGoogle();
  if (!pending || pending.state !== state)
    throw Error("Sesi Google berakhir. Mulai kembali di perangkat ini.");
  if (!ticket) clearGoogle();
  const result = await post("googleExchange", {
    state,
    verifier: pending.verifier,
    code,
    ticket,
  });
  clearGoogle();
  return result;
}
