#!/usr/bin/env node
"use strict";

/**
 * Downloads, compresses and stores videos from YOUR computer.
 *
 * Why: Instagram blocks most downloads from cloud servers and wants a logged-in
 * session. Your own computer has a home IP and a browser that is already logged
 * in, so `--browser chrome` reads that live session: no cookie file to export
 * or renew, ever. Each video only needs to be downloaded once.
 *
 *   cd backend
 *   node scripts/ingest.js --browser chrome          # every video not stored yet
 *   node scripts/ingest.js --browser firefox --retry-failed
 *   node scripts/ingest.js --id <videoId>            # one video (forces re-download)
 *   node scripts/ingest.js --dry-run                 # list what would be done
 *
 * It uses the same .env as the server: MONGODB_URI (the production database)
 * and MEDIA_STORAGE=s3 + S3_* (the production bucket). Needs yt-dlp and ffmpeg.
 */

require("dotenv").config();
const { loadConfig } = require("../src/config");
const { createStore } = require("../src/store");
const { createStorage } = require("../src/services/storage");
const { createIngester } = require("../src/services/ingest");
const { prepareCookies } = require("../src/services/cookies");

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

async function main() {
  if (flag("help")) {
    console.log(require("fs").readFileSync(__filename, "utf8").split("*/")[0]);
    return;
  }
  const config = loadConfig();
  const log = console;
  const storage = createStorage(config, log);
  if (!storage.enabled) throw new Error("MEDIA_STORAGE is 'none'. Set MEDIA_STORAGE=s3 (or local) in backend/.env.");

  const store = createStore(config, log);
  await store.connect();

  const browser = value("browser") || config.cookiesFromBrowser;
  const cookies = browser ? { file: null } : prepareCookies(config, log);
  const ingester = createIngester({
    store,
    storage,
    ytdlpBin: config.ytdlpBin,
    ffmpegBin: config.ffmpegBin,
    ffprobeBin: config.ffprobeBin,
    cookiesFile: cookies.file,
    cookiesFromBrowser: browser,
    maxHeight: config.mediaMaxHeight,
    crf: config.mediaCrf,
    log,
  });

  const id = value("id");
  if (flag("dry-run")) {
    const videos = await store.listVideos();
    for (const v of videos) console.log(`${(v.media?.status || "none").padEnd(10)} ${v.id}  ${v.title}`);
    return;
  }
  const n = id ? (ingester.enqueue(id) ? 1 : 0) : await ingester.enqueueMissing({ retryFailed: flag("retry-failed") });
  console.log(`[ingest] ${n} video(s) to process${browser ? ` with cookies from ${browser}` : ""}`);
  await ingester.idle();

  const videos = await store.listVideos();
  const count = (s) => videos.filter((v) => v.media?.status === s).length;
  console.log(`[ingest] done. ready: ${count("ready")}, failed: ${count("failed")}, not stored: ${videos.length - count("ready") - count("failed")}`);

  const authFailures = videos.filter((v) => v.media?.error === "PLATFORM_AUTH").length;
  if (authFailures) {
    console.log(`
[ingest] ${authFailures} video(s) were refused by the platform (login required or rate limit). Check:
  - the browser is logged in to Instagram in its DEFAULT profile (or pass --browser "firefox:<profile>")
  - the browser doesn't clear cookies when it closes
  - on Windows, Chrome and Edge can't be read: use firefox (or brave, closed)
  - if some videos worked and later ones failed, it's a rate limit: wait 15-30 min, rerun with --retry-failed`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
