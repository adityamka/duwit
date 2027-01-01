import vm from "node:vm";
import { readFileSync } from "node:fs";
import { randomUUID, createHash } from "node:crypto";
export function service(fetchGoogle) {
  const cached = new Map();
  const props = new Map(),
    files = new Map(),
    mail = new Map();
  const store = {
    getProperty: (k) => props.get(k) ?? null,
    setProperty: (k, v) => props.set(k, v),
    setProperties: (obj) =>
      Object.entries(obj).forEach(([k, v]) => props.set(k, v)),
    deleteProperty: (k) => props.delete(k),
  };
  let now = Date.now();
  const ctx = vm.createContext({
    console: { log() {} },
    Date: { now: () => now },
    UrlFetchApp: { fetch: fetchGoogle },
    CacheService: {
      getScriptCache: () => ({
        get: (key) =>
          cached.get(key)?.until > now ? cached.get(key).value : null,
        put: (key, value, ttl) =>
          cached.set(key, { value, until: now + ttl * 1000 }),
        remove: (key) => cached.delete(key),
      }),
    },
    MailApp: {
      sendEmail: (email, sub, body) =>
        mail.set(email, body.match(/[A-F0-9]{8}/)[0]),
      getRemainingDailyQuota: () => 100,
    },
    LockService: {
      getScriptLock: () => ({
        waitLock() {},
        hasLock: () => true,
        releaseLock() {},
      }),
    },
    ContentService: {
      createTextOutput: (value) => ({ setMimeType: () => value }),
      MimeType: { JSON: "json" },
    },
    PropertiesService: { getScriptProperties: () => store },
    Utilities: {
      getUuid: randomUUID,
      DigestAlgorithm: {},
      Charset: {},
      computeDigest: (_, s) => createHash("sha256").update(s).digest(),
      base64EncodeWebSafe: (b) => b.toString("base64url"),
    },
    DriveApp: {
      createFolder: () => ({ getId: () => randomUUID() }),
      getFolderById: () => ({
        createFile: (_, text) => {
          const id = randomUUID();
          files.set(id, text);
          return { getId: () => id };
        },
      }),
      getFileById: (id) => ({
        getBlob: () => ({ getDataAsString: () => files.get(id) }),
        setContent: (s) => files.set(id, s),
      }),
    },
  });
  vm.runInContext(
    readFileSync(new URL("../server/Duwit.gs", import.meta.url), "utf8"),
    ctx,
  );
  ctx.setupDuwit();
  return {
    props,
    files,
    mail,
    advance: (ms) => (now += ms),
    request: (data) =>
      JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(data) } })),
  };
}
