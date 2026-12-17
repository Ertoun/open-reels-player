"use strict";

const express = require("express");
const { HttpError } = require("../services/errors");
const { validateVideoInput } = require("../services/validate");

/** Public read + admin CRUD for library videos, one video at a time. */
function videosRouter({ store, auth, allowedVideoHosts }) {
  const router = express.Router();
  const admin = auth.requireAdmin();

  router.get("/", async (_req, res) => {
    res.json(await store.listVideos());
  });

  router.post("/", admin, async (req, res) => {
    const data = validateVideoInput(req.body, allowedVideoHosts);
    if (await store.findVideoByUrl(data.url)) {
      throw new HttpError(409, "DUPLICATE", "This video is already in the library.");
    }
    res.status(201).json(await store.createVideo(data));
  });

  router.put("/:id", admin, async (req, res) => {
    const data = validateVideoInput(req.body, allowedVideoHosts, { partial: true });
    const video = await store.updateVideo(req.params.id, data);
    if (!video) throw new HttpError(404, "NOT_FOUND", "Video not found.");
    res.json(video);
  });

  router.delete("/:id", admin, async (req, res) => {
    if (!(await store.deleteVideo(req.params.id))) throw new HttpError(404, "NOT_FOUND", "Video not found.");
    res.status(204).end();
  });

  return router;
}

module.exports = { videosRouter };
