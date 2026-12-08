// PosterBoxd Social API: accounts, poster posts, follows, likes and comments.
import { HttpError, json, readJson, newId, cleanText, now } from './http.js';
import {
  hashPassword, verifyPassword, createSession, destroySession, getSessionUser, requireUser,
  sessionCookie, rateLimit
} from './auth.js';

const HANDLE_RE = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const RESERVED_HANDLES = new Set(['admin', 'api', 'media', 'community', 'login', 'signup', 'settings', 'posterboxd', 'support', 'help']);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const PAGE_SIZE = 20;

// ---------------------------------------------------------------------------
// Serialisers

const publicUser = (row) => ({
  handle: row.handle,
  displayName: row.display_name,
  bio: row.bio || '',
  letterboxd: row.letterboxd || '',
  joinedAt: row.created_at
});

const POST_SELECT = `
  SELECT p.*, u.handle, u.display_name,
         (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS like_count,
         (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count,
         EXISTS (SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = ?1) AS viewer_liked
    FROM posts p JOIN users u ON u.id = p.user_id`;

const serialisePost = (row) => ({
  id: row.id,
  author: { handle: row.handle, displayName: row.display_name },
  imageUrl: `/media/${row.image_key}`,
  width: row.width,
  height: row.height,
  film: {
    mediaType: row.media_type,
    tmdbId: row.tmdb_id,
    title: row.title,
    year: row.year
  },
  rating: row.rating,
  likedFilm: Boolean(row.liked_film),
  review: row.review,
  caption: row.caption,
  archetype: row.archetype,
  createdAt: row.created_at,
  likeCount: row.like_count,
  commentCount: row.comment_count,
  viewerLiked: Boolean(row.viewer_liked)
});

// Keyset pagination: cursor is "<created_at>_<id>" of the last post on the previous page.
function cursorClause(cursor, firstParam) {
  const match = /^(\d{1,15})_([0-9a-zA-Z]{1,32})$/.exec(String(cursor || ''));
  if (!match) return { sql: '', params: [] };
  return {
    sql: ` AND (p.created_at < ?${firstParam} OR (p.created_at = ?${firstParam} AND p.id < ?${firstParam + 1}))`,
    params: [Number(match[1]), match[2]]
  };
}

async function listPosts(env, viewerId, where, whereParams, cursor) {
  const base = 2 + whereParams.length;
  const page = cursorClause(cursor, base);
  const { results } = await env.DB.prepare(
    `${POST_SELECT} WHERE 1 = 1 ${where}${page.sql} ORDER BY p.created_at DESC, p.id DESC LIMIT ${PAGE_SIZE + 1}`
  ).bind(viewerId || '', ...whereParams, ...page.params).all();
  const posts = results.slice(0, PAGE_SIZE).map(serialisePost);
  const last = results.length > PAGE_SIZE ? posts[posts.length - 1] : null;
  return { posts, nextCursor: last ? `${last.createdAt}_${last.id}` : null };
}

async function getPostRow(env, viewerId, postId) {
  return env.DB.prepare(`${POST_SELECT} WHERE p.id = ?2`).bind(viewerId || '', postId).first();
}

async function findUserByHandle(env, handle) {
  if (!HANDLE_RE.test(handle)) return null;
  return env.DB.prepare('SELECT * FROM users WHERE handle = ?1').bind(handle).first();
}

const clientIp = (request) => request.headers.get('CF-Connecting-IP') || 'local';

// ---------------------------------------------------------------------------
// Auth

async function signup(request, env) {
  await rateLimit(env, `signup:${clientIp(request)}`, 5, 3600);
  const body = await readJson(request);
  const handle = cleanText(body.handle, 20);
  const email = cleanText(body.email, 254).toLowerCase();
  const password = String(body.password || '');
  const displayName = cleanText(body.displayName, 50) || handle;

  if (!HANDLE_RE.test(handle)) throw new HttpError(400, 'Handle must be 3–20 letters, numbers or underscores');
  if (RESERVED_HANDLES.has(handle.toLowerCase())) throw new HttpError(400, 'That handle is reserved');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be at least 8 characters');

  const taken = await env.DB.prepare('SELECT handle, email FROM users WHERE handle = ?1 OR email = ?2').bind(handle, email).first();
  if (taken) {
    throw new HttpError(409, taken.handle.toLowerCase() === handle.toLowerCase() ? 'That handle is taken' : 'An account with that email already exists');
  }

  const id = newId();
  await env.DB.prepare(
    'INSERT INTO users (id, handle, email, display_name, password_hash, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)'
  ).bind(id, handle, email, displayName, await hashPassword(password), now()).run();

  const token = await createSession(env, id);
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(id).first();
  return json({ user: { ...publicUser(user), email } }, 201, { 'Set-Cookie': sessionCookie(request, token) });
}

async function login(request, env) {
  await rateLimit(env, `login:${clientIp(request)}`, 10, 900);
  const body = await readJson(request);
  const identifier = cleanText(body.login, 254);
  const password = String(body.password || '');
  const user = await env.DB.prepare('SELECT * FROM users WHERE handle = ?1 OR email = ?1').bind(identifier).first();
  // Verify against a dummy hash when the user is unknown so timing does not reveal which accounts exist.
  const ok = await verifyPassword(password, user?.password_hash || 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=');
  if (!user || !ok) throw new HttpError(401, 'Wrong handle/email or password');
  const token = await createSession(env, user.id);
  return json({ user: { ...publicUser(user), email: user.email } }, 200, { 'Set-Cookie': sessionCookie(request, token) });
}

async function logout(request, env) {
  await destroySession(env, request);
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(request, null) });
}

async function me(request, env) {
  const user = await getSessionUser(env, request);
  return json({ user: user ? { ...publicUser(user), email: user.email } : null });
}

async function updateMe(request, env) {
  const user = await requireUser(env, request);
  const body = await readJson(request);
  const displayName = body.displayName === undefined ? user.display_name : (cleanText(body.displayName, 50) || user.handle);
  const bio = body.bio === undefined ? user.bio : cleanText(body.bio, 280);
  let letterboxd = body.letterboxd === undefined ? user.letterboxd : cleanText(body.letterboxd, 30).replace(/^@/, '');
  if (letterboxd && !/^[a-zA-Z0-9_]{1,30}$/.test(letterboxd)) throw new HttpError(400, 'Letterboxd username can only hold letters, numbers and underscores');
  await env.DB.prepare('UPDATE users SET display_name = ?1, bio = ?2, letterboxd = ?3 WHERE id = ?4')
    .bind(displayName, bio, letterboxd, user.id).run();
  const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(user.id).first();
  return json({ user: { ...publicUser(updated), email: updated.email } });
}

async function deleteMe(request, env) {
  const user = await requireUser(env, request);
  const body = await readJson(request);
  const row = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?1').bind(user.id).first();
  if (!(await verifyPassword(String(body.password || ''), row.password_hash))) throw new HttpError(401, 'Wrong password');
  const { results } = await env.DB.prepare('SELECT image_key FROM posts WHERE user_id = ?1').bind(user.id).all();
  const keys = results.map((r) => r.image_key);
  for (let i = 0; i < keys.length; i += 1000) await env.MEDIA.delete(keys.slice(i, i + 1000));
  // D1 enforces foreign keys, so cascades remove sessions, posts, follows, likes and comments.
  await env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(user.id).run();
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(request, null) });
}

// ---------------------------------------------------------------------------
// Posts

function sniffImageType(bytes) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { type: 'image/png', ext: 'png' };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  return null;
}

const clampInt = (value, min, max) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : min;
};

async function createPost(request, env) {
  const user = await requireUser(env, request);
  await rateLimit(env, `post:${user.id}`, 30, 3600);

  const declaredLength = Number(request.headers.get('Content-Length') || 0);
  if (declaredLength > MAX_IMAGE_BYTES + 64 * 1024) throw new HttpError(413, 'Poster image is too large (10 MB max)');

  let form;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, 'Expected multipart form data');
  }
  const image = form.get('image');
  if (!image || typeof image === 'string') throw new HttpError(400, 'Attach the poster image');
  if (image.size > MAX_IMAGE_BYTES) throw new HttpError(413, 'Poster image is too large (10 MB max)');
  const bytes = new Uint8Array(await image.arrayBuffer());
  const kind = sniffImageType(bytes);
  if (!kind) throw new HttpError(415, 'Poster must be a PNG, JPEG or WebP image');

  let meta = {};
  try {
    meta = JSON.parse(String(form.get('meta') || '{}')) || {};
  } catch {
    throw new HttpError(400, 'Poster details are not valid JSON');
  }

  const id = newId();
  const imageKey = `posters/${user.id}/${id}.${kind.ext}`;
  const mediaType = meta.mediaType === 'tv' ? 'tv' : 'movie';
  const tmdbId = Number.isInteger(Number(meta.tmdbId)) && Number(meta.tmdbId) > 0 ? Number(meta.tmdbId) : null;
  const rating = Number(meta.rating);

  await env.MEDIA.put(imageKey, bytes, { httpMetadata: { contentType: kind.type, cacheControl: 'public, max-age=31536000, immutable' } });
  try {
    await env.DB.prepare(
      `INSERT INTO posts (id, user_id, image_key, width, height, media_type, tmdb_id, title, year, rating, liked_film, review, caption, archetype, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`
    ).bind(
      id, user.id, imageKey,
      clampInt(meta.width, 1, 4000), clampInt(meta.height, 1, 4000),
      mediaType, tmdbId,
      cleanText(meta.title, 200), cleanText(meta.year, 10),
      Number.isFinite(rating) && rating >= 0 && rating <= 5 ? Math.round(rating * 2) / 2 : null,
      meta.likedFilm ? 1 : 0,
      cleanText(meta.review, 2000), cleanText(meta.caption, 500), cleanText(meta.archetype, 40),
      now()
    ).run();
  } catch (error) {
    await env.MEDIA.delete(imageKey);
    throw error;
  }
  return json({ post: serialisePost(await getPostRow(env, user.id, id)) }, 201);
}

async function getPost(request, env, { id }) {
  const viewer = await getSessionUser(env, request);
  const row = await getPostRow(env, viewer?.id, id);
  if (!row) throw new HttpError(404, 'Post not found');
  return json({ post: serialisePost(row) });
}

async function deletePost(request, env, { id }) {
  const user = await requireUser(env, request);
  const post = await env.DB.prepare('SELECT user_id, image_key FROM posts WHERE id = ?1').bind(id).first();
  if (!post) throw new HttpError(404, 'Post not found');
  if (post.user_id !== user.id) throw new HttpError(403, 'You can only delete your own posts');
  await env.DB.prepare('DELETE FROM posts WHERE id = ?1').bind(id).run();
  await env.MEDIA.delete(post.image_key);
  return json({ ok: true });
}

async function feed(request, env) {
  const viewer = await getSessionUser(env, request);
  const url = new URL(request.url);
  const scope = url.searchParams.get('scope') === 'following' ? 'following' : 'global';
  if (scope === 'following') {
    if (!viewer) throw new HttpError(401, 'Sign in to see who you follow');
    return json(await listPosts(env, viewer.id,
      'AND (p.user_id = ?2 OR p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = ?2))',
      [viewer.id], url.searchParams.get('cursor')));
  }
  return json(await listPosts(env, viewer?.id, '', [], url.searchParams.get('cursor')));
}

async function filmPosts(request, env, { mediaType, tmdbId }) {
  const viewer = await getSessionUser(env, request);
  const url = new URL(request.url);
  return json(await listPosts(env, viewer?.id, 'AND p.media_type = ?2 AND p.tmdb_id = ?3',
    [mediaType, Number(tmdbId)], url.searchParams.get('cursor')));
}

// ---------------------------------------------------------------------------
// Likes and comments

async function likePost(request, env, { id }, liked) {
  const user = await requireUser(env, request);
  const exists = await env.DB.prepare('SELECT 1 FROM posts WHERE id = ?1').bind(id).first();
  if (!exists) throw new HttpError(404, 'Post not found');
  if (liked) {
    await env.DB.prepare('INSERT OR IGNORE INTO likes (user_id, post_id, created_at) VALUES (?1, ?2, ?3)').bind(user.id, id, now()).run();
  } else {
    await env.DB.prepare('DELETE FROM likes WHERE user_id = ?1 AND post_id = ?2').bind(user.id, id).run();
  }
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM likes WHERE post_id = ?1').bind(id).first();
  return json({ liked, likeCount: row.n });
}

async function listComments(request, env, { id }) {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.body, c.created_at, u.handle, u.display_name
       FROM comments c JOIN users u ON u.id = c.user_id
      WHERE c.post_id = ?1 ORDER BY c.created_at ASC LIMIT 200`
  ).bind(id).all();
  return json({
    comments: results.map((row) => ({
      id: row.id, body: row.body, createdAt: row.created_at,
      author: { handle: row.handle, displayName: row.display_name }
    }))
  });
}

async function addComment(request, env, { id }) {
  const user = await requireUser(env, request);
  await rateLimit(env, `comment:${user.id}`, 60, 600);
  const body = cleanText((await readJson(request)).body, 1000);
  if (!body) throw new HttpError(400, 'Write something first');
  const exists = await env.DB.prepare('SELECT 1 FROM posts WHERE id = ?1').bind(id).first();
  if (!exists) throw new HttpError(404, 'Post not found');
  const commentId = newId();
  const createdAt = now();
  await env.DB.prepare('INSERT INTO comments (id, post_id, user_id, body, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(commentId, id, user.id, body, createdAt).run();
  return json({ comment: { id: commentId, body, createdAt, author: { handle: user.handle, displayName: user.display_name } } }, 201);
}

async function deleteComment(request, env, { id }) {
  const user = await requireUser(env, request);
  const row = await env.DB.prepare(
    'SELECT c.user_id, p.user_id AS post_owner FROM comments c JOIN posts p ON p.id = c.post_id WHERE c.id = ?1'
  ).bind(id).first();
  if (!row) throw new HttpError(404, 'Comment not found');
  // Commenters can remove their own comments; poster owners can moderate their own posts.
  if (row.user_id !== user.id && row.post_owner !== user.id) throw new HttpError(403, 'Not allowed');
  await env.DB.prepare('DELETE FROM comments WHERE id = ?1').bind(id).run();
  return json({ ok: true });
}

// ---------------------------------------------------------------------------
// Profiles and follows

async function profile(request, env, { handle }) {
  const viewer = await getSessionUser(env, request);
  const user = await findUserByHandle(env, handle);
  if (!user) throw new HttpError(404, 'No such user');
  const stats = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM posts WHERE user_id = ?1) AS posts,
            (SELECT COUNT(*) FROM follows WHERE followee_id = ?1) AS followers,
            (SELECT COUNT(*) FROM follows WHERE follower_id = ?1) AS following,
            EXISTS (SELECT 1 FROM follows WHERE follower_id = ?2 AND followee_id = ?1) AS viewer_follows`
  ).bind(user.id, viewer?.id || '').first();
  return json({
    user: publicUser(user),
    stats: { posts: stats.posts, followers: stats.followers, following: stats.following },
    viewerFollows: Boolean(stats.viewer_follows),
    isViewer: viewer?.id === user.id
  });
}

async function profilePosts(request, env, { handle }) {
  const viewer = await getSessionUser(env, request);
  const user = await findUserByHandle(env, handle);
  if (!user) throw new HttpError(404, 'No such user');
  return json(await listPosts(env, viewer?.id, 'AND p.user_id = ?2', [user.id], new URL(request.url).searchParams.get('cursor')));
}

async function follow(request, env, { handle }, following) {
  const viewer = await requireUser(env, request);
  const user = await findUserByHandle(env, handle);
  if (!user) throw new HttpError(404, 'No such user');
  if (user.id === viewer.id) throw new HttpError(400, "You can't follow yourself");
  if (following) {
    await env.DB.prepare('INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (?1, ?2, ?3)').bind(viewer.id, user.id, now()).run();
  } else {
    await env.DB.prepare('DELETE FROM follows WHERE follower_id = ?1 AND followee_id = ?2').bind(viewer.id, user.id).run();
  }
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM follows WHERE followee_id = ?1').bind(user.id).first();
  return json({ following, followers: row.n });
}

async function followList(request, env, { handle, kind }) {
  const user = await findUserByHandle(env, handle);
  if (!user) throw new HttpError(404, 'No such user');
  const sql = kind === 'followers'
    ? 'SELECT u.* FROM follows f JOIN users u ON u.id = f.follower_id WHERE f.followee_id = ?1 ORDER BY f.created_at DESC LIMIT 200'
    : 'SELECT u.* FROM follows f JOIN users u ON u.id = f.followee_id WHERE f.follower_id = ?1 ORDER BY f.created_at DESC LIMIT 200';
  const { results } = await env.DB.prepare(sql).bind(user.id).all();
  return json({ users: results.map(publicUser) });
}

async function searchUsers(request, env) {
  const q = cleanText(new URL(request.url).searchParams.get('q'), 30).replace(/[%_\\]/g, '');
  if (q.length < 1) return json({ users: [] });
  const { results } = await env.DB.prepare(
    "SELECT * FROM users WHERE handle LIKE ?1 OR display_name LIKE ?1 ORDER BY handle LIMIT 20"
  ).bind(`%${q}%`).all();
  return json({ users: results.map(publicUser) });
}

// ---------------------------------------------------------------------------
// Router

const ROUTES = [
  ['POST', /^\/api\/auth\/signup$/, signup],
  ['POST', /^\/api\/auth\/login$/, login],
  ['POST', /^\/api\/auth\/logout$/, logout],
  ['GET', /^\/api\/me$/, me],
  ['PATCH', /^\/api\/me$/, updateMe],
  ['DELETE', /^\/api\/me$/, deleteMe],
  ['GET', /^\/api\/feed$/, feed],
  ['POST', /^\/api\/posts$/, createPost],
  ['GET', /^\/api\/posts\/(?<id>[0-9a-zA-Z]{1,32})$/, getPost],
  ['DELETE', /^\/api\/posts\/(?<id>[0-9a-zA-Z]{1,32})$/, deletePost],
  ['POST', /^\/api\/posts\/(?<id>[0-9a-zA-Z]{1,32})\/like$/, (r, e, p) => likePost(r, e, p, true)],
  ['DELETE', /^\/api\/posts\/(?<id>[0-9a-zA-Z]{1,32})\/like$/, (r, e, p) => likePost(r, e, p, false)],
  ['GET', /^\/api\/posts\/(?<id>[0-9a-zA-Z]{1,32})\/comments$/, listComments],
  ['POST', /^\/api\/posts\/(?<id>[0-9a-zA-Z]{1,32})\/comments$/, addComment],
  ['DELETE', /^\/api\/comments\/(?<id>[0-9a-zA-Z]{1,32})$/, deleteComment],
  ['GET', /^\/api\/films\/(?<mediaType>movie|tv)\/(?<tmdbId>\d{1,10})\/posts$/, filmPosts],
  ['GET', /^\/api\/users$/, searchUsers],
  ['GET', /^\/api\/users\/(?<handle>[a-zA-Z0-9_]{1,30})$/, profile],
  ['GET', /^\/api\/users\/(?<handle>[a-zA-Z0-9_]{1,30})\/posts$/, profilePosts],
  ['GET', /^\/api\/users\/(?<handle>[a-zA-Z0-9_]{1,30})\/(?<kind>followers|following)$/, followList],
  ['POST', /^\/api\/users\/(?<handle>[a-zA-Z0-9_]{1,30})\/follow$/, (r, e, p) => follow(r, e, p, true)],
  ['DELETE', /^\/api\/users\/(?<handle>[a-zA-Z0-9_]{1,30})\/follow$/, (r, e, p) => follow(r, e, p, false)]
];

export async function handleSocialApi(request, env) {
  const { pathname } = new URL(request.url);
  let pathMatched = false;
  for (const [method, pattern, handler] of ROUTES) {
    const match = pattern.exec(pathname);
    if (!match) continue;
    pathMatched = true;
    if (method === request.method) return handler(request, env, match.groups || {});
  }
  throw new HttpError(pathMatched ? 405 : 404, pathMatched ? 'Method not allowed' : 'Unknown API route');
}
