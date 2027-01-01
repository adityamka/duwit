// Run manually on deployment. Missing email stops dispatch_ before any lookup,
// mail request or financial data operation. Never log response URLs or bodies.
import { serverURL } from "../docs/config.js";
import { available } from "../docs/connect.js";

if (!available) throw Error("Set the Apps Script web app URL in docs/config.js.");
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
  throw Error("Unexpected response. Check the deployed script and anonymous access.");
if (!["*", origin].includes(response.headers.get("access-control-allow-origin")))
  throw Error("Apps Script response does not allow the GitHub Pages origin.");
console.log("Duwit received the expected validation response from Apps Script.");
