"use strict";

const fs = require("fs");
const path = require("path");
const { pipeline } = require("stream/promises");
const { HttpError } = require("./errors");

/**
 * Where compressed videos and thumbnails live.
 *   none  – feature off: videos are streamed live from the platform
 *   local – files on disk (MEDIA_DIR). Good for dev or a server with a persistent disk
 *   s3    – any S3-compatible bucket. Recommended: Cloudflare R2 (10 GB free, no egress fees)
 */
function createStorage(config, log = console) {
  if (config.mediaStorage === "local") return localStorage(config.mediaDir);
  if (config.mediaStorage === "s3") return s3Storage(config.s3, log);
  return { kind: "none", enabled: false };
}

function localStorage(dir) {
  const file = (key) => {
    const full = path.resolve(dir, key);
    if (!full.startsWith(path.resolve(dir) + path.sep)) throw new Error("Invalid key");
    return full;
  };
  return {
    kind: "local",
    enabled: true,
    async put(key, src) {
      await fs.promises.mkdir(path.dirname(file(key)), { recursive: true });
      await fs.promises.copyFile(src, file(key));
    },
    async remove(key) {
      await fs.promises.rm(file(key), { force: true });
    },
    publicUrl: () => null,
    /** Sends the file; `send` handles Range requests, ETag and 304s. */
    serve(req, res, next, key, contentType) {
      res.type(contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.sendFile(file(key), (err) => {
        if (err && !res.headersSent) next(new HttpError(404, "MEDIA_MISSING", "This file is not stored yet."));
      });
    },
  };
}

function s3Storage(s3, log) {
  const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
  const client = new S3Client({
    region: s3.region || "auto",
    endpoint: s3.endpoint || undefined,
    forcePathStyle: Boolean(s3.endpoint),
    credentials: { accessKeyId: s3.accessKeyId, secretAccessKey: s3.secretAccessKey },
  });
  const base = s3.publicBaseUrl ? s3.publicBaseUrl.replace(/\/$/, "") : "";
  if (!s3.bucket) log.warn("[storage] S3_BUCKET is not set");

  return {
    kind: "s3",
    enabled: true,
    client,
    async put(key, src, contentType) {
      const { size } = await fs.promises.stat(src);
      await client.send(
        new PutObjectCommand({
          Bucket: s3.bucket,
          Key: key,
          Body: fs.createReadStream(src),
          ContentLength: size,
          ContentType: contentType,
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: s3.bucket, Key: key }));
    },
    /** With a public bucket URL the browser downloads straight from the CDN. */
    publicUrl: (key) => (base ? `${base}/${key}` : null),
    async serve(req, res, next, key, contentType) {
      try {
        const out = await client.send(
          new GetObjectCommand({ Bucket: s3.bucket, Key: key, Range: req.headers.range }),
        );
        res.status(out.ContentRange ? 206 : 200);
        res.setHeader("Content-Type", out.ContentType || contentType);
        res.setHeader("Accept-Ranges", "bytes");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        if (out.ContentLength != null) res.setHeader("Content-Length", out.ContentLength);
        if (out.ContentRange) res.setHeader("Content-Range", out.ContentRange);
        if (out.ETag) res.setHeader("ETag", out.ETag);
        await pipeline(out.Body, res);
      } catch (err) {
        if (res.headersSent) return res.destroy();
        if (err.name === "NoSuchKey" || err.$metadata?.httpStatusCode === 404) {
          return next(new HttpError(404, "MEDIA_MISSING", "This file is not stored yet."));
        }
        if (err.$metadata?.httpStatusCode === 416) return res.status(416).end();
        next(err);
      }
    },
  };
}

module.exports = { createStorage };
