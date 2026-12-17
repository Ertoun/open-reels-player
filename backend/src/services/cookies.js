"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

/**
 * Finds the yt-dlp cookie jar and copies it to a private, writable temp file.
 *
 * Sources, in order:
 *   1. YTDLP_COOKIES_B64  – base64 of a Netscape cookies.txt (env var)
 *   2. COOKIES_PATH       – path to a cookies.txt
 *   3. /etc/secrets/cookies.txt – Render "Secret File"
 *   4. backend/cookies.txt – local development only (git-ignored)
 *
 * The copy matters: yt-dlp rewrites its cookie jar on exit, and secret mounts
 * are read-only.
 *
 * @returns {{ file: string|null, source: string|null }}
 */
function prepareCookies({ cookiesB64, cookiesPath }, log = console) {
  let content = null;
  let source = null;

  if (cookiesB64) {
    content = Buffer.from(cookiesB64, "base64").toString("utf8");
    source = "YTDLP_COOKIES_B64";
  } else {
    const candidates = [
      cookiesPath,
      "/etc/secrets/cookies.txt",
      path.join(__dirname, "..", "..", "cookies.txt"),
    ].filter(Boolean);
    const found = candidates.find((p) => fs.existsSync(p));
    if (found) {
      content = fs.readFileSync(found, "utf8");
      source = found;
    }
  }

  if (!content) {
    log.warn("[cookies] No cookies configured; Instagram links will probably fail.");
    return { file: null, source: null };
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "orp-"));
  const file = path.join(dir, "cookies.txt");
  fs.writeFileSync(file, content, { mode: 0o600 });
  log.info(`[cookies] Loaded cookies from ${source}`);
  return { file, source };
}

module.exports = { prepareCookies };
