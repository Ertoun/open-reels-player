"use strict";

const { Readable } = require("stream");
const express = require("express");
const { HttpError } = require("../services/errors");
const { normalizeVideoUrl } = require("../services/urlPolicy");

const FORWARDED_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges", "last-modified", "etag"];
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/**
 * GET /api/stream?url=<video page URL>
 * Resolves the page to a media URL (cached) and proxies the bytes, forwarding
 * Range headers so seeking works.
 */
function streamRouter({ resolver, allowedVideoHosts, fetchImpl = fetch, limiter }) {
  const router = express.Router();

  const openUpstream = (mediaUrl, pageUrl, range, signal) =>
    fetchImpl(mediaUrl, {
      headers: {
        "User-Agent": USER_AGENT,
        Referer: `${new URL(pageUrl).origin}/`,
        ...(range ? { Range: range } : {}),
      },
      redirect: "follow",
      signal,
    });

  router.get("/", limiter, async (req, res, next) => {
    const check = normalizeVideoUrl(req.query.url, allowedVideoHosts);
    if (!check.ok) return next(new HttpError(400, check.code, check.message));
    const pageUrl = check.url;

    // Stop downloading as soon as the browser goes away (seek, skip, close).
    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableFinished) controller.abort();
    });

    try {
      let mediaUrl = await resolver.resolve(pageUrl);
      let upstream = await openUpstream(mediaUrl, pageUrl, req.headers.range, controller.signal);

      // Media URLs expire: on 403/404/410 resolve once more, bypassing the cache.
      if ([403, 404, 410].includes(upstream.status)) {
        resolver.invalidate(pageUrl);
        mediaUrl = await resolver.resolve(pageUrl);
        upstream = await openUpstream(mediaUrl, pageUrl, req.headers.range, controller.signal);
      }

      if (!upstream.ok && upstream.status !== 206) {
        resolver.invalidate(pageUrl);
        throw new HttpError(502, "UPSTREAM_FAILED", `The platform answered ${upstream.status}.`);
      }

      res.status(upstream.status);
      FORWARDED_HEADERS.forEach((h) => {
        const v = upstream.headers.get(h);
        if (v) res.setHeader(h, v);
      });
      res.setHeader("Cache-Control", "private, max-age=600");

      if (!upstream.body) return res.end();
      const body = Readable.fromWeb(upstream.body);
      body.on("error", () => res.destroy());
      body.pipe(res);
    } catch (err) {
      if (controller.signal.aborted) return; // client left; nothing to answer
      next(err);
    }
  });

  return router;
}

module.exports = { streamRouter };
