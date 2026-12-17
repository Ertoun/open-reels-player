"use strict";

const express = require("express");
const { HttpError } = require("../services/errors");
const { validateVideoInput } = require("../services/validate");

/** Public submission queue, moderated by the admin. */
function submissionsRouter({ store, auth, allowedVideoHosts, limiter, ingester, present }) {
  const router = express.Router();
  const admin = auth.requireAdmin();

  router.post("/", limiter, async (req, res) => {
    const data = validateVideoInput(req.body, allowedVideoHosts);
    if (await store.findVideoByUrl(data.url)) {
      throw new HttpError(409, "ALREADY_IN_LIBRARY", "This video is already in the library.");
    }
    if (await store.findSubmissionByUrl(data.url)) {
      throw new HttpError(409, "ALREADY_PENDING", "This video is already waiting for review.");
    }
    await store.createSubmission(data);
    res.status(201).json({ success: true, message: "Submission received" });
  });

  router.get("/", admin, async (_req, res) => {
    res.json(await store.listSubmissions());
  });

  const approve = async (id, res) => {
    const video = await store.approveSubmission(id);
    if (!video) throw new HttpError(404, "NOT_FOUND", "Submission not found.");
    ingester.enqueue(video.id);
    res.json({ success: true, video: present(video) });
  };

  router.post("/:id/approve", admin, (req, res) => approve(req.params.id, res));
  // Legacy shape: POST /api/submissions/approve { id }
  router.post("/approve", admin, (req, res) => approve(req.body?.id, res));

  router.delete("/:id", admin, async (req, res) => {
    if (!(await store.deleteSubmission(req.params.id))) throw new HttpError(404, "NOT_FOUND", "Submission not found.");
    res.json({ success: true });
  });

  return router;
}

module.exports = { submissionsRouter };
