import { test } from "node:test";
import assert from "node:assert/strict";
import { service } from "./mock.mjs";
const box = {
  iv: "a".repeat(16),
  ciphertext: "a".repeat(32),
  salt: "a".repeat(22) + "==",
};
const email = "one@example.com";
test("Email verification is limited, expires and cannot be replayed", () => {
  const { request, mail, advance, props } = service();
  props.set("ALLOWED_EMAILS", email);
  const send = () => request({ action: "request", email });
  assert.equal(
    request({ action: "request", email: "nobody@example.com" }).status,
    "restricted",
  );
  let challenge = send().challenge;
  assert.equal(send().status, "wait");
  const verify = (code = mail.get(email)) =>
    request({ action: "verify", email, challenge, code });
  for (let i = 0; i < 5; i++) assert.equal(verify("invalid").status, "code");
  assert.equal(verify().status, "code");
  advance(61000);
  challenge = send().challenge;
  advance(600001);
  assert.equal(verify().status, "code");
  challenge = send().challenge;
  const { token } = verify();
  assert.ok(token);
  assert.equal(verify().status, "code");
  assert.equal(request({ action: "logout", token, email }).status, "ok");
  assert.equal(request({ action: "pull", token, email }).status, "auth");
});
test("Two equal managers, private accounts, expiring invitations and optimistic writes", () => {
  const { request, mail, advance } = service();
  function register(email) {
    const { challenge } = request({ action: "request", email });
    const { token } = request({
      action: "verify",
      email,
      challenge,
      code: mail.get(email),
    });
    const act = (action, args = {}) =>
      request({ action, token, email, ...args });
    assert.equal(act("push", { version: 0, box }).version, 1);
    return act;
  }
  const target = "two@example.com",
    a = register(email),
    b = register(target),
    c = register("three@example.com");
  assert.equal(b("pull", { email }).status, "auth");
  assert.equal(a("push", { version: 0, box }).status, "conflict");
  const room = crypto.randomUUID(),
    params = { room, proof: "a".repeat(64), wrap: box, box, target };
  assert.equal(
    a("invite", { ...params, target: "absent@example.com" }).status,
    "unavailable",
  );
  assert.equal(a("invite", params).status, "ok");
  assert.equal(c("join", params).status, "invite");
  assert.equal(
    b("join", { ...params, proof: "z".repeat(64) }).status,
    "invite",
  );
  advance(900001);
  assert.equal(b("join", params).status, "invite");
  a("invite", params);
  a("cancel", { room });
  assert.equal(b("join", params).status, "invite");
  a("invite", params);
  assert.equal(b("join", params).status, "ok");
  assert.equal(c("room", { room }).status, "room");
  assert.equal(c("sharedWrite", { room, box, version: 1 }).status, "room");
  assert.equal(a("room").paired, true);
  assert.equal(
    a("invite", { ...params, target: "three@example.com" }).status,
    "full",
  );
  assert.equal(b("sharedWrite", { room, box, version: 1 }).version, 2);
  assert.equal(a("sharedWrite", { room, box, version: 1 }).status, "conflict");
  assert.equal(a("sharedWrite", { room, box, version: 2 }).version, 3);
  assert.equal(b("room").snapshot.version, 3);
  assert.equal(a("leave", { room }).status, "ok");
  assert.equal(a("room", { room }).status, "room");
  assert.equal(b("room").paired, false);
});
