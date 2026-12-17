"use strict";

const { HttpError } = require("./errors");
const { normalizeVideoUrl, normalizeTags } = require("./urlPolicy");

const MAX_TITLE = 200;

/**
 * Validates a video/submission body. With `partial`, missing fields are
 * allowed (for updates).
 */
function validateVideoInput(body, allowedHosts, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "INVALID_BODY", "Expected a JSON object.");
  }
  const out = {};

  if (body.title !== undefined || !partial) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) throw new HttpError(400, "TITLE_REQUIRED", "A title is required.");
    if (title.length > MAX_TITLE) throw new HttpError(400, "TITLE_TOO_LONG", `Title must be under ${MAX_TITLE} characters.`);
    out.title = title;
  }

  if (body.url !== undefined || !partial) {
    const check = normalizeVideoUrl(body.url, allowedHosts);
    if (!check.ok) throw new HttpError(400, check.code, check.message);
    out.url = check.url;
  }

  if (body.tags !== undefined || !partial) {
    out.tags = normalizeTags(body.tags);
  }

  return out;
}

module.exports = { validateVideoInput };
