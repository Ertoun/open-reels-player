# Stored videos: no more cookie renewals for playback

## The problem
Every time someone pressed play, the server asked Instagram for the video, logged in with a `cookies.txt`. Those cookies expire every few weeks, Instagram rate-limits cloud servers, and when either happens **every** video in the library stops playing.

## The idea, and what was built
**Download each video once, compress it, keep it, and serve it like a normal file.**

```mermaid
flowchart LR
  A[Admin adds / approves a video] --> Q[Queue]
  Q --> Y[yt-dlp downloads it once]
  Y --> F[ffmpeg: H.264 720p, CRF 28, faststart<br/>+ JPEG thumbnail]
  F --> S[(Storage<br/>Cloudflare R2 or disk)]
  S --> P[Player loads /api/media/:id/video.mp4<br/>or the CDN URL]
```

- **Playback never touches Instagram again**, so expired cookies or rate limits can't break the library.
- **Faster**: the file starts at once, seeking is instant, there's no 2–6 s lookup.
- **Thumbnails for free** (issue #23): the list shows them as soon as a video is stored.
- A reel of 30–60 s at 720p weighs about **2–6 MB**. The 10 GB free tier of Cloudflare R2 holds roughly 2,000 reels, and R2 charges nothing for bandwidth.
- Videos without a stored copy still use the live stream, so nothing breaks while the backfill runs.
- Personal videos (stored in the browser only) still use the live stream.

## What still needs cookies: the download, once per video
Instagram usually refuses downloads from cloud servers such as Render, with or without cookies. There are two ways to get each video downloaded:

| | Where it runs | Cookies | When |
|---|---|---|---|
| **Automatic** | On the server, right after a video is added or approved | Render secret file (expires) | Works for YouTube; works for Instagram while the cookies are fresh |
| **`npm run ingest -- --browser chrome`** | On **your computer** | Read live from your browser, which is already logged in: **nothing to export or renew** | Run it after approving new videos; it only downloads what's missing |

When the automatic download fails, the admin panel shows *Download failed (PLATFORM_AUTH)*. Run the script on your computer and it fixes every failed video in one go. **Recommendation:** rely on the script and forget about server cookies.

## Setup (≈ 20 minutes)

### 1. Cloudflare R2 bucket
1. Cloudflare dashboard → **R2** → enable it (free plan; Cloudflare asks for a card but 10 GB and egress are free)
2. **Create bucket**: `open-reels-media`
3. Bucket → *Settings* → **Public access** → enable the `r2.dev` URL (or connect a custom domain, which is better for production). Copy the URL.
4. R2 → **Manage API tokens** → *Create token* → *Object Read & Write*, limited to this bucket. Copy the **Access Key ID**, **Secret Access Key** and the **endpoint** `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.

### 2. Render (API) environment variables
```
MEDIA_STORAGE=s3
S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
S3_BUCKET=open-reels-media
S3_ACCESS_KEY_ID=…
S3_SECRET_ACCESS_KEY=…
MEDIA_PUBLIC_BASE_URL=https://pub-xxxx.r2.dev
```
The Docker image already includes ffmpeg. On restart the server queues every video without a copy.

### 3. Your computer (for Instagram)
```bash
brew install yt-dlp ffmpeg            # or: pipx install yt-dlp + your OS's ffmpeg
cd backend && npm install
cp .env.example .env                  # same MONGODB_URI and S3_* values as Render
node scripts/ingest.js --dry-run      # see what is stored, failed or missing
node scripts/ingest.js --browser chrome --retry-failed
```
Be logged in to Instagram in that browser. On macOS, Chrome may ask for keychain access the first time.

## Settings
| Variable | Default | |
|---|---|---|
| `MEDIA_STORAGE` | `none` | `none`, `local` or `s3` |
| `MEDIA_DIR` | `backend/data/media` | For `local` |
| `AUTO_INGEST` | `true` | Queue missing videos when the server starts |
| `MEDIA_MAX_HEIGHT` / `MEDIA_CRF` | `720` / `28` | Quality vs size. CRF 23 is sharper and about 2× bigger |
| `S3_*`, `MEDIA_PUBLIC_BASE_URL` | | Bucket access; see above |
| `YTDLP_COOKIES_FROM_BROWSER` | | Script only: browser to read cookies from |

Admin API: `POST /api/media/:id/ingest` (re-download one), `POST /api/media/ingest-missing` (all missing). The admin panel has a **Store missing** button and a per-video *Retry*.

## ⚠️ Legal: read before switching it on
Keeping copies changes what the project does. The README, footer and `legal.md` currently say *"no data is hosted on this server"*, and that stops being true once `MEDIA_STORAGE` is set. Copyright holders can then send takedown requests to you (and to Cloudflare) directly. Before enabling it:
- Update the footer, README and `legal.md` (issue #39)
- Offer a way to request removal (a contact or an issue form), and delete on request: the admin delete removes the stored files too
- Keep the "view original" link on every video, and only store videos you're allowed to share (your own, or with the creator's permission)

## Options considered
| Option | Verdict |
|---|---|
| Keep live streaming, automate cookie renewal on the server | Not reliable: Instagram blocks cloud IPs and flags automated logins; risks a ban |
| Official Instagram embeds (oEmbed) | No cookies, but Meta's UI inside the player, an app token is required, and some reels don't embed. Worth keeping as a fallback (#34) |
| **Download once + store (built)** | Reliable playback, fast, cheap. Needs a download step per video, and a legal update |
| Store in MongoDB (GridFS) | Atlas free tier is 512 MB total: too small |
| Render persistent disk | Paid, and tied to one instance; R2 is cheaper and serves from a CDN |
