"use strict";

const { rateLimit } = require("express-rate-limit");

/** Per-IP rate limiter answering with the API's JSON error format. */
const limiter = ({ windowMs, max }, code = "RATE_LIMITED") =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({ error: code, message: "Too many requests, please slow down." }),
  });

module.exports = { limiter };
