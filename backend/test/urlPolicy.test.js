"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeVideoUrl, normalizeTags } = require("../src/services/urlPolicy");

const HOSTS = ["instagram.com", "youtube.com", "youtu.be"];

test("accepts allowlisted https URLs and strips tracking params", () => {
  const r = normalizeVideoUrl("https://www.instagram.com/reel/ABC/?igsh=xyz&utm_source=ig#frag", HOSTS);
  assert.equal(r.ok, true);
  assert.equal(r.url, "https://www.instagram.com/reel/ABC/");
});

test("rejects other hosts, look-alike hosts and non-https", () => {
  for (const url of [
    "https://evil.com/video.mp4",
    "https://instagram.com.evil.com/p/x",
    "https://notinstagram.com/p/x",
    "http://www.instagram.com/p/x",
    "file:///etc/passwd",
    "https://169.254.169.254/latest/meta-data",
    "https://user:pass@instagram.com/p/x",
    "https://instagram.com:8443/p/x",
  ]) {
    assert.equal(normalizeVideoUrl(url, HOSTS).ok, false, url);
  }
});

test("rejects garbage and missing input", () => {
  for (const v of [undefined, "", "   ", "not a url", 42, "x".repeat(3000)]) {
    assert.equal(normalizeVideoUrl(v, HOSTS).ok, false);
  }
});

test("shell metacharacters stay inert: they only ever reach execFile as one argv entry", () => {
  const r = normalizeVideoUrl("https://www.instagram.com/p/$(id)`id`;id/", HOSTS);
  // The URL may be valid; what matters is it is passed without a shell (see ytdlp.test.js).
  assert.equal(r.ok, true);
});

test("normalizeTags lowercases, trims, de-duplicates and caps", () => {
  assert.equal(normalizeTags(" Volley, passe ,volley,, EXO "), "volley, passe, exo");
  assert.equal(normalizeTags(["a", "B"]), "a, b");
  assert.equal(normalizeTags(undefined), "");
  assert.equal(normalizeTags(Array.from({ length: 20 }, (_, i) => `t${i}`)).split(", ").length, 10);
});
