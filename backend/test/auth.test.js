"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createAuth } = require("../src/services/auth");
const { silent } = require("./helpers");

test("tokens expire and are bound to the secret", () => {
  let t = 0;
  const a = createAuth({ password: "pw", secret: "k1", ttlMs: 1000, now: () => t, log: silent });
  const b = createAuth({ password: "pw", secret: "k2", ttlMs: 1000, now: () => t, log: silent });
  const { token } = a.login("pw");
  assert.equal(a.verify(token), true);
  assert.equal(b.verify(token), false);
  assert.equal(a.verify(token.replace(/.$/, (c) => (c === "A" ? "B" : "A"))), false);
  t = 2000;
  assert.equal(a.verify(token), false);
});

test("wrong password returns null", () => {
  const a = createAuth({ password: "pw", secret: "k", log: silent });
  assert.equal(a.login("nope"), null);
  assert.equal(a.verify("garbage"), false);
  assert.equal(a.verify(undefined), false);
});
