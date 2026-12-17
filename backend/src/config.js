"use strict";

const path = require("path");

const list = (value, fallback) =>
  (value ?? fallback)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const int = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/**
 * Reads configuration from the environment. Every value has a safe default
 * so the app runs locally with no .env at all (JSON store, admin disabled).
 */
function loadConfig(env = process.env) {
  return {
    env: env.NODE_ENV || "development",
    port: int(env.PORT, 10000),

    // Storage: MongoDB when MONGODB_URI is set, otherwise a local JSON file.
    mongoUri: env.MONGODB_URI || "",
    dataDir: env.DATA_DIR || path.join(__dirname, "..", "data"),

    // Admin auth. Admin is disabled when ADMIN_PASSWORD is empty.
    adminPassword: env.ADMIN_PASSWORD || "",
    adminTokenSecret: env.ADMIN_TOKEN_SECRET || "",
    adminTokenTtlMs: int(env.ADMIN_TOKEN_TTL_HOURS, 12) * 60 * 60 * 1000,

    // Browsers allowed to call the API.
    allowedOrigins: list(
      env.ALLOWED_ORIGINS,
      "https://ertoun.github.io,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
    ),

    // Platforms /api/stream and submissions accept (sub-domains included).
    allowedVideoHosts: list(
      env.ALLOWED_VIDEO_HOSTS,
      "instagram.com,youtube.com,youtu.be,x.com,twitter.com,facebook.com,fb.watch",
    ),

    // yt-dlp
    ytdlpBin: env.YTDLP_BIN || "yt-dlp",
    ytdlpTimeoutMs: int(env.YTDLP_TIMEOUT_MS, 45_000),
    streamCacheTtlMs: int(env.STREAM_CACHE_TTL_MINUTES, 20) * 60 * 1000,
    cookiesPath: env.COOKIES_PATH || "",
    cookiesB64: env.YTDLP_COOKIES_B64 || "",

    // Hosted media: download once, compress, serve as a file (see docs/MEDIA.md).
    mediaStorage: (env.MEDIA_STORAGE || "none").toLowerCase(), // none | local | s3
    mediaDir: env.MEDIA_DIR || path.join(__dirname, "..", "data", "media"),
    autoIngest: env.AUTO_INGEST !== "false",
    mediaMaxHeight: int(env.MEDIA_MAX_HEIGHT, 720),
    mediaCrf: int(env.MEDIA_CRF, 28),
    ffmpegBin: env.FFMPEG_BIN || "ffmpeg",
    ffprobeBin: env.FFPROBE_BIN || "ffprobe",
    cookiesFromBrowser: env.YTDLP_COOKIES_FROM_BROWSER || "",
    s3: {
      endpoint: env.S3_ENDPOINT || "",
      region: env.S3_REGION || "auto",
      bucket: env.S3_BUCKET || "",
      accessKeyId: env.S3_ACCESS_KEY_ID || "",
      secretAccessKey: env.S3_SECRET_ACCESS_KEY || "",
      publicBaseUrl: env.MEDIA_PUBLIC_BASE_URL || "",
    },

    // Rate limits (requests per window per IP)
    rateLimits: {
      stream: { windowMs: 60_000, max: int(env.RATE_LIMIT_STREAM_PER_MIN, 120) },
      login: { windowMs: 15 * 60_000, max: int(env.RATE_LIMIT_LOGIN_PER_15MIN, 10) },
      submissions: { windowMs: 60 * 60_000, max: int(env.RATE_LIMIT_SUBMISSIONS_PER_HOUR, 30) },
    },

    // Number of reverse proxies in front of the app (Render = 1).
    trustProxy: int(env.TRUST_PROXY, 1),
  };
}

module.exports = { loadConfig };
