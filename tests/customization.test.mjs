import test from "node:test";
import assert from "node:assert/strict";
import { login, home, header } from "../docs/views.js";
import { newLedger, validateLedger } from "../docs/ledger.js";
import { paint } from "../docs/wallpaper.js";
import { readFileSync } from "node:fs";

test("Personal and shared balances have independent wallpapers and fallback defaults", () => {
  const first = newLedger(),
    second = newLedger();
  first.wallpaper = "bukit";
  second.wallpaper = "senja";
  const styles = new Map();
  const el = {
    style: {
      setProperty: (k, v) => styles.set(k, v),
      removeProperty: (k) => styles.delete(k),
    },
    classList: { toggle() {} },
  };
  for (const [book, shared] of [
    [first, false],
    [second, true],
  ]) {
    assert.match(home(book, false, shared), /data-do="wallpaper"/);
    paint(el, validateLedger(book).wallpaper);
    assert.equal(
      styles.get("--picture"),
      'url("./wallpapers/' + book.wallpaper + '.svg")',
    );
  }
  paint(el, undefined);
  assert.equal(styles.size, 0);
  assert.match(header({ name: "Budi" }, true), /Duwit Pribadi/);
  assert.match(header({ name: "Budi" }, false), /Duwit Bersama/);
  const serviceWorker = readFileSync(
    new URL("../docs/sw.js", import.meta.url),
    "utf8",
  );
  for (const name of ["senja", "bukit", "malam"]) {
    assert.ok(serviceWorker.includes("./wallpapers/" + name + ".svg"));
    assert.match(
      readFileSync(
        new URL("../docs/wallpapers/" + name + ".svg", import.meta.url),
        "utf8",
      ),
      /^<svg/,
    );
  }
});
test("Only known presets or bounded local JPEG data can be rendered", () => {
  const book = newLedger();
  for (const wallpaper of [
    null,
    {},
    "__proto__",
    "https://example.com/photo.png",
    "data:image/svg+xml,<svg/>",
    "data:image/jpeg;base64,/9j/" + "x".repeat(155000),
    'senja");url("https://example.org/',
  ]) {
    assert.throws(() => validateLedger({ ...book, wallpaper }));
  }
  validateLedger({ ...book, wallpaper: "data:image/jpeg;base64,/9j/AA==" });
});
test("Google is offered for both new and existing accounts and never replaces the vault password", () => {
  for (const mode of ["login", "signup"]) {
    const form = login(mode, false, false, true);
    assert.match(form, /data-do="google"/);
    assert.match(form, /name="email"/);
    const verified = login(mode, false, false, true, "test@gmail.com");
    assert.doesNotMatch(verified, /data-do="google"/);
    assert.match(verified, /readonly value="test@gmail.com"/);
    assert.match(verified, /Kata sandi Duwit/);
  }
  assert.doesNotMatch(login("migrate", false, true, true), /data-do="google"/);
});
