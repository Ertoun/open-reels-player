"use strict";

const express = require("express");
const { HttpError } = require("../services/errors");

/**
 * Public shape of a video: adds `media` with playable URLs when a stored copy
 * exists. URLs are absolute when the bucket is public, otherwise relative to
 * the API (the frontend prefixes its API base URL).
 */
function presenter(storage) {
  return (video) => {
    if (!video) return video;
    const { media, ...rest } = video;
    if (!media?.status) return rest;
    const out = { status: media.status };
    if (media.status === "ready") {
      const v = media.updatedAt ? `?v=${new Date(media.updatedAt).getTime()}` : "";
      out.url = storage.publicUrl?.(media.key) || `/api/media/${encodeURIComponent(video.id)}/video.mp4${v}`;
      out.thumbnailUrl = media.thumbKey ? storage.publicUrl?.(media.thumbKey) || `/api/media/${encodeURIComponent(video.id)}/thumb.jpg${v}` : undefined;
      Object.assign(out, { width: media.width, height: media.height, duration: media.duration, size: media.size });
    }
    if (media.status === "failed") out.error = media.error;
    return { ...rest, media: out };
  };
}

function mediaRouter({ store, storage, ingester, auth }) {
  const router = express.Router();
  const admin = auth.requireAdmin();

  const serve = (kind) => async (req, res, next) => {
    if (!storage.enabled) return next(new HttpError(404, "MEDIA_DISABLED", "Media storage is not configured."));
    const video = await store.getVideo(req.params.id);
    const key = kind === "video" ? video?.media?.key : video?.media?.thumbKey;
    if (!video || video.media?.status !== "ready" || !key) {
      return next(new HttpError(404, "MEDIA_MISSING", "This video is not stored yet."));
    }
    const pub = storage.publicUrl(key);
    if (pub) return res.redirect(302, pub);
    return storage.serve(req, res, next, key, kind === "video" ? "video/mp4" : "image/jpeg");
  };

  router.get("/:id/video.mp4", serve("video"));
  router.get("/:id/thumb.jpg", serve("thumb"));

  // Admin: (re)download one video, or every video that isn't stored yet.
  router.post("/ingest-missing", admin, async (_req, res) => {
    if (!ingester.enabled) throw new HttpError(409, "MEDIA_DISABLED", "Set MEDIA_STORAGE to enable stored videos.");
    res.json({ queued: await ingester.enqueueMissing() });
  });
  router.post("/:id/ingest", admin, async (req, res) => {
    if (!ingester.enabled) throw new HttpError(409, "MEDIA_DISABLED", "Set MEDIA_STORAGE to enable stored videos.");
    if (!(await store.getVideo(req.params.id))) throw new HttpError(404, "NOT_FOUND", "Video not found.");
    ingester.enqueue(req.params.id);
    res.status(202).json({ queued: true });
  });

  return router;
}

module.exports = { mediaRouter, presenter };
