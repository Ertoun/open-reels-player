"use strict";

const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

/**
 * File-backed store for local development (no MongoDB needed).
 * Data lives in DATA_DIR/db.json and is seeded from data/playlists.json.
 * Writes are serialized and atomic (write temp file, then rename).
 */
function createJsonStore({ dataDir }) {
  const file = path.join(dataDir, "db.json");
  const seedFile = path.join(dataDir, "playlists.json");
  let db = null;
  let queue = Promise.resolve();

  async function load() {
    if (db) return db;
    try {
      db = JSON.parse(await fs.readFile(file, "utf8"));
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
      let seed = [];
      try {
        seed = JSON.parse(await fs.readFile(seedFile, "utf8"));
      } catch {
        /* no seed file */
      }
      const base = Date.now();
      db = {
        // Keep the seed's order: first item = newest.
        videos: seed.map((v, i) => ({ ...v, addedAt: v.addedAt || new Date(base - i * 1000).toISOString() })),
        submissions: [],
      };
      await persist();
    }
    return db;
  }

  async function persist() {
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(tmp, JSON.stringify(db, null, 2));
    await fs.rename(tmp, file);
  }

  /** Runs a mutation after previous ones, then saves. */
  const write = (fn) => {
    const run = queue.then(async () => {
      await load();
      const result = await fn(db);
      await persist();
      return result;
    });
    queue = run.catch(() => {});
    return run;
  };

  const byNewest = (key) => (a, b) => String(b[key]).localeCompare(String(a[key]));
  const clone = (x) => (x ? structuredClone(x) : x);

  return {
    kind: "json",
    async connect() {
      await load();
    },
    status: () => "connected",

    async listVideos() {
      return clone([...(await load()).videos].sort(byNewest("addedAt")));
    },
    async getVideo(id) {
      return clone((await load()).videos.find((v) => v.id === id) || null);
    },
    async findVideoByUrl(url) {
      return clone((await load()).videos.find((v) => v.url === url) || null);
    },
    createVideo(data) {
      return write((d) => {
        const video = { id: crypto.randomUUID(), ...data, addedAt: new Date().toISOString() };
        d.videos.push(video);
        return clone(video);
      });
    },
    updateVideo(id, data) {
      return write((d) => {
        const video = d.videos.find((v) => v.id === id);
        if (!video) return null;
        Object.assign(video, data);
        return clone(video);
      });
    },
    deleteVideo(id) {
      return write((d) => {
        const before = d.videos.length;
        d.videos = d.videos.filter((v) => v.id !== id);
        return d.videos.length !== before;
      });
    },

    async listSubmissions() {
      return clone([...(await load()).submissions].sort(byNewest("submittedAt")));
    },
    async findSubmissionByUrl(url) {
      return clone((await load()).submissions.find((s) => s.url === url) || null);
    },
    createSubmission(data) {
      return write((d) => {
        const sub = { id: crypto.randomUUID(), ...data, submittedAt: new Date().toISOString() };
        d.submissions.push(sub);
        return clone(sub);
      });
    },
    deleteSubmission(id) {
      return write((d) => {
        const before = d.submissions.length;
        d.submissions = d.submissions.filter((s) => s.id !== id);
        return d.submissions.length !== before;
      });
    },
    approveSubmission(id) {
      return write((d) => {
        const sub = d.submissions.find((s) => s.id === id);
        if (!sub) return null;
        d.submissions = d.submissions.filter((s) => s.id !== id);
        const video = { id: sub.id, title: sub.title, url: sub.url, tags: sub.tags, addedAt: new Date().toISOString() };
        d.videos.push(video);
        return clone(video);
      });
    },
  };
}

module.exports = { createJsonStore };
