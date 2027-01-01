// Run manually on deployment. Missing email stops dispatch_ before any lookup,
// mail request or financial data operation. Never log response URLs or bodies.
import { serverURL } from "../docs/config.js";
import { available } from "../docs/connect.js";

if (!available)
  throw Error("Set the Apps Script web app URL in docs/config.js.");
const origin = "https://adityamka.github.io";
const response = await fetch(serverURL, {
  method: "POST",
  credentials: "omit",
  headers: { Origin: origin, "Content-Type": "text/plain;charset=UTF-8" },
  body: JSON.stringify({ action: "pull" }),
  signal: AbortSignal.timeout(45000),
});
if (!response.ok) throw Error("Apps Script HTTP " + response.status);
const result = await response.json().catch(() => null);
if (result?.status === "setup") throw Error("Run setupDuwit in Apps Script.");
if (result?.status !== "email")
  throw Error(
    "Unexpected response. Check the deployed script and anonymous access.",
  );
if (
  !["*", origin].includes(response.headers.get("access-control-allow-origin"))
)
  throw Error("Apps Script response does not allow the GitHub Pages origin.");
console.log(
  "Duwit received the expected validation response from Apps Script.",
);

// An optional check of the public Google client setup. The transient challenge
// is never redeemed, and the test does not start a Google user session.
const google = await fetch(serverURL, {
  method: "POST",
  credentials: "omit",
  headers: { Origin: origin, "Content-Type": "text/plain;charset=UTF-8" },
  body: JSON.stringify({ action: "googleStart", challenge: "A".repeat(43) }),
  signal: AbortSignal.timeout(45000),
});
const config = await google.json().catch(() => null);
if (config?.status === "email")
  console.log("Google sign-in pending: update the Apps Script deployment.");
else if (config?.status === "googleSetup")
  console.log("Google sign-in pending: set the OAuth client properties.");
else if (
  config?.status === "ok" &&
  /^[\w-]+\.apps\.googleusercontent\.com$/.test(config.client) &&
  /^[a-f0-9]{64}$/.test(config.state)
)
  console.log(
    "Google sign-in configuration detected. A live sign-in still needs user consent.",
  );
else throw Error("Unexpected Google sign-in configuration response.");
