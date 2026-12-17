"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadConfig } = require("../src/config");
const { createApp } = require("../src/app");
const { createJsonStore } = require("../src/store/json");
const { createAuth } = require("../src/services/auth");

const silent = { info() {}, warn() {}, error() {} };

/** Builds an app with a temp JSON store, a fake resolver and fake upstream. */
async function buildApp({ env = {}, resolver, fetchImpl, seed } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "orp-test-"));
  if (seed) fs.writeFileSync(path.join(dataDir, "playlists.json"), JSON.stringify(seed));
  const config = loadConfig({ ADMIN_PASSWORD: "test-password", ADMIN_TOKEN_SECRET: "s3cret", DATA_DIR: dataDir, ...env });
  const store = createJsonStore({ dataDir });
  await store.connect();
  const auth = createAuth({ password: config.adminPassword, secret: config.adminTokenSecret, log: silent });
  const fakeResolver = resolver || {
    resolve: async () => "https://cdn.example/video.mp4",
    invalidate() {},
    stats: () => ({ cached: 0, inflight: 0, cookies: false }),
  };
  const app = createApp({ config, store, auth, resolver: fakeResolver, fetchImpl, log: silent });
  return { app, store, auth, dataDir };
}

module.exports = { buildApp, silent };
