// Accounts and sessions: PBKDF2-SHA256 password hashes and random session tokens.
// Only the SHA-256 of a session token is stored, so a database leak cannot be replayed as a login.
import { HttpError, parseCookies, now } from './http.js';

export const SESSION_COOKIE = 'pbx_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 100000; // the Workers runtime maximum

const encoder = new TextEncoder();

const toBase64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
const toHex = (bytes) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, iterations, salt, expected] = String(stored || '').split('$');
  if (scheme !== 'pbkdf2' || !salt || !expected) return false;
  const actual = new Uint8Array(await pbkdf2(password, fromBase64(salt), Number(iterations)));
  const wanted = fromBase64(expected);
  if (actual.length !== wanted.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i += 1) diff |= actual[i] ^ wanted[i];
  return diff === 0;
}

async function sha256Hex(text) {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
}

export async function createSession(env, userId) {
  const token = toBase64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' }[c]));
  const created = now();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)')
    .bind(await sha256Hex(token), userId, created + SESSION_TTL_MS, created)
    .run();
  return token;
}

export async function destroySession(env, request) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256Hex(token)).run();
}

/** The signed-in user for this request, or null. */
export async function getSessionUser(env, request) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token || token.length > 128) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.handle, u.display_name, u.email, u.bio, u.letterboxd, u.created_at, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?1`
  ).bind(await sha256Hex(token)).first();
  if (!row || row.expires_at < now()) return null;
  return row;
}

export async function requireUser(env, request) {
  const user = await getSessionUser(env, request);
  if (!user) throw new HttpError(401, 'Sign in first');
  return user;
}

export function sessionCookie(request, token) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  if (!token) return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}${secure}`;
}

/**
 * Daily housekeeping (Cron Trigger in wrangler.toml): drops expired sessions and throttle
 * counters whose window ended long ago. The longest throttle window is 1 hour, so a day is safe.
 */
export async function purgeExpired(env) {
  const current = now();
  const [sessions, limits] = await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?1').bind(current),
    env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?1').bind(current - 24 * 60 * 60 * 1000)
  ]);
  return { sessions: sessions.meta.changes, rateLimits: limits.meta.changes };
}

/**
 * Fixed-window throttle kept in D1. Throws 429 once `limit` hits land in `windowSeconds`.
 */
export async function rateLimit(env, bucket, limit, windowSeconds) {
  const current = now();
  const windowMs = windowSeconds * 1000;
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (bucket, count, window_start) VALUES (?1, 1, ?2)
     ON CONFLICT(bucket) DO UPDATE SET
       count = CASE WHEN window_start <= ?2 - ?3 THEN 1 ELSE count + 1 END,
       window_start = CASE WHEN window_start <= ?2 - ?3 THEN ?2 ELSE window_start END
     RETURNING count`
  ).bind(bucket, current, windowMs).first();
  if (row && row.count > limit) throw new HttpError(429, 'Too many attempts — try again later');
}
