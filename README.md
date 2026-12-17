# 📺 Open Reels Player

A minimalist, open-source player for public short videos (Instagram Reels, YouTube Shorts…) without the noise of social media: no feed algorithm, no account, no forced login. A direct link always points back to the original post so viewers can support the creator.

> 🇫🇷 Un lecteur minimaliste et open source pour regarder des vidéos publiques (Reels, Shorts…) sans les distractions des réseaux sociaux. Voir [la section en français](#-en-français).

**Live:** https://ertoun.github.io/open-reels-player/ · **Roadmap:** [docs/ROADMAP.md](docs/ROADMAP.md) · **Audit report:** [docs/REPORT.md](docs/REPORT.md) · **Design handbook:** [docs/DESIGN.md](docs/DESIGN.md)

## Features

- **Curated library** managed in an admin panel, with tag filters and search
- **Personal collection** and **favorites** stored in your browser (no account)
- **Submissions**: send your personal videos to the public library; an admin approves them
- **Direct link** to the original post on every video
- **Stored videos** (optional): each library video is downloaded once, compressed and served as a file, so playback doesn't depend on Instagram cookies. See [docs/MEDIA.md](docs/MEDIA.md)

## Architecture

```mermaid
flowchart LR
  U[Browser] -->|static files| GH[GitHub Pages<br/>React + Vite + Tailwind]
  U -->|/api/videos, /api/submissions| API[Node / Express API<br/>Render, Docker]
  U -->|"&lt;video src=/api/stream?url=…&gt;"| API
  API -->|stored copy| S[(Cloudflare R2<br/>compressed MP4 + thumbnail)]
  API -.->|fallback: live proxy, cached 20 min| Y[yt-dlp]
  Y --> P[(Instagram / YouTube…)]
  ING[Ingest: yt-dlp + ffmpeg<br/>server queue or your computer] --> S
  API --> DB[(MongoDB Atlas<br/>or local JSON file)]
```

| Part | Stack | Folder |
|---|---|---|
| Frontend | React 19, Vite 7, Tailwind CSS 4, lucide-react | [`frontend/`](frontend) |
| API | Node 22, Express 5, yt-dlp, Mongoose 9 | [`backend/`](backend) |
| Tests | `node:test` + supertest (API), Playwright (end-to-end) | `backend/test`, `frontend/e2e` |
| CI/CD | GitHub Actions: CI on every PR, Pages deploy on `main` | [`.github/`](.github) |

```
frontend/src/
  App.jsx            layout + app state
  components/        Header, Player, Sidebar, VideoListItem, VideoForm…
  hooks/             useLibrary, useLocalStorage, useHashRoute
  lib/               api.js (API client), video.js (helpers), config.js
  admin/Admin.jsx    admin panel (lazy-loaded, open with #/admin)
  index.css          design tokens (@theme)
backend/src/
  app.js             Express app (middleware + routes)
  config.js          every environment variable, with defaults
  routes/            stream, videos, submissions, auth
  services/          ytdlp (cache), urlPolicy (allowlist), auth, cookies
  store/             mongo.js (prod) and json.js (local dev)
```

## Run it locally (2 minutes)

You need **Node 22+**, and **yt-dlp** if you want videos to actually play (`pipx install yt-dlp` or `brew install yt-dlp`).

```bash
# 1. API: runs without MongoDB, using backend/data/db.json (seeded from playlists.json)
cd backend
npm install
cp .env.example .env        # optional: set ADMIN_PASSWORD to try the admin panel
npm run dev                 # http://localhost:10000/health

# 2. Frontend (in another terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173/open-reels-player/
```

The frontend calls `http://localhost:10000` when it runs on localhost. To use another API, set `VITE_API_BASE_URL` in `frontend/.env.local`.

Instagram links need a logged-in cookie file: see [Cookies](#cookies). YouTube links usually work without it.

### Tests

```bash
cd backend && npm test               # API unit + integration tests
cd frontend && npm run lint          # ESLint
cd frontend && npm run test:e2e      # Playwright, API mocked (npx playwright install chromium once)
```

## Configuration

All backend settings are environment variables; see [`backend/.env.example`](backend/.env.example) for the full list.

| Variable | Required in prod | Purpose |
|---|---|---|
| `MONGODB_URI` | ✅ | MongoDB Atlas connection string. Empty = local JSON file |
| `ADMIN_PASSWORD` | ✅ | Admin panel password. Empty = admin disabled |
| `ADMIN_TOKEN_SECRET` | ✅ | Random string that signs admin sessions (`openssl rand -hex 32`) |
| `ALLOWED_ORIGINS` | | Frontend origins allowed by CORS |
| `ALLOWED_VIDEO_HOSTS` | | Platforms accepted by the player and submissions |
| `COOKIES_PATH` / `YTDLP_COOKIES_B64` | | Where yt-dlp cookies come from (see below) |
| `STREAM_CACHE_TTL_MINUTES` | | How long resolved media URLs are reused (default 20) |
| `MEDIA_STORAGE` + `S3_*` | | Stored videos: `none` (default), `local` or `s3`. See [docs/MEDIA.md](docs/MEDIA.md) |

Frontend: `VITE_API_BASE_URL` (optional).

### Cookies

> With stored videos ([docs/MEDIA.md](docs/MEDIA.md)), cookies are only needed to download each video once, and `node scripts/ingest.js --browser chrome` reads them from your browser, so there's nothing to export or renew.

Instagram only serves Reels to logged-in sessions, so yt-dlp needs a `cookies.txt` (Netscape format) from a logged-in browser.

- **Never commit it.** It is in `.gitignore`. Anyone who has it is logged in as that account.
- Use a **dedicated account**, not a personal one (see issue #34).
- **On Render:** *Environment → Secret Files →* add `cookies.txt`. The API reads `/etc/secrets/cookies.txt` automatically.
- Elsewhere: `COOKIES_PATH=/path/to/cookies.txt` or `YTDLP_COOKIES_B64=$(base64 -w0 cookies.txt)`.
- When videos start failing with "La plateforme a refusé la requête", the cookies have expired: export new ones and replace the secret file. No commit needed.

## Deployment

**Frontend:** every push to `main` that touches `frontend/` builds and publishes to GitHub Pages ([deploy.yml](.github/workflows/deploy.yml)).

**API (Render, Docker):**
1. New *Web Service* from this repo, *Root directory* `backend`, runtime **Docker**
2. Set `MONGODB_URI`, `ADMIN_PASSWORD`, `ADMIN_TOKEN_SECRET`
3. Add the `cookies.txt` secret file
4. Health check path: `/health`

## API

| Method | Path | Auth | |
|---|---|---|---|
| GET | `/api/videos` (alias `/api/playlists`) | | Library, newest first |
| GET | `/api/stream?url=` | | Proxied video stream (Range supported) |
| POST | `/api/submissions` | | Suggest a video `{ title, url, tags }` |
| POST | `/api/auth/login` | | `{ password }` → `{ token, expiresAt }` |
| POST / PUT / DELETE | `/api/videos[/:id]` | admin | Add / edit / delete one video |
| GET | `/api/submissions` | admin | Pending submissions |
| POST | `/api/submissions/:id/approve` | admin | Move a submission to the library |
| DELETE | `/api/submissions/:id` | admin | Reject a submission |
| GET | `/api/media/:id/video.mp4`, `/thumb.jpg` | | Stored copy (Range supported, or redirect to the CDN) |
| POST | `/api/media/:id/ingest`, `/api/media/ingest-missing` | admin | (Re)download and store videos |
| GET | `/health` | | Status: store, cache, cookies, media queue |

Errors are JSON: `{ "error": "VIDEO_UNAVAILABLE", "message": "…" }`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues are labelled by priority (`P0`–`P3`), type, area and effort; the plan is in [docs/ROADMAP.md](docs/ROADMAP.md).

## ⚖️ Legal

By default (`MEDIA_STORAGE=none`) this project hosts no video: streams are fetched from the original platform when you press play, and all rights belong to their creators. It is not affiliated with, endorsed or approved by Meta, Instagram or any other platform. Users are responsible for complying with the terms of service of third-party platforms. Since no data is hosted on this server, removal requests must be directed to the source platform where the content is stored. See [legal.md](legal.md). Enabling stored videos changes this; update the legal text first (#39).

## 📄 License

[MIT](LICENSE)

---

## 🇫🇷 En français

**Open Reels Player** est un lecteur vidéo minimaliste et open source pour regarder des contenus publics (Reels, Shorts…) sans algorithme, sans compte et sans distraction, tout en renvoyant vers la publication d'origine pour soutenir les créateurs.

- **Bibliothèque** gérée par un admin, recherche et filtres par thème
- **Collection perso** et **favoris** stockés dans le navigateur, sans compte
- **Soumissions** : proposez vos vidéos à la bibliothèque publique, un admin valide

**Lancer en local :** `cd backend && npm install && npm run dev`, puis `cd frontend && npm install && npm run dev`. Aucune base de données n'est nécessaire en local.

**Avertissement :** ce projet n'héberge aucune vidéo ; les flux proviennent de la plateforme d'origine et les droits appartiennent à leurs auteurs. Projet non affilié à Meta / Instagram. L'utilisateur est responsable du respect des conditions d'utilisation des plateformes tierces.

Licence [MIT](LICENSE).
