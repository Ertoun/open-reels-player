"use strict";

const { execFile } = require("child_process");
const { HttpError } = require("./errors");

/** Maps yt-dlp stderr to a stable error code the frontend can show nicely. */
function classifyYtdlpError(err) {
  // Prefer stderr: err.message repeats the command line (which contains "--cookies").
  const text = String(err.stderr || err.message || "").toLowerCase();
  if (err.code === "ENOENT") {
    return new HttpError(500, "YTDLP_MISSING", "yt-dlp is not installed on the server.");
  }
  if (err.killed || err.signal === "SIGTERM") {
    return new HttpError(504, "TIMEOUT", "The platform took too long to answer.");
  }
  // Checked first: Instagram's login/rate-limit message also says "not available".
  if (/login|cookies|rate-limit|rate limit|429|401|checkpoint|sign in/.test(text)) {
    return new HttpError(502, "PLATFORM_AUTH", "The platform refused the request (expired cookies or rate limit).");
  }
  if (/private|not available|unavailable|removed|deleted|does not exist|404/.test(text)) {
    return new HttpError(404, "VIDEO_UNAVAILABLE", "This video is private, deleted or unavailable.");
  }
  if (/unsupported url/.test(text)) {
    return new HttpError(400, "UNSUPPORTED_HOST", "This link is not supported.");
  }
  return new HttpError(502, "RESOLVE_FAILED", "Could not get the video from the platform.");
}

/**
 * Resolves a video page URL to a direct media URL with yt-dlp.
 *
 * - Runs yt-dlp with execFile and an argument array: no shell, so a URL can
 *   never be interpreted as a command.
 * - Caches results for `ttlMs` so Range requests / seeks don't respawn yt-dlp.
 * - De-duplicates concurrent lookups of the same URL.
 */
function createResolver({
  bin = "yt-dlp",
  cookiesFile = null,
  timeoutMs = 45_000,
  ttlMs = 20 * 60_000,
  maxEntries = 500,
  run = execFile,
  now = Date.now,
  log = console,
} = {}) {
  const cache = new Map(); // url -> { value, expires }
  const inflight = new Map(); // url -> Promise<string>

  const args = (url) => [
    "--no-warnings",
    "--no-playlist",
    "--no-progress",
    ...(cookiesFile ? ["--cookies", cookiesFile] : []),
    "-f",
    "best[ext=mp4]/best",
    "-g",
    "--",
    url,
  ];

  const exec = (url) =>
    new Promise((resolve, reject) => {
      run(
        bin,
        args(url),
        { timeout: timeoutMs, maxBuffer: 1024 * 1024, windowsHide: true },
        (err, stdout, stderr) => {
          if (err) {
            err.stderr = stderr;
            return reject(err);
          }
          resolve(String(stdout));
        },
      );
    });

  async function lookup(url) {
    let stdout;
    try {
      stdout = await exec(url);
    } catch (err) {
      log.error(`[yt-dlp] failed for ${url}: ${(err.stderr || err.message || "").trim().split("\n").pop()}`);
      throw classifyYtdlpError(err);
    }
    const direct = stdout.trim().split("\n")[0];
    if (!/^https?:\/\//.test(direct)) {
      throw new HttpError(502, "RESOLVE_FAILED", "No playable stream found for this video.");
    }
    if (cache.size >= maxEntries) cache.delete(cache.keys().next().value);
    cache.set(url, { value: direct, expires: now() + ttlMs });
    return direct;
  }

  return {
    async resolve(url) {
      const hit = cache.get(url);
      if (hit && hit.expires > now()) return hit.value;
      if (hit) cache.delete(url);

      if (!inflight.has(url)) {
        inflight.set(
          url,
          lookup(url).finally(() => inflight.delete(url)),
        );
      }
      return inflight.get(url);
    },
    invalidate(url) {
      cache.delete(url);
    },
    stats() {
      return { cached: cache.size, inflight: inflight.size, cookies: Boolean(cookiesFile) };
    },
  };
}

module.exports = { createResolver, classifyYtdlpError };
