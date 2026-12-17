# Roadmap: Kanban

Updated 17 December 2026. Stored videos (download once, compress, serve as files) are merged: see [MEDIA.md](MEDIA.md); #39 is the legal follow-up. Every card is a GitHub issue. Effort is the time one person needs: **S** ≤ ½ day · **M** 1–2 days · **L** 3–5 days · **XL** 1–2 weeks. 🎨 = needs the designer, 👤 = only the owner can do it.

## Board

| 🔥 Now (owner, this week) | 📋 Sprint 1: Design foundation | 📋 Sprint 2: Core experience | 📋 Sprint 3: Scale | 🔍 In review (on branch) | ✅ Done |
|---|---|---|---|---|---|
| #1 Revoke the leaked Instagram session 👤 · 15 min | #20 Design tokens + primitives 🎨 · L | #23 Thumbnails + metadata 🎨 · L | #29 Playlists + share links · XL | #1 Cookies out of git (code part) | — |
| #5 Purge secrets from history 👤 · S | #21 i18n FR/EN + copy 🎨 · M | #28 Vertical "Reels mode" feed 🎨 · L | #32 TypeScript · L | #2 Admin password from env | |
| Set Render env vars + secret file, merge the PR 👤 · 30 min | #22 Accessibility, rest 🎨 · M | #33 Router + TanStack Query · M | #34 Platform risk / cookie monitoring 👤 · M | #3 No shell in /api/stream | |
| #11 Analytics decision 👤🎨 · S | #35 Branding: logo, favicon, OG 🎨 · S | #31 Export / import collection · S | #36 Hosting, monitoring, Pages deploy · M | #4 URL allowlist + rate limit | |
| | #25 Toasts, modal, skeletons 🎨 · M | #30 PWA 🎨 · M | #37 Visual regression tests · M | #6 0 vulnerabilities + Dependabot | |
| | | | | #7 .gitignore UTF-8 | |
| | | | | #8 Per-video CRUD | |
| | | | | #9 Stream URL cache | |
| | | | | #10 CORS, helmet, limits | |
| | | | | #12 CI | |
| | | | | #13 No nested buttons | |
| | | | | #14 Local dev without Mongo | |
| | | | | #15 Frontend split | |
| | | | | #16 Backend split + tests | |
| | | | | #17 Dockerfile | |
| | | | | #18 README + CONTRIBUTING | |
| | | | | #19 Dead files | |
| | | | | #24 Tags from data | |
| | | | | #26 Admin route + 401 | |
| | | | | #27 localStorage crash | |

Partly done (groundwork in place, card stays in its sprint): #23 thumbnails come with stored videos, #20 tokens file, #22 labels/focus/motion, #25 API error codes and library loading states, #37 Playwright suite.

## Sprint details

### 🔥 Now: secure production (≈ ½ day, owner)
Nothing else matters until this is done: the repository is public and currently exposes a live Instagram session and the admin password.

1. Instagram → *Settings → Security → Where you're logged in* → log out of all sessions (#1)
2. On Render: set `ADMIN_PASSWORD`, `ADMIN_TOKEN_SECRET`, keep `MONGODB_URI`; add the secret file `cookies.txt` with **new** cookies from a dedicated account
3. Merge the branch `claude/jolly-cray-7lnswa` → Render redeploys the API, GitHub Pages redeploys the frontend
4. Purge history and enable secret scanning (#5)
5. Decide on analytics (#11)
6. Stored videos: create the R2 bucket, set `MEDIA_STORAGE=s3` + `S3_*`, run `node scripts/ingest.js --browser chrome` once. Update the legal text first (#39). See [MEDIA.md](MEDIA.md)

### 📋 Sprint 1: Design foundation (≈ 2 weeks · designer 6–7 days, dev 5–6 days)
Goal: a design system in code, so the redesign is token and component work instead of rewriting class strings.

| Issue | Designer | Developer |
|---|---|---|
| #20 Tokens + primitives (Button, IconButton, Chip, Input, Tabs, Card) | 3 d | 2 d |
| #21 Language + copy, FR/EN | 1 d (copy) | 1 d |
| #22 Contrast, font sizes, touch targets | ½ d | 1 d |
| #35 Logo, favicon set, OG image, credits | 1 d | ½ d |
| #25 Toast, modal, skeleton | ½ d | 1 d |

### 📋 Sprint 2: Core experience (≈ 2–3 weeks · designer 5 days, dev 10 days)
Goal: the app feels like a modern short-video player.

| Issue | Designer | Developer |
|---|---|---|
| #33 Router (`#/v/:id`, `#/tag/:tag`) + TanStack Query (do first) | — | 1½ d |
| #23 Thumbnails, author, duration (backend + cards) | 1½ d | 3 d |
| #28 Full-screen vertical feed, swipe, keyboard | 2 d | 3 d |
| #31 Export / import personal collection | — | ½ d |
| #30 PWA: manifest, icons, offline shell | ½ d | 1 d |

### 📋 Sprint 3: Scale and robustness (≈ 3 weeks · dev 15 days)

| Issue | Effort |
|---|---|
| #29 Collections + shareable links (deep links already in Sprint 2) | 8 d |
| #32 TypeScript, shared API types | 3–4 d |
| #34 Cookie health check + alerts, oEmbed evaluation, dedicated account | 1½ d |
| #36 Paid instance or Fly.io, uptime + Sentry, `actions/deploy-pages`, `render.yaml` | 1 d |
| #37 Screenshot diffs in CI | 1 d |

## Totals

| | Effort |
|---|---|
| Already done on the branch | ≈ 8 dev-days of backlog |
| Now (owner) | ½ day |
| Sprint 1 | ≈ 12 days (6–7 design + 5–6 dev) |
| Sprint 2 | ≈ 15 days (5 design + 10 dev) |
| Sprint 3 | ≈ 15 dev-days |
| **Remaining** | **≈ 8–9 weeks for one developer + one designer working in parallel** |

## Suggested rituals

- One GitHub milestone per sprint (*Sprint 1: Design foundation*…), issues assigned by dragging them into the milestone
- A GitHub Projects board with the columns above (Projects can't be created from the API used here; it takes 2 minutes in the UI: *Projects → New → Board*, then add issues by label)
- Every UI PR shows before/after screenshots; the Playwright suite runs in CI
