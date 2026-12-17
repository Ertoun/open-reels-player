"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { buildApp } = require("./helpers");

const IG = "https://www.instagram.com/p/ABC123/";

async function login(app, password = "test-password") {
  const res = await request(app).post("/api/auth/login").send({ password });
  return res.body.token;
}

test("health reports store and admin status", async () => {
  const { app } = await buildApp();
  const res = await request(app).get("/health").expect(200);
  assert.equal(res.body.store, "json");
  assert.equal(res.body.admin, true);
});

test("login: wrong password 401, right password gives a working token", async () => {
  const { app } = await buildApp();
  await request(app).post("/api/auth/login").send({ password: "Azeroth" }).expect(401);
  const token = await login(app);
  assert.match(token, /^[\w-]+\.[\w-]+$/);
  await request(app).get("/api/submissions").set("Authorization", `Bearer ${token}`).expect(200);
});

test("the old hardcoded token no longer works", async () => {
  const { app } = await buildApp();
  await request(app).get("/api/submissions").set("Authorization", "Bearer Azeroth-Session-Token").expect(401);
});

test("admin is disabled when ADMIN_PASSWORD is empty", async () => {
  const { app } = await buildApp({ env: { ADMIN_PASSWORD: "" } });
  await request(app).post("/api/auth/login").send({ password: "anything" }).expect(503);
});

test("login is rate limited", async () => {
  const { app } = await buildApp({ env: { RATE_LIMIT_LOGIN_PER_15MIN: "3" } });
  for (let i = 0; i < 3; i++) await request(app).post("/api/auth/login").send({ password: "x" }).expect(401);
  await request(app).post("/api/auth/login").send({ password: "x" }).expect(429);
});

test("video CRUD: one video at a time, validated, admin only", async () => {
  const { app } = await buildApp({ seed: [{ id: "1", title: "Seed", url: "https://www.instagram.com/p/SEED/", tags: "volley" }] });
  await request(app).post("/api/videos").send({ title: "x", url: IG }).expect(401);

  const auth = { Authorization: `Bearer ${await login(app)}` };
  await request(app).post("/api/videos").set(auth).send({ title: "x", url: "https://evil.com/a.mp4" }).expect(400);
  await request(app).post("/api/videos").set(auth).send({ title: "", url: IG }).expect(400);

  const created = await request(app).post("/api/videos").set(auth).send({ title: " New ", url: IG + "?igsh=1", tags: "A, b" }).expect(201);
  assert.equal(created.body.title, "New");
  assert.equal(created.body.url, IG);
  assert.equal(created.body.tags, "a, b");
  await request(app).post("/api/videos").set(auth).send({ title: "dup", url: IG }).expect(409);

  const list = await request(app).get("/api/playlists").expect(200);
  assert.deepEqual(list.body.map((v) => v.title), ["New", "Seed"]);

  const updated = await request(app).put(`/api/videos/${created.body.id}`).set(auth).send({ title: "Renamed" }).expect(200);
  assert.equal(updated.body.title, "Renamed");
  assert.equal(updated.body.url, IG);

  await request(app).delete(`/api/videos/${created.body.id}`).set(auth).expect(204);
  await request(app).delete(`/api/videos/${created.body.id}`).set(auth).expect(404);
  assert.equal((await request(app).get("/api/videos")).body.length, 1);
});

test("the destructive bulk POST /api/playlists is gone", async () => {
  const { app } = await buildApp();
  const auth = { Authorization: `Bearer ${await login(app)}` };
  await request(app).post("/api/playlists").set(auth).send([]).expect(404);
});

test("submissions: validate, de-duplicate, approve, reject", async () => {
  const { app } = await buildApp();
  await request(app).post("/api/submissions").send({ title: "t", url: "https://evil.com/x" }).expect(400);
  await request(app).post("/api/submissions").send({ title: "t", url: IG }).expect(201);
  await request(app).post("/api/submissions").send({ title: "t", url: IG }).expect(409);
  await request(app).post("/api/submissions").send({ title: "t2", url: "https://youtu.be/abc" }).expect(201);

  await request(app).get("/api/submissions").expect(401);
  const auth = { Authorization: `Bearer ${await login(app)}` };
  const pending = (await request(app).get("/api/submissions").set(auth).expect(200)).body;
  assert.equal(pending.length, 2);

  const sub = pending.find((s) => s.url === IG);
  await request(app).post(`/api/submissions/${sub.id}/approve`).set(auth).expect(200);
  const other = pending.find((s) => s.url !== IG);
  await request(app).delete(`/api/submissions/${other.id}`).set(auth).expect(200);

  assert.equal((await request(app).get("/api/submissions").set(auth)).body.length, 0);
  assert.equal((await request(app).get("/api/videos")).body[0].url, IG);
  // Already in the library now
  await request(app).post("/api/submissions").send({ title: "t", url: IG }).expect(409);
});

test("submissions are rate limited", async () => {
  const { app } = await buildApp({ env: { RATE_LIMIT_SUBMISSIONS_PER_HOUR: "1" } });
  await request(app).post("/api/submissions").send({ title: "t", url: IG }).expect(201);
  await request(app).post("/api/submissions").send({ title: "t", url: IG + "x/" }).expect(429);
});

test("stream: rejects non-allowlisted URLs (no open proxy)", async () => {
  let called = false;
  const { app } = await buildApp({ fetchImpl: async () => { called = true; } });
  await request(app).get("/api/stream").query({ url: "https://evil.com/a.mp4" }).expect(400);
  await request(app).get("/api/stream").query({ url: "http://127.0.0.1:22" }).expect(400);
  await request(app).get("/api/stream").expect(400);
  assert.equal(called, false);
});

test("stream: proxies bytes and forwards Range", async () => {
  let seen;
  const fetchImpl = async (url, opts) => {
    seen = { url, opts };
    return new Response("abc", {
      status: 206,
      headers: { "content-type": "video/mp4", "content-range": "bytes 0-2/10", "accept-ranges": "bytes" },
    });
  };
  const { app } = await buildApp({ fetchImpl });
  const res = await request(app).get("/api/stream").query({ url: IG }).set("Range", "bytes=0-2").expect(206);
  assert.equal(res.headers["content-range"], "bytes 0-2/10");
  assert.equal(seen.url, "https://cdn.example/video.mp4");
  assert.equal(seen.opts.headers.Range, "bytes=0-2");
  assert.equal(seen.opts.headers.Referer, "https://www.instagram.com/");
});

test("stream: re-resolves once when the cached media URL expired", async () => {
  let resolves = 0;
  let invalidated = 0;
  const resolver = {
    resolve: async () => `https://cdn.example/${++resolves}.mp4`,
    invalidate: () => invalidated++,
    stats: () => ({}),
  };
  const fetchImpl = async (url) => (url.endsWith("1.mp4") ? new Response("", { status: 403 }) : new Response("ok", { status: 200 }));
  const { app } = await buildApp({ resolver, fetchImpl });
  await request(app).get("/api/stream").query({ url: IG }).expect(200);
  assert.equal(resolves, 2);
  assert.equal(invalidated, 1);
});

test("stream: resolver errors come back as JSON codes", async () => {
  const { HttpError } = require("../src/services/errors");
  const resolver = {
    resolve: async () => { throw new HttpError(502, "PLATFORM_AUTH", "cookies"); },
    invalidate() {},
    stats: () => ({}),
  };
  const { app } = await buildApp({ resolver });
  const res = await request(app).get("/api/stream").query({ url: IG }).expect(502);
  assert.equal(res.body.error, "PLATFORM_AUTH");
});

test("CORS only allows configured origins", async () => {
  const { app } = await buildApp();
  const ok = await request(app).get("/health").set("Origin", "https://ertoun.github.io");
  assert.equal(ok.headers["access-control-allow-origin"], "https://ertoun.github.io");
  const bad = await request(app).get("/health").set("Origin", "https://evil.example");
  assert.equal(bad.headers["access-control-allow-origin"], undefined);
});

test("bad JSON and unknown routes return JSON errors", async () => {
  const { app } = await buildApp();
  const r1 = await request(app).post("/api/submissions").set("Content-Type", "application/json").send("{bad").expect(400);
  assert.equal(r1.body.error, "INVALID_JSON");
  const r2 = await request(app).get("/nope").expect(404);
  assert.equal(r2.body.error, "NOT_FOUND");
});
