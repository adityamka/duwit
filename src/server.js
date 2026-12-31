import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { config, inbox, validSignature } from "./whatsapp.js";
import { spreadsheet } from "./sheets.js";

const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/ledger.js", ["ledger.js", "text/javascript"]],
  ["/style.css", ["style.css", "text/css"]],
]);

export function server(settings, receive) {
  return createServer(async (req, res) => {
    const respond = (status, body = "", type = "text/plain") => {
      res.writeHead(status, {
        "Content-Type": type + "; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
      });
      res.end(body);
    };
    try {
      const { pathname, searchParams: q } = new URL(
        req.url,
        "http://localhost",
      );
      if (req.method === "GET" && assets.has(pathname)) {
        const [name, type] = assets.get(pathname);
        return respond(
          200,
          await readFile(new URL("../public/" + name, import.meta.url)),
          type,
        );
      }
      if (req.method === "GET" && pathname === "/health")
        return respond(
          200,
          JSON.stringify({ mode: settings ? "whatsapp" : "demo" }),
          "application/json",
        );
      if (pathname !== "/webhook" || !settings) return respond(404);
      if (req.method === "GET") {
        return q.get("hub.mode") === "subscribe" &&
          q.get("hub.verify_token") === settings.verify &&
          q.has("hub.challenge")
          ? respond(200, q.get("hub.challenge"))
          : respond(403);
      }
      if (req.method !== "POST") return respond(405);
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 1048576) return respond(413);
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks);
      if (
        !validSignature(
          body,
          req.headers["x-hub-signature-256"],
          settings.secret,
        )
      )
        return respond(403);
      let payload;
      try {
        payload = JSON.parse(body);
      } catch {
        return respond(400);
      }
      await receive(payload);
      respond(200, "OK");
    } catch (error) {
      // Never log inbound financial data, bearer tokens or Google credentials.
      console.error(
        "Gagal memproses permintaan",
        /^(WhatsApp|Google Sheets) HTTP \d+$/.test(error.message)
          ? error.message
          : "",
      );
      respond(503);
    }
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const mode = process.env.MODE || "demo";
  if (!["demo", "whatsapp"].includes(mode))
    throw new Error("MODE tidak dikenal");
  const settings = mode === "whatsapp" ? config(process.env) : null;
  const receive = settings
    ? inbox(settings, spreadsheet(process.env.SPREADSHEET_ID))
    : null;
  if (receive) {
    let running = false;
    const run = async () => {
      if (running) return;
      running = true;
      try {
        await receive.tick();
      } catch {
        console.error("Gagal membaca jadwal");
      } finally {
        running = false;
      }
    };
    setInterval(run, 60000).unref();
    run();
  }
  const port = Number(process.env.PORT || 3000);
  server(settings, receive).listen(port, "0.0.0.0", () =>
    console.log("Duwit", mode, "port", port),
  );
}
