import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { service } from "./mock.mjs";
const verifier = "a".repeat(64);
const challenge = createHash("sha256").update(verifier).digest("base64url");
const email = "duwit.test@gmail.com";
const client = "123-test.apps.googleusercontent.com";
function setup() {
  const identity = { email, sub: "user-1", email_verified: true };
  const calls = [];
  const server = service((url, options) => {
    calls.push({ url, options });
    const result =
      url === "https://oauth2.googleapis.com/token"
        ? { access_token: "test-only" }
        : identity;
    return {
      getResponseCode: () => 200,
      getContentText: () => JSON.stringify(result),
    };
  });
  server.props.set("GOOGLE_CLIENT_ID", client);
  server.props.set("GOOGLE_CLIENT_SECRET", "test-secret");
  const start = () => server.request({ action: "googleStart", challenge });
  const exchange = (state, params = {}) =>
    server.request({
      action: "googleExchange",
      state,
      verifier,
      code: "test-code",
      ...params,
    });
  return { ...server, identity, calls, start, exchange };
}
test("Google authenticates only through the configured endpoint and reuses the email account", () => {
  const { request, mail, props, start, exchange, calls } = setup();
  const otp = request({ email, action: "request" });
  const auth = request({
    email,
    action: "verify",
    challenge: otp.challenge,
    code: mail.get(email),
  });
  const box = {
    iv: "a".repeat(16),
    ciphertext: "a".repeat(32),
    salt: "a".repeat(22) + "==",
  };
  assert.equal(
    request({ action: "push", email, token: auth.token, version: 0, box })
      .status,
    "ok",
  );
  const challenge = start();
  assert.equal(challenge.client, client);
  const result = exchange(challenge.state, { email: "attacker@gmail.com" });
  assert.equal(result.email, email);
  assert.equal(result.snapshot.version, 1);
  assert.equal(
    request({ action: "pull", email, token: result.token }).status,
    "ok",
  );
  assert.doesNotMatch(
    JSON.stringify([challenge, result]),
    /test-secret|test-only/,
  );
  assert.equal(calls[0].options.payload.code_verifier, verifier);
  assert.equal(
    calls[0].options.payload.redirect_uri,
    "https://adityamka.github.io/duwit/",
  );
  assert.equal(
    calls[1].url,
    "https://openidconnect.googleapis.com/v1/userinfo",
  );
  assert.equal(calls[1].options.headers.Authorization, "Bearer test-only");
  assert.equal(exchange(challenge.state).status, "googleState");
  props.delete("GOOGLE_CLIENT_SECRET");
  assert.equal(start().status, "googleSetup");
});
test("Wrong verifier, expired flow, restricted or unverified email and different identity fail closed", () => {
  const { start, exchange, identity, advance, props, calls, mail } = setup();
  const { state } = start();
  assert.equal(
    exchange(state, { verifier: "b".repeat(64) }).status,
    "googleState",
  );
  advance(600001);
  assert.equal(exchange(state).status, "googleState");
  assert.equal(calls.length, 0);
  props.set("ALLOWED_EMAILS", "someone@example.com");
  assert.equal(exchange(start().state).status, "restricted");
  props.delete("ALLOWED_EMAILS");
  identity.email_verified = false;
  assert.equal(exchange(start().state).status, "googleIdentity");
  identity.email_verified = true;
  assert.equal(exchange(start().state).status, "ok");
  identity.sub = "new-user";
  assert.equal(exchange(start().state).status, "googleIdentity");
  assert.equal(mail.size, 0);
});
test("Safari handoff tickets are short-lived, PKCE-bound and restricted to the initiating flow", () => {
  const { start, exchange, advance, request } = setup();
  const issue = (state) =>
    request({ action: "googleHandoff", state, code: "returned-code" }).ticket;
  const { state } = start(),
    ticket = issue(state);
  assert.equal(exchange(start().state, { ticket }).status, "googleTicket");
  assert.equal(
    exchange(state, { ticket, verifier: "c".repeat(64) }).status,
    "googleState",
  );
  assert.equal(exchange(state, { ticket }).status, "ok");
  assert.equal(exchange(state, { ticket }).status, "googleState");
  const s = start().state,
    t = issue(s);
  advance(120001);
  assert.equal(exchange(s, { ticket: t }).status, "googleTicket");
});
