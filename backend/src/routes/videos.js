"use strict";

const express = require("express");
const { HttpError } = require("../services/errors");
const { validateVideoInput } = require("../services/validate");

/** Public read + admin CRUD for library videos, one video at a time. */
function videosRouter({ store, auth, allowedVideoHosts, ingester, storage, present }) {
  const router = express.Router();
  const admin = auth.requireAdmin();

  router.get("/", async (_req, res) => {
    res.json((await store.listVideos()).map(present));
  });

  router.post("/", admin, async (req, res) => {
    const data = validateVideoInput(req.body, allowedVideoHosts);
    if (await store.findVideoByUrl(data.url)) {
      throw new HttpError(409, "DUPLICATE", "This video is already in the library.");
    }
    const video = await store.createVideo(data);
    ingester.enqueue(video.id);
    res.status(201).json(present(video));
  });

  router.put("/:id", admin, async (req, res) => {
    const data = validateVideoInput(req.body, allowedVideoHosts, { partial: true });
    const before = await store.getVideo(req.params.id);
    if (!before) throw new HttpError(404, "NOT_FOUND", "Video not found.");
    const video = await store.updateVideo(req.params.id, data);
    if (data.url && data.url !== before.url) ingester.enqueue(video.id); // new link: download again
    res.json(present(video));
  });

  router.delete("/:id", admin, async (req, res) => {
    const video = await store.getVideo(req.params.id);
    if (!video || !(await store.deleteVideo(req.params.id))) throw new HttpError(404, "NOT_FOUND", "Video not found.");
    if (storage.enabled) {
      for (const key of [video.media?.key, video.media?.thumbKey].filter(Boolean)) {
        storage.remove(key).catch(() => {}); // best effort
      }
    }
    res.status(204).end();
  });

  return router;
}

module.exports = { videosRouter };
