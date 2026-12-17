"use strict";

const { createJsonStore } = require("./json");

/** MongoDB when MONGODB_URI is set, otherwise the local JSON file store. */
function createStore(config, log = console) {
  if (config.mongoUri) {
    const { createMongoStore } = require("./mongo");
    return createMongoStore({ uri: config.mongoUri, log });
  }
  log.warn(`[store] MONGODB_URI not set: using local JSON store in ${config.dataDir}/db.json`);
  return createJsonStore({ dataDir: config.dataDir });
}

module.exports = { createStore };
