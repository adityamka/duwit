// Run the actual Apps Script against isolated in-memory doubles for Google services.
import vm from "node:vm";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export function service(initial = []) {
  const props = new Map([["key", "secret"]]);
  const tables = new Map([["Transaksi", initial]]),
    cache = new Map();
  function sheet(name) {
    if (!tables.has(name)) tables.set(name, []);
    const grid = () => tables.get(name);
    return {
      getLastRow: () =>
        grid().findLastIndex((row) => row.some((cell) => cell !== "")) + 1,
      getLastColumn: () => grid()[0]?.length,
      getMaxRows: () => 1000,
      setFrozenRows() {},
      setColumnWidth() {},
      getRange: (r, c, height, width) => ({
        setValues(values) {
          if (
            height !== values.length ||
            values.some((row) => row.length !== width)
          )
            throw Error("inconsistent dimensions");
          tables.set(name, structuredClone(values));
        },
        getValues: () =>
          grid()
            .slice(r - 1, r - 1 + height)
            .map((row) => row.slice(c - 1, c - 1 + width)),
        setFontWeight() {
          return this;
        },
        setBackground() {
          return this;
        },
        setFontColor() {},
        setNumberFormat() {},
      }),
    };
  }
  let prices = [];
  const ctx = vm.createContext({
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => props.get(k),
        setProperty: (k, v) => props.set(k, v),
      }),
    },
    LockService: {
      getScriptLock: () => ({
        waitLock() {},
        hasLock: () => true,
        releaseLock() {},
      }),
    },
    SpreadsheetApp: {
      openById: () => ({
        getSheetByName: (n) => (tables.has(n) ? sheet(n) : null),
        insertSheet: sheet,
      }),
      flush() {},
    },
    ContentService: {
      createTextOutput: (str) => ({ setMimeType: () => JSON.parse(str) }),
      MimeType: { JSON: "json" },
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: "sha256" },
      computeDigest: (algo, string) => createHash(algo).update(string).digest(),
      base64Encode: (bytes) => bytes.toString("base64"),
    },
    CacheService: {
      getScriptCache: () => ({
        put: (k, v) => cache.set(k, v),
        get: (k) => cache.get(k),
      }),
    },
    UrlFetchApp: {
      fetch: () => ({
        getResponseCode: () => 200,
        getContentText: () => JSON.stringify({ shopping_results: prices }),
      }),
    },
  });
  vm.runInContext(
    readFileSync(new URL("./Duwit.gs", import.meta.url), "utf8"),
    ctx,
  );
  const request = (body) =>
    ctx.doPost({ postData: { contents: JSON.stringify(body) } });
  return {
    props,
    request,
    post: (body) => request(body).status,
    grid: (name = "Transaksi") => tables.get(name),
    offers: (list) => {
      prices = list;
      props.set("SERPAPI_KEY", "mock");
    },
  };
}
