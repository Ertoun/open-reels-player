"use strict";

const crypto = require("crypto");
const { HttpError } = require("./errors");

const sha256 = (s) => crypto.createHash("sha256").update(String(s)).digest();
const b64url = (buf) => Buffer.from(buf).toString("base64url");

/**
 * Stateless admin auth: a password from the environment and short-lived
 * HMAC-signed tokens ("<payload>.<signature>"). No secret lives in the code.
 */
function createAuth({ password, secret, ttlMs = 12 * 60 * 60 * 1000, now = Date.now, log = console }) {
  const enabled = Boolean(password);
  let key = secret;
  if (enabled && !key) {
    key = crypto.randomBytes(32).toString("hex");
    log.warn("[auth] ADMIN_TOKEN_SECRET is not set: admin sessions end when the server restarts.");
  }
  if (!enabled) log.warn("[auth] ADMIN_PASSWORD is not set: the admin panel is disabled.");

  const sign = (payload) => crypto.createHmac("sha256", key).update(payload).digest();

  const api = {
    enabled,

    /** Returns a token, or null when the password is wrong. */
    login(candidate) {
      if (!enabled) throw new HttpError(503, "ADMIN_DISABLED", "Admin is disabled on this server.");
      // Compare fixed-length hashes in constant time.
      if (!crypto.timingSafeEqual(sha256(candidate), sha256(password))) return null;
      const exp = now() + ttlMs;
      const payload = b64url(JSON.stringify({ role: "admin", exp }));
      return { token: `${payload}.${b64url(sign(payload))}`, expiresAt: new Date(exp).toISOString() };
    },

    verify(token) {
      if (!enabled || typeof token !== "string") return false;
      const [payload, signature] = token.split(".");
      if (!payload || !signature) return false;
      const expected = sign(payload);
      const given = Buffer.from(signature, "base64url");
      if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return false;
      try {
        const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        return typeof exp === "number" && exp > now();
      } catch {
        return false;
      }
    },

    /** Express middleware guarding admin routes. */
    requireAdmin() {
      return (req, res, next) => {
        const header = req.headers.authorization || "";
        const token = header.startsWith("Bearer ") ? header.slice(7) : "";
        if (!token) return next(new HttpError(401, "UNAUTHORIZED", "Login required."));
        if (!api.verify(token)) return next(new HttpError(401, "UNAUTHORIZED", "Session expired, please log in again."));
        next();
      };
    },
  };
  return api;
}

module.exports = { createAuth };
