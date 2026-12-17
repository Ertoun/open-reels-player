"use strict";

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { limiter } = require("./middleware/rateLimit");
const { notFound, errorHandler } = require("./middleware/errors");
const { streamRouter } = require("./routes/stream");
const { videosRouter } = require("./routes/videos");
const { submissionsRouter } = require("./routes/submissions");
const { authRouter } = require("./routes/auth");

/**
 * Builds the Express app. Dependencies are injected so tests can run it with
 * a temporary JSON store and a fake yt-dlp.
 */
function createApp({ config, store, auth, resolver, fetchImpl, log = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  app.use(
    helmet({
      // Video bytes are loaded by <video> from another origin (GitHub Pages).
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || config.allowedOrigins.includes(origin)),
      methods: ["GET", "POST", "PUT", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization", "Range"],
      exposedHeaders: ["Content-Length", "Content-Range", "Accept-Ranges"],
      maxAge: 86400,
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  const { allowedVideoHosts, rateLimits } = config;

  app.use("/api/stream", streamRouter({ resolver, allowedVideoHosts, fetchImpl, limiter: limiter(rateLimits.stream) }));
  app.use("/api/videos", videosRouter({ store, auth, allowedVideoHosts }));
  // Backwards compatible read endpoint used by older frontends.
  app.get("/api/playlists", async (_req, res) => res.json(await store.listVideos()));
  app.use(
    "/api/submissions",
    submissionsRouter({ store, auth, allowedVideoHosts, limiter: limiter(rateLimits.submissions) }),
  );
  app.use("/api/auth", authRouter({ auth, limiter: limiter(rateLimits.login) }));

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      store: store.kind,
      database: store.status(),
      provider: "yt-dlp",
      admin: auth.enabled,
      ...resolver.stats(),
    });
  });

  app.use(notFound);
  app.use(errorHandler(log));
  return app;
}

module.exports = { createApp };
