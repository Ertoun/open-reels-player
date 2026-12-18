"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { classifyYtdlpError } = require("./ytdlp");

const run = (bin, args, opts) =>
  new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 10 * 1024 * 1024, windowsHide: true, ...opts }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = stderr;
        return reject(err);
      }
      resolve(String(stdout));
    });
  });

/**
 * Downloads a video once, compresses it and keeps it in storage, so playback
 * never depends on the platform (or its cookies) again.
 *
 *   yt-dlp  → original file (≤ 1080p)
 *   ffmpeg  → H.264/AAC MP4, ≤ maxHeight, CRF ~28, faststart (≈ 2–6 MB per reel)
 *   ffmpeg  → JPEG thumbnail (360 px wide)
 *   storage → videos/<id>.mp4, thumbs/<id>.jpg
 *
 * Jobs run one at a time in the background (Render's small instances can't
 * transcode several videos at once).
 */
function createIngester({
  store,
  storage,
  ytdlpBin = "yt-dlp",
  ffmpegBin = "ffmpeg",
  ffprobeBin = "ffprobe",
  cookiesFile = null,
  cookiesFromBrowser = "",
  maxHeight = 720,
  crf = 28,
  timeoutMs = 10 * 60_000,
  exec = run,
  log = console,
}) {
  const queue = [];
  const queued = new Set();
  let running = null;
  let idleResolvers = [];

  const setMedia = (id, media) => store.updateVideo(id, { media: { ...media, updatedAt: new Date().toISOString() } });

  // Instagram lists some video formats with an "unknown" codec; yt-dlp
  // rates those best, and the files it gets have no usable video track.
  // So formats with a known H.264 codec come first, every download is
  // checked for a video track, and the next selector is tried if it has none.
  const FORMAT_ATTEMPTS = [
    "bv[vcodec^=avc][height<=1080]+ba/b[vcodec^=avc][height<=1080]",
    "bv*[height<=1080]+ba/b[height<=1080]/b",
    "bv[vcodec!=none]+ba/bv[vcodec!=none]",
    "b",
  ];

  async function download(url, dir) {
    const auth = cookiesFromBrowser
      ? ["--cookies-from-browser", cookiesFromBrowser]
      : cookiesFile
        ? ["--cookies", cookiesFile]
        : [];
    let lastProblem;
    for (const [i, format] of FORMAT_ATTEMPTS.entries()) {
      const attemptDir = path.join(dir, `dl${i}`);
      await fs.promises.mkdir(attemptDir, { recursive: true });
      try {
        await exec(
          ytdlpBin,
          [
            "--no-warnings",
            "--no-playlist",
            "--no-progress",
            ...auth,
            "-f",
            format,
            "--merge-output-format",
            "mp4",
            "--ffmpeg-location",
            ffmpegBin,
            "-o",
            path.join(attemptDir, "source.%(ext)s"),
            "--",
            url,
          ],
          { timeout: timeoutMs },
        );
      } catch (err) {
        const e = classifyYtdlpError(err);
        e.detail = tail(err.stderr || err.message, 2);
        // A selector that matches nothing is worth another try; anything
        // else (login, unavailable, network) will fail the same way again.
        if (/requested format is not available/i.test(String(err.stderr)) && i < FORMAT_ATTEMPTS.length - 1) {
          lastProblem = e;
          continue;
        }
        throw e;
      }
      const files = (await fs.promises.readdir(attemptDir)).filter(
        (f) => f.startsWith("source.") && !/\.(part|ytdl|temp)$/.test(f) && !/^source\.f\d+/.test(f),
      );
      for (const f of files) {
        const file = path.join(attemptDir, f);
        if (await hasVideoStream(file)) return file;
      }
      lastProblem = new Error(`format "${format}" gave no video track`);
      log.warn?.(`[ingest] ${url}: ${lastProblem.message}, trying another format`);
    }
    const e = new Error("Downloaded file has no video track.");
    e.code = "NO_VIDEO_STREAM";
    e.detail = lastProblem?.detail || lastProblem?.message;
    throw e;
  }

  async function hasVideoStream(file) {
    try {
      const out = await exec(ffprobeBin, ["-v", "error", "-select_streams", "v", "-show_entries", "stream=codec_type", "-of", "csv=p=0", file], { timeout: 60_000 });
      return /video/.test(out);
    } catch {
      return false;
    }
  }

  async function transcode(src, dir) {
    try {
      return await transcodeUnsafe(src, dir);
    } catch (err) {
      const e = new Error("Could not compress the video.");
      e.code = "TRANSCODE_FAILED";
      e.detail = `${err.step || "compress"}: ${tail(err.stderr || err.message)}`;
      throw e;
    }
  }

  // ffmpeg's last line ("Error opening output files: Invalid argument") is a
  // summary; the line that names the real cause comes just before it.
  function tail(text, lines = 4) {
    return String(text).trim().split(/\r?\n/).filter(Boolean).slice(-lines).join(" | ").slice(0, 600);
  }

  async function transcodeUnsafe(src, dir) {
    const out = path.join(dir, "video.mp4");
    await exec(
      ffmpegBin,
      [
        "-hide_banner", "-loglevel", "error", "-y",
        "-i", src,
        "-map", "0:v:0", "-map", "0:a:0?",
        // Height is forced even (libx264 + yuv420p refuse odd sizes), and the
        // output is tagged as limited range so every encoder agrees on it.
        "-vf", `scale=-2:'trunc(min(${maxHeight},ih)/2)*2':flags=lanczos:out_range=tv,format=yuv420p`,
        "-color_range", "tv",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", String(crf), "-profile:v", "high",
        "-c:a", "aac", "-b:a", "96k", "-ac", "2",
        "-movflags", "+faststart",
        "-threads", "2",
        out,
      ],
      { timeout: timeoutMs },
    );

    // The thumbnail is a nice-to-have: newer FFmpeg builds refuse to write a
    // JPEG from limited-range video unless told to, so convert to full range,
    // allow it explicitly, and if it still fails keep the video without one.
    const thumb = path.join(dir, "thumb.jpg");
    const grab = (at) =>
      exec(
        ffmpegBin,
        [
          "-hide_banner", "-loglevel", "error", "-y",
          "-ss", at, "-i", out,
          "-frames:v", "1",
          "-vf", "scale=360:-2:out_range=full,format=yuvj420p",
          "-strict", "unofficial",
          "-q:v", "4",
          thumb,
        ],
        { timeout: 60_000 },
      );
    let hasThumb = false;
    for (const at of ["1", "0"]) {
      try {
        await grab(at);
        if (fs.existsSync(thumb)) {
          hasThumb = true;
          break;
        }
      } catch (err) {
        log.warn?.(`[ingest] thumbnail at ${at}s failed: ${tail(err.stderr || err.message)}`);
      }
    }

    const probe = JSON.parse(
      await exec(ffprobeBin, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration,size", "-of", "json", out], { timeout: 60_000 }),
    );
    return {
      out,
      thumb: hasThumb ? thumb : undefined,
      width: probe.streams?.[0]?.width,
      height: probe.streams?.[0]?.height,
      duration: Math.round(Number(probe.format?.duration) * 10) / 10 || undefined,
      size: Number(probe.format?.size) || fs.statSync(out).size,
    };
  }

  async function processOne(id) {
    const video = await store.getVideo(id);
    if (!video) return;
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "orp-ingest-"));
    const started = Date.now();
    try {
      await setMedia(id, { status: "processing" });
      const src = await download(video.url, dir);
      const res = await transcode(src, dir);
      const videoKey = `videos/${id}.mp4`;
      const thumbKey = res.thumb ? `thumbs/${id}.jpg` : undefined;
      await storage.put(videoKey, res.out, "video/mp4");
      if (thumbKey) await storage.put(thumbKey, res.thumb, "image/jpeg");
      await setMedia(id, {
        status: "ready",
        key: videoKey,
        thumbKey,
        sourceUrl: video.url,
        size: res.size,
        width: res.width,
        height: res.height,
        duration: res.duration,
      });
      log.info(`[ingest] ${id} ready: ${(res.size / 1e6).toFixed(1)} MB, ${res.height}p, ${((Date.now() - started) / 1000).toFixed(0)} s`);
    } catch (err) {
      const code = err.code && typeof err.code === "string" && /^[A-Z_]+$/.test(err.code) ? err.code : "INGEST_FAILED";
      log.error(`[ingest] ${id} failed: ${code} ${err.detail || err.message}`);
      await setMedia(id, { status: "failed", error: code, message: String(err.message).slice(0, 300) }).catch(() => {});
    } finally {
      await fs.promises.rm(dir, { recursive: true, force: true });
    }
  }

  async function pump() {
    if (running) return;
    while (queue.length) {
      const id = queue.shift();
      running = id;
      try {
        await processOne(id);
      } finally {
        queued.delete(id);
        running = null;
      }
    }
    idleResolvers.forEach((r) => r());
    idleResolvers = [];
  }

  return {
    enabled: Boolean(storage?.enabled),
    /** Adds a video to the queue (no-op if already queued or storage is off). */
    enqueue(id) {
      if (!storage?.enabled || queued.has(id)) return false;
      queued.add(id);
      queue.push(id);
      setImmediate(() => pump().catch((err) => log.error("[ingest] queue error", err)));
      return true;
    },
    /** Queues every video that isn't stored yet (or whose URL changed). */
    async enqueueMissing({ retryFailed = true } = {}) {
      const videos = await store.listVideos();
      let n = 0;
      for (const v of videos) {
        const m = v.media || {};
        const stale = m.status === "ready" && m.sourceUrl && m.sourceUrl !== v.url;
        const todo = !m.status || m.status === "none" || stale || (retryFailed && m.status === "failed") || m.status === "processing";
        if (todo && this.enqueue(v.id)) n++;
      }
      return n;
    },
    /** Resolves when the queue is empty (used by the CLI and tests). */
    idle() {
      if (!running && !queue.length) return Promise.resolve();
      return new Promise((r) => idleResolvers.push(r));
    },
    stats: () => ({ queued: queue.length, running }),
  };
}

module.exports = { createIngester };
