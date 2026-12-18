"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, execFile } = require("child_process");
const request = require("supertest");
const { loadConfig } = require("../src/config");
const { createApp } = require("../src/app");
const { createJsonStore } = require("../src/store/json");
const { createAuth } = require("../src/services/auth");
const { createStorage } = require("../src/services/storage");
const { createIngester } = require("../src/services/ingest");
const { silent } = require("./helpers");

const hasFfmpeg = (() => {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const IG = "https://www.instagram.com/p/MEDIA1/";

/** 3-second 1080x1920 test clip standing in for a downloaded reel. */
function sampleClip(dir) {
  const file = path.join(dir, "sample.mp4");
  execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=30:duration=3", "-f", "lavfi", "-i", "sine=duration=3", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", file]);
  return file;
}

function audioOnlyClip(dir) {
  const file = path.join(dir, "audio-only.mp4");
  execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", "sine=duration=2", "-c:a", "aac", file]);
  return file;
}

function oddHeightClip(dir) {
  const file = path.join(dir, "odd.mp4");
  execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=541x719:rate=25:duration=2", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv444p", file]);
  return file;
}

async function setup({ ytdlpFails = false, downloads } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "orp-media-"));
  const config = loadConfig({ ADMIN_PASSWORD: "pw", ADMIN_TOKEN_SECRET: "k", DATA_DIR: dir, MEDIA_STORAGE: "local", MEDIA_DIR: path.join(dir, "media") });
  const store = createJsonStore({ dataDir: dir });
  await store.connect();
  const storage = createStorage(config, silent);
  const sample = sampleClip(dir);
  const queue = downloads ? downloads(dir) : null;
  const calls = [];
  // Real ffmpeg; yt-dlp replaced by a copy of the sample clip.
  const exec = (bin, args, opts) =>
    new Promise((resolve, reject) => {
      calls.push({ bin, args });
      if (bin === "yt-dlp") {
        if (ytdlpFails) return reject(Object.assign(new Error("fail"), { stderr: "ERROR: [Instagram] login required" }));
        fs.copyFileSync(queue ? queue.shift() : sample, args[args.indexOf("-o") + 1].replace("%(ext)s", "mp4"));
        return resolve("");
      }
      execFile(bin, args, opts, (err, stdout, stderr) => (err ? reject(Object.assign(err, { stderr })) : resolve(stdout)));
    });
  const ingester = createIngester({ store, storage, exec, log: silent });
  const auth = createAuth({ password: "pw", secret: "k", log: silent });
  const resolver = { resolve: async () => "x", invalidate() {}, stats: () => ({}) };
  const app = createApp({ config, store, auth, resolver, storage, ingester, log: silent });
  const token = (await request(app).post("/api/auth/login").send({ password: "pw" })).body.token;
  return { app, store, ingester, calls, dir, auth: { Authorization: `Bearer ${token}` } };
}

test("adding a video downloads, compresses and serves it as a file", { skip: !hasFfmpeg && "ffmpeg not installed" }, async () => {
  const { app, ingester, auth, calls, dir } = await setup();
  const created = await request(app).post("/api/videos").set(auth).send({ title: "Reel", url: IG }).expect(201);
  await ingester.idle();

  const [video] = (await request(app).get("/api/videos")).body;
  assert.equal(video.media.status, "ready");
  assert.equal(video.media.height, 720); // 1920 → 720
  assert.equal(video.media.width, 406);
  assert.ok(video.media.duration >= 2.9);
  assert.match(video.media.url, new RegExp(`^/api/media/${created.body.id}/video.mp4\\?v=\\d+$`));

  // Served with Range support, like a static file.
  const part = await request(app).get(video.media.url).set("Range", "bytes=0-99").expect(206);
  assert.equal(part.headers["content-type"], "video/mp4");
  assert.equal(part.body.length, 100);
  await request(app).get(video.media.thumbnailUrl).expect(200).expect("Content-Type", /image\/jpeg/);

  // yt-dlp got the URL as one argument after "--"; files ended up in MEDIA_DIR.
  const yt = calls.find((c) => c.bin === "yt-dlp");
  assert.deepEqual(yt.args.slice(-2), ["--", IG]);
  assert.ok(fs.existsSync(path.join(dir, "media", "videos", `${created.body.id}.mp4`)));

  // Deleting the video deletes its files.
  await request(app).delete(`/api/videos/${created.body.id}`).set(auth).expect(204);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(fs.existsSync(path.join(dir, "media", "videos", `${created.body.id}.mp4`)), false);
});

test("an audio-only download is retried with another format; odd heights compress", { skip: !hasFfmpeg && "ffmpeg not installed" }, async () => {
  const { app, ingester, auth, calls } = await setup({ downloads: (d) => [audioOnlyClip(d), oddHeightClip(d)] });
  await request(app).post("/api/videos").set(auth).send({ title: "Reel", url: IG }).expect(201);
  await ingester.idle();
  const [video] = (await request(app).get("/api/videos")).body;
  assert.equal(video.media.status, "ready");
  assert.equal(video.media.height, 718);
  const formats = calls.filter((c) => c.bin === "yt-dlp").map((c) => c.args[c.args.indexOf("-f") + 1]);
  assert.equal(formats.length, 2);
  assert.notEqual(formats[0], formats[1]);
});

test("a failed download is recorded and can be retried by an admin", { skip: !hasFfmpeg && "ffmpeg not installed" }, async () => {
  const { app, ingester, auth } = await setup({ ytdlpFails: true });
  const { body } = await request(app).post("/api/videos").set(auth).send({ title: "Reel", url: IG }).expect(201);
  await ingester.idle();
  const [video] = (await request(app).get("/api/videos")).body;
  assert.deepEqual(video.media, { status: "failed", error: "PLATFORM_AUTH" });
  await request(app).get(`/api/media/${body.id}/video.mp4`).expect(404);

  await request(app).post(`/api/media/${body.id}/ingest`).expect(401);
  await request(app).post(`/api/media/${body.id}/ingest`).set(auth).expect(202);
  await request(app).post("/api/media/ingest-missing").set(auth).expect(200);
});

test("without MEDIA_STORAGE nothing is queued and videos have no media", async () => {
  const { buildApp } = require("./helpers");
  const { app } = await buildApp();
  const token = (await request(app).post("/api/auth/login").send({ password: "test-password" })).body.token;
  await request(app).post("/api/videos").set("Authorization", `Bearer ${token}`).send({ title: "x", url: IG }).expect(201);
  const [video] = (await request(app).get("/api/videos")).body;
  assert.equal(video.media, undefined);
  await request(app).post("/api/media/ingest-missing").set("Authorization", `Bearer ${token}`).expect(409);
});

test("local storage refuses keys that escape the media folder", async () => {
  const storage = createStorage({ mediaStorage: "local", mediaDir: os.tmpdir() + "/orp-x" }, silent);
  await assert.rejects(storage.put("../../etc/evil", __filename, "text/plain"));
});
