# Contributing

Thanks for helping! This guide is short on purpose.

## Workflow

1. Pick an issue. Labels tell you what you're getting into:
   - **Priority**: `P0: critical` → `P3: low`
   - **Effort**: `effort: S` (≤ ½ day), `M` (1–2 days), `L` (3–5 days), `XL` (1–2 weeks)
   - **Type / area**: `type: design`, `type: security`, `area: frontend`…
2. Create a branch: `feat/23-thumbnails`, `fix/26-admin-route`, `design/20-tokens`
3. Open a pull request that says `Fixes #<issue>`. CI must be green (lint, build, tests).
4. For UI changes, attach a before/after screenshot (desktop + mobile).

## Local setup

See [Run it locally](README.md#run-it-locally-2-minutes). There's no database to install: the API uses a JSON file when `MONGODB_URI` is empty.

## Conventions

- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `build:`, `chore:`
- **Code style:** ESLint (`npm run lint` in `frontend/`) and `.editorconfig` (UTF-8, LF, 2 spaces)
- **Frontend**
  - One component per file in `src/components/`; logic that isn't UI goes in `src/hooks/` or `src/lib/`
  - API calls only through `src/lib/api.js`
  - Colors and surfaces come from the tokens in `src/index.css` (`bg-surface`, `text-accent`…), not hex values
  - Every icon-only button needs an `aria-label`
- **Backend**
  - Routes stay thin; logic goes in `services/`, data access in `store/` (keep `mongo.js` and `json.js` in sync)
  - New env vars go in `config.js` **and** `.env.example`
  - Errors: `throw new HttpError(status, 'CODE', 'Message')`
  - Add a test in `backend/test/` for each route or service change

## Security

- **Never commit secrets**: `.env`, `cookies.txt`, tokens. They're git-ignored; keep it that way.
- Never build a shell command from user input: use `execFile` with an argument array.
- Report vulnerabilities privately (GitHub → *Security → Report a vulnerability*), not in a public issue.
