"use strict";

const TRACKING_PARAMS = [
  "igsh",
  "igshid",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "si",
  "feature",
];

const MAX_URL_LENGTH = 2048;

const hostAllowed = (hostname, allowedHosts) => {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return allowedHosts.some((h) => host === h || host.endsWith(`.${h}`));
};

/**
 * Validates and normalizes a user-supplied video page URL.
 * Only https URLs on an allowlisted platform are accepted, which closes the
 * open-proxy / SSRF hole and guarantees what reaches yt-dlp is a plain URL.
 *
 * @returns {{ ok: true, url: string, host: string } | { ok: false, code: string, message: string }}
 */
function normalizeVideoUrl(input, allowedHosts) {
  if (typeof input !== "string" || !input.trim()) {
    return { ok: false, code: "URL_REQUIRED", message: "A video URL is required." };
  }
  if (input.length > MAX_URL_LENGTH) {
    return { ok: false, code: "URL_INVALID", message: "URL is too long." };
  }

  let url;
  try {
    url = new URL(input.trim());
  } catch {
    return { ok: false, code: "URL_INVALID", message: "This is not a valid URL." };
  }

  if (url.protocol !== "https:") {
    return { ok: false, code: "URL_INVALID", message: "Only https:// links are supported." };
  }
  if (url.username || url.password || url.port) {
    return { ok: false, code: "URL_INVALID", message: "This URL format is not supported." };
  }
  if (!hostAllowed(url.hostname, allowedHosts)) {
    return {
      ok: false,
      code: "UNSUPPORTED_HOST",
      message: `Links from ${url.hostname} are not supported.`,
    };
  }

  TRACKING_PARAMS.forEach((p) => url.searchParams.delete(p));
  url.hash = "";

  return { ok: true, url: url.toString(), host: url.hostname.toLowerCase() };
}

/** Normalizes tags to a lowercase, de-duplicated, comma-separated string. */
function normalizeTags(input) {
  const raw = Array.isArray(input) ? input : String(input ?? "").split(",");
  const tags = [];
  for (const t of raw) {
    const tag = String(t).trim().toLowerCase().slice(0, 30);
    if (tag && !tags.includes(tag)) tags.push(tag);
    if (tags.length === 10) break;
  }
  return tags.join(", ");
}

module.exports = { normalizeVideoUrl, normalizeTags, hostAllowed, TRACKING_PARAMS };
