"use strict";

require("dotenv").config();
const { loadConfig } = require("./config");
const { createApp } = require("./app");
const { createStore } = require("./store");
const { createAuth } = require("./services/auth");
const { createResolver } = require("./services/ytdlp");
const { prepareCookies } = require("./services/cookies");

async function start() {
  const config = loadConfig();
  const log = console;

  const store = createStore(config, log);
  const auth = createAuth({
    password: config.adminPassword,
    secret: config.adminTokenSecret,
    ttlMs: config.adminTokenTtlMs,
    log,
  });
  const cookies = prepareCookies(config, log);
  const resolver = createResolver({
    bin: config.ytdlpBin,
    cookiesFile: cookies.file,
    timeoutMs: config.ytdlpTimeoutMs,
    ttlMs: config.streamCacheTtlMs,
    log,
  });

  // Start listening right away; the store connects in the background so
  // /health answers during a slow database start.
  store.connect().catch((err) => log.error("[store] Connection failed:", err.message));

  const app = createApp({ config, store, auth, resolver, log });
  const server = app.listen(config.port, () => {
    log.info(`[server] Open Reels API on port ${config.port} (store: ${store.kind})`);
  });

  const shutdown = () => server.close(() => process.exit(0));
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
