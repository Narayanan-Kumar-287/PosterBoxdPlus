# PosterBoxd Social

A social layer for PosterBoxd on Cloudflare: people sign up, post the review posters they make in the studio, follow each other, and like and comment on posters.

One Cloudflare Worker serves everything from a single origin:

| Piece | Cloudflare product | What it holds |
|---|---|---|
| Static app (`index.html`, `community.html`, `src/`) | Workers static assets | The existing buildless studio, unchanged, plus the community page |
| `/api/*` social API | Worker (`social/src/`) | Accounts, sessions, posts, follows, likes, comments |
| Database | D1 (SQLite) | `social/migrations/` |
| Posters | D1 (`posts.recipe`) | A **recipe** per post: the settings that draw it (style, size, text, rating, colours, Move & Resize offsets) and the TMDB artwork URLs, about 3 KB. Browsers redraw it with the studio's renderers (`src/social/poster-recipe.js`) when the card scrolls into view and keep the result in Cache Storage. Posts made before recipes keep their JPEG in `post_images`, served from `/media/...`. |
| `/api/tmdb`, `/api/letterboxd` | same Worker | Reuses the proxy in `worker/` |

Because the page and the API share an origin, sign-in is an `HttpOnly`, `SameSite=Lax` cookie: no tokens in JavaScript. The studio shows a **Post** button and a **Community** link only when this Worker serves it; the GitHub Pages site stays as it is.

## Features

- Email + password accounts (PBKDF2-SHA256, 100k iterations); session tokens stored only as SHA-256 hashes
- **Post** from the poster editor: the poster (as JPEG), its film, rating, review and a caption
- Feeds: *Everyone* and *Following*, with keyset paging
- Post pages with likes and comments; owners can delete their posts and moderate comments
- Profiles with bio and Letterboxd link, follower/following lists, people search
- Film pages: every poster shared for a TMDB title (`#/film/movie/<id>`)
- Settings: edit profile, sign out, delete account (removes posts, images, likes, comments, follows)
- Protections: same-origin check on every write (CSRF), sign-up/login/post/comment throttles kept in D1, recipes capped at 24 KB whose images may only come from `image.tmdb.org` or `a.ltrbxd.com` (`social/src/recipe.js`), so a post cannot make viewers' browsers load anything else, all user text rendered as text only

## Deploy

You need a Cloudflare account (the free plan covers Workers and D1 to start; no R2 needed).

```bash
cd social
npm install
npx wrangler login
npx wrangler d1 create posterboxd-social        # copy the printed database_id into wrangler.toml
npm run db:migrate:remote
npx wrangler secret put TMDB_API_KEY            # for live search: your TMDB API Key (or TMDB_READ_TOKEN: the API Read Access Token)
npm run deploy
```

Wrangler prints the `*.workers.dev` URL. To use your own domain, add it under the Worker's *Settings → Domains & Routes*.

There is also a manual GitHub Actions workflow, **Deploy social (Cloudflare)**: add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository secrets (after filling in `database_id`), then run it from the Actions tab.

## Develop locally

```bash
cd social
npm install
npm run db:migrate:local
npx wrangler dev                    # http://localhost:8787 with local D1
```

End-to-end test (studio → sign up → post → like → comment), against the running dev server:

```bash
npx playwright install chromium
npm run db:reset-limits:local
npm run test:e2e
```

## API

All routes are JSON under `/api`; writes need the same-origin `Origin` header that browsers send.

| Method | Route | |
|---|---|---|
| POST | `/api/auth/signup` | `{ handle, email, password, displayName? }` |
| POST | `/api/auth/login` | `{ login, password }` (handle or email) |
| POST | `/api/auth/logout` | |
| GET / PATCH / DELETE | `/api/me` | current user; `{ displayName, bio, letterboxd }`; `{ password }` to delete |
| GET | `/api/feed?scope=global\|following&cursor=` | |
| POST | `/api/posts` | multipart: `image` + `meta` JSON |
| GET / DELETE | `/api/posts/:id` | |
| POST / DELETE | `/api/posts/:id/like` | |
| GET / POST | `/api/posts/:id/comments` | `{ body }` |
| DELETE | `/api/comments/:id` | author or post owner |
| GET | `/api/films/:movie\|tv/:tmdbId/posts` | |
| GET | `/api/users?q=` | search |
| GET | `/api/users/:handle` (`/posts`, `/followers`, `/following`) | |
| POST / DELETE | `/api/users/:handle/follow` | |

## Not included yet

Avatar uploads, notifications, reporting/blocking, email verification and password reset (needs an email sender such as Cloudflare Email Routing or a provider), and image resizing for feed thumbnails.
