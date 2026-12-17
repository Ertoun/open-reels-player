# Audit and work report

17 December 2026 · branch `claude/jolly-cray-7lnswa`

## 1. What the product is

**Open Reels Player** is a distraction-free web player for public short videos, mostly volleyball training clips from Instagram.

- **Frontend** (GitHub Pages): React + Tailwind. A video player beside a sidebar with search, tag chips and four tabs: *Library* (curated, from the API), *Favorites* and *Personal* (saved in the browser), *Add*. Personal videos can be submitted to the public library.
- **API** (Render, Docker): Express. `/api/stream` turns an Instagram/YouTube page URL into a media URL with **yt-dlp** (logged in to Instagram with a cookie file) and proxies the bytes to the `<video>` element. The library and the submission queue live in **MongoDB Atlas**. A password-protected admin panel curates the library and approves submissions.

## 2. Findings (before)

| Severity | Finding | Issue |
|---|---|---|
| 🔴 Critical | A live Instagram session (`sessionid`, `csrftoken`…) committed in a **public** repo, renewed by commits | #1, #5 |
| 🔴 Critical | Admin password and a never-expiring admin token hardcoded in public source | #2 |
| 🔴 Critical | `/api/stream` ran yt-dlp through a shell with the user's URL inside quotes: **remote command execution** on the server (`$(...)` survives URL parsing) | #3 |
| 🔴 Critical | `/api/stream` proxied any URL: open proxy / SSRF | #4 |
| 🔴 Critical | 2 critical + 11 high npm vulnerabilities | #6 |
| 🟠 High | `.gitignore` saved as UTF-16, so none of its rules worked | #7 |
| 🟠 High | Every admin edit deleted the whole library and re-inserted it | #8 |
| 🟠 High | yt-dlp spawned on every Range request (each seek), slow and rate-limit prone | #9 |
| 🟠 High | CORS `*`, helmet unused, no rate limits, no input validation | #10 |
| 🟠 High | Google Analytics while promising "no tracking, no third-party cookies", no consent | #11 |
| 🟠 High | No CI; lint failing (8 errors) | #12 |
| 🟠 High | Buttons nested in buttons (invalid HTML, a11y) | #13 |
| 🟠 High | Can't run locally without production MongoDB | #14 |
| 🟡 Medium | 670-line `App.jsx`, 280-line `server.js`, no tests | #15, #16 |
| 🟡 Medium | Node 18 (end of life), root container, no `.dockerignore` | #17 |
| 🟡 Medium | README placeholders, dead template files, hardcoded tags, `/admin` 404 on Pages, retry button that didn't retry, `JSON.parse` crash | #18, #19, #24, #25, #26, #27 |
| 🟡 Medium | Design: no tokens, contrast failures, mixed FR/EN, no thumbnails | #20–#23 |

## 3. What was done

Eight commits on `claude/jolly-cray-7lnswa`, all checked:

| Area | Change | Checked with |
|---|---|---|
| Security | yt-dlp via `execFile` + argv (no shell); https + platform allowlist; signed expiring admin tokens from env; CORS allowlist; helmet; rate limits on stream / login / submissions; validation; JSON error handler; cookies from a Render secret file | 27 backend tests; injection payload run against the real server with real yt-dlp: no command ran |
| Data safety | `/api/videos` POST/PUT/DELETE one video at a time; bulk delete-all endpoint removed; approve creates before deleting | API tests + e2e admin test |
| Performance | 20-min cache of resolved media URLs, shared in-flight lookups, upstream aborted when the viewer leaves, automatic re-resolve when a media URL expires | Unit tests |
| Dev experience | Runs with no database (JSON store seeded from `playlists.json`), `.env.example` both sides, `VITE_API_BASE_URL`, `npm run dev` with watch | Local run |
| Structure | Backend: `config / app / routes / services / store / middleware`. Frontend: `components / hooks / lib / admin`, admin lazy-loaded | Before/after screenshots: identical apart from intended fixes |
| UX fixes | Real search icon; tags from data; precise playback error messages; working retry; library loading / "server waking up" / retry states; admin at `#/admin`; logout on expired session; localStorage crash fixed | 20 Playwright tests (desktop + mobile) |
| A11y | aria-labels, labelled inputs, tab roles, focus ring, reduced motion, no nested buttons | Playwright (role-based selectors) |
| Design system | `@theme` tokens for surfaces and brand reds | Build + screenshots |
| Tooling | CI (backend tests, lint, build, e2e, audit), Dependabot, Node 22 Dockerfile (non-root), UTF-8 `.gitignore`, `.editorconfig` | YAML validated; ran every step locally except Docker build |
| Docs | README, CONTRIBUTING, design handbook with screenshots, roadmap, this report | |
| Dependencies | 0 vulnerabilities in both packages; `axios` and `uuid` removed | `npm audit` |

**Not verified here:** the Docker image build (no Docker in this environment), and real playback from Instagram (network blocked here; the request flow is covered by tests with a mocked platform).

## 4. ⚠️ What you must do (in this order)

1. **Revoke the leaked Instagram session now**, before anything else: log out of all sessions on that account. Until then, anyone can use it.
2. **Before merging**, configure Render:
   - `ADMIN_PASSWORD` = a new password (the old one is public)
   - `ADMIN_TOKEN_SECRET` = output of `openssl rand -hex 32`
   - *Secret Files* → `cookies.txt` with fresh cookies, ideally from a dedicated account
   - Check the service runs with **Docker** from `backend/` (the Dockerfile changed to Node 22)
3. **Merge** the branch. Without step 2, the admin panel is disabled and Instagram videos fail: nothing breaks silently, `/health` shows `admin: false` / `cookies: false`.
4. **Purge history** (#5) with `git filter-repo`, force-push, then enable *Settings → Code security → Secret scanning*, *Push protection* and *Private vulnerability reporting* (CONTRIBUTING.md points security reports there). These settings can't be changed through the API access used for this work.
5. **Decide on analytics** (#11).
6. Optional: create a GitHub Projects board from the roadmap.

Breaking changes for anyone calling the API directly: `POST /api/playlists` (bulk save) is gone, replaced by `/api/videos`; admin tokens from the old login no longer work; the stream only accepts allowlisted platforms over https.

## 5. Where we're going

See [ROADMAP.md](ROADMAP.md) for the Kanban board and [DESIGN.md](DESIGN.md) for the design handbook. About 8–9 weeks of work remain for one developer and one designer in parallel, in three sprints: **design foundation → core experience → scale**.

### Tech recommendations, at a glance

| Topic | Today | Recommended | When |
|---|---|---|---|
| Language | JS | TypeScript, shared API types | Sprint 3 (#32) |
| Routing | hash state | React Router (hash mode) | Sprint 2 (#33) |
| Data fetching | `fetch` + `useState` | TanStack Query | Sprint 2 (#33) |
| UI primitives | hand-written | Radix / React Aria + tokens | Sprint 1 (#20) |
| i18n | none | `t()` + JSON dictionaries | Sprint 1 (#21) |
| Analytics | Google Analytics | Umami / GoatCounter, or none | Now (#11) |
| Hosting API | Render free (cold starts) | Render starter or Fly.io, plus uptime monitor + Sentry | Sprint 3 (#36) |
| Instagram access | personal session cookie | dedicated account + health alert; evaluate official embeds | Sprint 3 (#34) |
| Tests | 27 API + 20 e2e | + visual regression on PRs | Sprint 3 (#37) |
