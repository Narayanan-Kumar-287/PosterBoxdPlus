// Browser client for the PosterBoxd Social API (same origin, cookie session).

export const isSocialEnabled = () => typeof window !== 'undefined' && window.__POSTERBOXD_SOCIAL__ === true;

async function request(method, path, body) {
  const options = { method, credentials: 'same-origin', headers: { Accept: 'application/json' } };
  if (body instanceof FormData) {
    options.body = body;
  } else if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(path, options);
  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON error pages fall through to the generic message below.
  }
  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

const enc = encodeURIComponent;
const withCursor = (path, cursor) => (cursor ? `${path}${path.includes('?') ? '&' : '?'}cursor=${enc(cursor)}` : path);

let currentUserPromise = null;

export const api = {
  me(force = false) {
    if (force || !currentUserPromise) currentUserPromise = request('GET', '/api/me').then((d) => d.user).catch(() => null);
    return currentUserPromise;
  },
  async signup(fields) {
    const { user } = await request('POST', '/api/auth/signup', fields);
    currentUserPromise = Promise.resolve(user);
    return user;
  },
  async login(login, password) {
    const { user } = await request('POST', '/api/auth/login', { login, password });
    currentUserPromise = Promise.resolve(user);
    return user;
  },
  async logout() {
    await request('POST', '/api/auth/logout');
    currentUserPromise = Promise.resolve(null);
  },
  async updateMe(fields) {
    const { user } = await request('PATCH', '/api/me', fields);
    currentUserPromise = Promise.resolve(user);
    return user;
  },
  async deleteAccount(password) {
    await request('DELETE', '/api/me', { password });
    currentUserPromise = Promise.resolve(null);
  },
  feed: (scope, cursor) => request('GET', withCursor(`/api/feed?scope=${enc(scope)}`, cursor)),
  post: (id) => request('GET', `/api/posts/${enc(id)}`).then((d) => d.post),
  deletePost: (id) => request('DELETE', `/api/posts/${enc(id)}`),
  createPost: (imageBlob, meta) => {
    const form = new FormData();
    form.append('image', imageBlob, 'poster.jpg');
    form.append('meta', JSON.stringify(meta));
    return request('POST', '/api/posts', form).then((d) => d.post);
  },
  like: (id, liked) => request(liked ? 'POST' : 'DELETE', `/api/posts/${enc(id)}/like`),
  comments: (id) => request('GET', `/api/posts/${enc(id)}/comments`).then((d) => d.comments),
  addComment: (id, body) => request('POST', `/api/posts/${enc(id)}/comments`, { body }).then((d) => d.comment),
  deleteComment: (id) => request('DELETE', `/api/comments/${enc(id)}`),
  filmPosts: (mediaType, tmdbId, cursor) => request('GET', withCursor(`/api/films/${enc(mediaType)}/${enc(tmdbId)}/posts`, cursor)),
  profile: (handle) => request('GET', `/api/users/${enc(handle)}`),
  profilePosts: (handle, cursor) => request('GET', withCursor(`/api/users/${enc(handle)}/posts`, cursor)),
  followList: (handle, kind) => request('GET', `/api/users/${enc(handle)}/${kind}`).then((d) => d.users),
  follow: (handle, following) => request(following ? 'POST' : 'DELETE', `/api/users/${enc(handle)}/follow`),
  searchUsers: (q) => request('GET', `/api/users?q=${enc(q)}`).then((d) => d.users)
};
