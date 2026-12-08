# CLAUDE.md — Claude Agent Instructions

## Overview
PosterBoxd is a buildless, 100% client-side web application for generating cinema & TV review posters from TMDB metadata and Letterboxd review links.

## Tech Stack
- **JavaScript**: Vanilla ES Modules (`import`/`export`), no bundlers (no Vite/Webpack/Rollup).
- **Rendering**: HTML5 Canvas 2D API (`src/rendering/`).
- **Styling**: Tailwind CSS via CDN.
- **Backend / API**: Serverless Cloudflare Worker proxy (`worker/`) for TMDB API requests with 24h edge caching.
- **Persistence**: `window.localStorage` for review character limits, transform offsets, and fetch history.

## Development Commands
No build step exists. To run locally, start any static web server:
- `python -m http.server 8080` or
- `npx http-server -p 8080 -c-1`
Then open `http://localhost:8080`.

For live TMDB data on localhost, put `TMDB_API_KEY=...` in the git-ignored `.env.local` and run `node scripts/dev-server.mjs` (http://localhost:8123).

## Architecture & Code Map
- `src/main.js`: Bootstraps views, services, UI controls, and loads fonts.
- `src/state.js`: Single reactive store holding active media, review, palette, and poster customization settings.
- `src/constants.js`: System limits, archetype names, and `STORY_SAFE_ZONE` (1080×1610 safe area).
- `src/rendering/canvas-renderer.js`: Main render loop, handles canvas dimensions (9:16, 4:5, 1:1, 2:3), style thumbnails, film grain, interactive hitboxes, and safe zone guidelines.
- `src/rendering/primitives.js`: Drawing helpers (typography fitting, badges, stars, palettes, footer branding).
- `src/rendering/posters/`: 22 poster style renderers (`floating-ticket.js`, `classic.js`, `editorial.js`, `polaroid.js`, `criterion.js`, `ticket.js`, `ios-glass.js`, `scoreboard.js`, `retro.js`, `marquee.js`, `vip-pass.js`, plus `brutalist.js`, `contact-sheet.js`, `glass-player.js`, `receipt.js`, `studio-editorial.js`, `studio-glass.js`; shared helpers in `studio-shared.js`).
- `src/ui/recents.js` + `src/services/letterboxd-rss.js`: Home's "Recents from @username" (Letterboxd RSS feed → poster cards → import).
- `src/ui/editor.js`: iOS-style editor shell (tool tabs, sub-tabs, style thumbnails, swipe).
- `src/ui/`: UI controller modules for search, design sliders, review form, asset pickers, and export.
- `worker/`: Cloudflare Worker: `/api/tmdb` (TMDB proxy) and `/api/letterboxd` (review pages and boxd.it links only) and `/api/letterboxd/rss` (a profile's RSS feed, for Home's Recents), see `worker/letterboxd.js`. Deploy with `cd worker && npx wrangler deploy`.
- `social/` + `community.html` + `src/social/`: PosterBoxd Social, a Cloudflare Worker (D1 database; a post stores its poster's recipe, which `src/social/poster-recipe.js` redraws in the browser, not an image) serving the whole app plus `/api/*` (accounts, posts, follows, likes, comments). `src/ui/share-to-community.js` adds the editor's Post button, shown only when `window.__POSTERBOXD_SOCIAL__` is set by that Worker. Render user content with `textContent` only (`src/social/dom.js`). See `social/README.md`; local run: `cd social && npm run db:migrate:local && npx wrangler dev`.
- `tests/`: test tooling only (the app stays buildless): `npm test` runs the Letterboxd parser unit tests, `npm run test:ui` a Playwright smoke test at 320px, 390px and desktop. CI runs both (`.github/workflows/tests.yml`).

## Key Rules
1. **Never introduce a build step or bundler**. Keep files vanilla ES Modules.
2. **Safe Zone Constraints**: In 9:16 aspect ratio (`h === 1920`), all content elements must stay within the centered 1080×1610 safe zone (`Y = 155` to `Y = 1765`).
3. **Movable Elements**: New visual components on posters must use `drawMovableGroup()` to support the interactive "Move & Resize" feature.
4. **Changelog per change, version per release**: Commit each change with a clear message and note it under `## [Unreleased]` in `CHANGELOG.md`. Bump the semantic version only when releasing (merging `preview` into `main`): `APP_VERSION`, `RELEASE_DATE` and `CURRENT_RELEASE_NOTES` in `src/constants.js`, the version badges in `index.html`, the `README.md` badge, and `CACHE_NAME` in `sw.js` (otherwise installed apps keep the old cache); then move the Unreleased notes under the new version. Run the tests (`cd tests && npm test`, plus `npm run test:ui` for UI changes) before committing.
5. **Per-style settings**: a new poster style needs an entry in `STYLE_SETTINGS` (`src/constants.js`) listing only the editor settings that visibly change it (and `QR_CODE_ARCHETYPES` if the QR code is part of its design); the editor hides every other control for that style. A new editor control needs a `data-setting` key. `tests/unit` fails if a style has no entry.

