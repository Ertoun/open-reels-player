# Design handbook

Everything a designer needs before the redesign: what exists today, where it lives in the code, what's broken, and what to decide. Screenshots are from December 2026, with the API mocked.

| Desktop | Mobile |
|---|---|
| ![Desktop home](screenshots/desktop-home.png) | ![Mobile home](screenshots/mobile-home.png) |
| ![Player error](screenshots/desktop-player-error.png) | ![Add form](screenshots/mobile-add.png) |

Admin login: ![Admin](screenshots/desktop-admin-login.png)

## 1. Screen and component inventory

| Screen / state | Component file | Notes |
|---|---|---|
| Header (logo, admin, toggle player, info) | `components/Header.jsx` | "Toggle" label is vague; the admin lock is visible to everyone |
| Player: empty state | `components/Player.jsx` | "Prêt à regarder ?" |
| Player: loading | `Player.jsx` → `Stage` | Full overlay with spinner |
| Player: error + retry | `Player.jsx` → `Stage` | Message now depends on the cause (private, expired cookies, timeout…) |
| Player: title, favorite, open original | `Player.jsx` | Overlays the video, top |
| Search field | `components/SearchBar.jsx` | |
| Tag chips | `components/TagCloud.jsx` | Top 6 tags from the data; click again to clear |
| Tabs: Library / Favorites / Personal / Add | `components/Tabs.jsx` | Labels 8 px on mobile |
| List row | `components/VideoListItem.jsx` | Text only, no thumbnail (#23) |
| Library loading / server waking / error | `components/Sidebar.jsx` → `LibraryStatus` | |
| Empty states | `components/EmptyState.jsx` | |
| Add / edit form | `components/VideoForm.jsx` | |
| "Submit to library" | `Sidebar.jsx` | Uses `alert()` / `confirm()` → needs toast + modal (#25) |
| Legal footer | `components/Footer.jsx` | Hidden on mobile until (i) is pressed |
| Admin: login, library (list / grid), submissions, edit form | `admin/Admin.jsx` | Open with `#/admin`. Grid view has fake thumbnails |

## 2. Design tokens (today)

Defined in [`frontend/src/index.css`](../frontend/src/index.css) under `@theme`. Change a value there and the whole app follows; Tailwind generates the utilities (`bg-surface`, `text-accent`, `border-accent-soft/20`…).

| Token | Value | Used for |
|---|---|---|
| `--color-bg` | `#0f0f0f` | Page background |
| `--color-surface-sunken` | `#0a0a0a` | Player, footer |
| `--color-surface` | `#141414` | Sidebar |
| `--color-surface-raised` | `#1a1a1a` | Inputs, admin cards |
| `--color-accent` | red-600 `oklch(57.7% 0.245 27.325)` | Logo, active tab icon |
| `--color-accent-soft` | red-500 `oklch(63.7% 0.237 25.331)` | Errors, chips, buttons |

Not tokenized yet (still raw Tailwind): grays (`gray-400…900`), white-alpha surfaces (`white/5`, `white/10`), `blue-400/500` (edit, URLs), `green-500` (approve), font sizes (`text-[8px]`, `[9px]`, `[10px]`, `[13px]`), radii (`rounded-lg` up to `rounded-[2.5rem]`).

**Typography:** Tailwind's default system font stack. `Inter` was declared in the old CSS but never loaded, so it was never used.

## 3. Accessibility: what to fix in the design

Contrast ratios (WCAG AA needs **4.5:1** for body text, 3:1 for large text and icons):

| Text color | on `#0f0f0f` | on `#141414` | on `#1a1a1a` | Verdict |
|---|---|---|---|---|
| white | 19.2 | 18.4 | 17.4 | ✅ |
| gray-400 `#99a1af` | 7.4 | 7.1 | 6.7 | ✅ |
| red-500 `#fb2c36` | 5.0 | 4.8 | 4.6 | ✅ (barely) |
| gray-500 `#6a7282` | 4.0 | 3.8 | 3.6 | ❌ used for most secondary text |
| red-600 `#e7000b` | 4.0 | 3.9 | 3.6 | ❌ as text |
| gray-600 `#4a5565` | 2.5 | 2.4 | 2.3 | ❌ help text, timestamps |

Other points (issue #22):
- **Font sizes**: 8–10 px labels (tabs, chips, counters) are below a comfortable minimum. Suggest 12 px minimum, 11 px for uppercase micro-labels.
- **Touch targets**: favorite/edit/delete buttons in list rows are about 26 px. Aim for 44 px on mobile.
- **Hover-only actions**: on desktop, row actions only appear on hover (keyboard focus now shows them too).
- **Language**: the UI mixes French and English (#21). Pick one default and a tone of voice.

Already done in code: aria-labels on icon buttons, real search icon, labelled inputs, tab roles, visible keyboard focus ring, `prefers-reduced-motion`.

## 4. Decisions waiting for design / owner

| # | Question | Options |
|---|---|---|
| #11 | Analytics: the product promises "no tracking" but loads Google Analytics | Remove · Umami/GoatCounter (cookieless) · GA + consent banner |
| #21 | Default language and tone | FR first · EN first · auto-detect + switch |
| #35 | Brand: name, credits ("Bitamine"? "Ertoun"?), logo, favicon, OG image | |
| #20 | Palette, type scale, spacing, radius | Keep dark + red? A lighter theme? |
| #28 | Main experience: list + player (today) or full-screen vertical feed? | |
| #23 | Card design with thumbnail (9:16) + duration + author | |
| #25 | Toasts, confirmation modal, skeleton loading | |

## 5. Suggested design process

1. **Audit and moodboard** (½ day): screenshots above + 3–5 reference apps (Plex, Arc, Pocket Casts, Letterboxd, Are.na for calm curation).
2. **Tokens first** (1 day): palette with contrast checked, type scale, spacing, radius, motion. Put them in Figma variables named like the CSS tokens (`surface`, `surface-raised`, `accent`…) so the handoff is 1:1.
3. **Primitives** (1 day): Button, IconButton, Chip, Input, Tabs, Card, Toast, Modal, Skeleton.
4. **Key screens** (2–3 days): mobile first: feed/list, player, add, favorites, empty/loading/error states, admin.
5. **Prototype and test** with 3–5 users on a phone.

## 6. Useful resources

- Tailwind v4 theme variables: https://tailwindcss.com/docs/theme
- WCAG contrast checker: https://webaim.org/resources/contrastchecker/
- Accessible color palettes: https://www.radix-ui.com/colors (dark scales with contrast built in)
- Headless accessible components to build on: https://www.radix-ui.com/primitives · https://react-aria.adobe.com
- Icons in use: https://lucide.dev
- Short-video UX patterns: scroll-snap feeds: https://developer.mozilla.org/docs/Web/CSS/CSS_scroll_snap
- PWA checklist: https://web.dev/articles/pwa-checklist
