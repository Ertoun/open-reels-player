"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createResolver } = require("../src/services/ytdlp");
const { silent } = require("./helpers");

function fakeRun(outputs) {
  const calls = [];
  const run = (bin, args, opts, cb) => {
    calls.push({ bin, args, opts });
    const out = outputs.shift();
    setImmediate(() => (out instanceof Error ? cb(out, "", out.stderr || "") : cb(null, out, "")));
  };
  return { run, calls };
}

test("calls yt-dlp without a shell, URL as a single argument after --", async () => {
  const { run, calls } = fakeRun(["https://cdn.example/a.mp4\n"]);
  const r = createResolver({ run, cookiesFile: "/tmp/c.txt", log: silent });
  const url = "https://www.instagram.com/p/$(touch /tmp/pwn)/";
  assert.equal(await r.resolve(url), "https://cdn.example/a.mp4");
  const { args } = calls[0];
  assert.equal(args.at(-1), url);
  assert.equal(args.at(-2), "--");
  assert.ok(args.includes("--cookies"));
});

test("caches results and de-duplicates concurrent lookups", async () => {
  let t = 0;
  const { run, calls } = fakeRun(["https://cdn.example/a.mp4", "https://cdn.example/b.mp4"]);
  const r = createResolver({ run, ttlMs: 1000, now: () => t, log: silent });
  const [a, b] = await Promise.all([r.resolve("https://x/1"), r.resolve("https://x/1")]);
  assert.equal(a, b);
  assert.equal(await r.resolve("https://x/1"), "https://cdn.example/a.mp4");
  assert.equal(calls.length, 1);
  t = 5000; // expired
  assert.equal(await r.resolve("https://x/1"), "https://cdn.example/b.mp4");
  assert.equal(calls.length, 2);
});

test("maps yt-dlp failures to stable error codes", async () => {
  const cases = [
    [Object.assign(new Error("x"), { code: "ENOENT" }), "YTDLP_MISSING"],
    [Object.assign(new Error("x"), { killed: true }), "TIMEOUT"],
    [Object.assign(new Error("x"), { stderr: "ERROR: [Instagram] login required" }), "PLATFORM_AUTH"],
    [Object.assign(new Error("x"), { stderr: "ERROR: This video is private" }), "VIDEO_UNAVAILABLE"],
    [Object.assign(new Error("x"), { stderr: "boom" }), "RESOLVE_FAILED"],
  ];
  for (const [err, code] of cases) {
    const { run } = fakeRun([err]);
    const r = createResolver({ run, log: silent });
    await assert.rejects(r.resolve("https://x/" + code), (e) => e.code === code);
  }
});

test("rejects output that is not a URL", async () => {
  const { run } = fakeRun(["WARNING: something\n"]);
  const r = createResolver({ run, log: silent });
  await assert.rejects(r.resolve("https://x/y"), (e) => e.code === "RESOLVE_FAILED");
});

test("the command line in err.message (which mentions --cookies) does not skew classification", async () => {
  const err = Object.assign(new Error("Command failed: yt-dlp --cookies /tmp/c.txt -g -- https://x"), {
    stderr: "ERROR: [generic] An extractor error has occurred. (caused by KeyError('$'))",
  });
  const { run } = fakeRun([err]);
  const r = createResolver({ run, log: silent });
  await assert.rejects(r.resolve("https://x/z"), (e) => e.code === "RESOLVE_FAILED");
});

test("Instagram's 'not available, rate-limit reached or login required' is an auth problem", async () => {
  const err = Object.assign(new Error("x"), {
    stderr: "ERROR: [Instagram] DU3llLqDN3r: Requested content is not available, rate-limit reached or login required. Use --cookies-from-browser or --cookies for the authentication.",
  });
  const { run } = fakeRun([err]);
  const r = createResolver({ run, log: silent });
  await assert.rejects(r.resolve("https://x/ig"), (e) => e.code === "PLATFORM_AUTH");
});
