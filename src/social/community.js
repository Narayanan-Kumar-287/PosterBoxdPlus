// PosterBoxd Community: feed, posts, profiles, film pages and settings (hash-routed).
import { api, isSocialEnabled } from './api.js';
import { h, icon, avatar, timeAgo, stars } from './dom.js';
import { openAuthDialog } from './auth-dialog.js';
import { postImage, downloadPostImage } from './poster-image.js';

const main = document.getElementById('community-main');
const accountSlot = document.getElementById('community-account');
let viewer = null;
let renderToken = 0;

// ---------------------------------------------------------------------------
// Shared pieces

const link = (href, props, ...children) => h('a', { href, ...props }, ...children);
const userLink = (user, extra = 'font-semibold text-white hover:underline') => link(`#/u/${user.handle}`, { class: extra, text: user.displayName });
const handleText = (user) => h('span', { class: 'text-gray-500 text-xs', text: `@${user.handle}` });

function toast(message, isError = false) {
  const el = h('div', { class: `pbx-toast ${isError ? 'pbx-toast--error' : ''}`, role: 'status', text: message });
  document.body.append(el);
  setTimeout(() => el.remove(), 2800);
}

async function requireViewer(reason) {
  if (viewer) return viewer;
  const user = await openAuthDialog({ reason });
  if (user) setViewer(user);
  return user;
}

function setViewer(user) {
  viewer = user;
  renderAccount();
}

function renderAccount() {
  if (!viewer) {
    accountSlot.replaceChildren(h('button', {
      type: 'button', class: 'pbx-btn pbx-btn--primary',
      onclick: async () => { if (await requireViewer()) route(); }
    }, 'Sign in'));
    return;
  }
  accountSlot.replaceChildren(
    link(`#/u/${viewer.handle}`, { class: 'flex items-center gap-2', title: 'Your profile', 'aria-label': 'Your profile' }, avatar(viewer, 34)),
    link('#/settings', { class: 'pbx-iconbtn', title: 'Settings', 'aria-label': 'Settings' }, icon('gear'))
  );
}

function emptyState(iconName, title, body, action) {
  return h('div', { class: 'pbx-empty' },
    h('div', { class: 'pbx-empty-icon' }, icon(iconName)),
    h('h2', { class: 'text-base font-bold text-white', text: title }),
    body ? h('p', { class: 'text-sm text-gray-400 max-w-sm', text: body }) : null,
    action || null);
}

const createPosterButton = () => link('./', { class: 'pbx-btn pbx-btn--primary' }, icon('wand-magic-sparkles'), ' Make a poster');

function likeButton(post) {
  const count = h('span', { text: post.likeCount });
  const button = h('button', {
    type: 'button',
    class: `pbx-action ${post.viewerLiked ? 'is-liked' : ''}`,
    'aria-pressed': String(post.viewerLiked),
    'aria-label': post.viewerLiked ? 'Unlike' : 'Like',
    onclick: async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!(await requireViewer('Sign in to like posters.'))) return;
      const next = !post.viewerLiked;
      try {
        const result = await api.like(post.id, next);
        post.viewerLiked = result.liked;
        post.likeCount = result.likeCount;
        button.classList.toggle('is-liked', post.viewerLiked);
        button.setAttribute('aria-pressed', String(post.viewerLiked));
        button.setAttribute('aria-label', post.viewerLiked ? 'Unlike' : 'Like');
        button.firstChild.className = `fa-${post.viewerLiked ? 'solid' : 'regular'} fa-heart`;
        count.textContent = post.likeCount;
      } catch (error) {
        toast(error.message, true);
      }
    }
  }, h('i', { class: `fa-${post.viewerLiked ? 'solid' : 'regular'} fa-heart`, 'aria-hidden': 'true' }), count);
  return button;
}

function filmLine(post) {
  const label = `${post.film.title || 'Untitled'}${post.film.year ? ` (${post.film.year})` : ''}`;
  const rating = stars(post.rating);
  return h('div', { class: 'flex items-baseline gap-2 min-w-0' },
    post.film.tmdbId
      ? link(`#/film/${post.film.mediaType}/${post.film.tmdbId}`, { class: 'font-semibold text-white truncate hover:underline', text: label })
      : h('span', { class: 'font-semibold text-white truncate', text: label }),
    rating ? h('span', { class: 'text-lbgreen text-sm shrink-0', 'aria-label': `${post.rating} stars`, text: rating }) : null,
    post.likedFilm ? h('i', { class: 'fa-solid fa-heart text-lborange text-xs shrink-0', title: 'Liked the film', 'aria-label': 'Liked the film' }) : null);
}

function postCard(post) {
  return h('article', { class: 'pbx-card' },
    h('header', { class: 'flex items-center gap-2.5 px-3 py-2.5' },
      link(`#/u/${post.author.handle}`, { 'aria-hidden': 'true', tabindex: '-1' }, avatar(post.author, 32)),
      h('div', { class: 'min-w-0 flex-1 leading-tight' },
        userLink(post.author, 'font-semibold text-sm text-white hover:underline'),
        h('div', { class: 'text-[11px] text-gray-500' }, `@${post.author.handle} · ${timeAgo(post.createdAt)}`))),
    link(`#/p/${post.id}`, { class: 'block pbx-poster', style: `aspect-ratio:${post.width}/${post.height}`, 'aria-label': `Open poster for ${post.film.title}` },
      postImage(post, { width: 720, alt: `${post.film.title} review poster by @${post.author.handle}` })),
    h('div', { class: 'px-3 pt-2.5 pb-3 space-y-1.5' },
      filmLine(post),
      post.caption ? h('p', { class: 'text-sm text-gray-300 line-clamp-3 whitespace-pre-line', text: post.caption }) : null,
      h('div', { class: 'flex items-center gap-1 -ml-2 pt-0.5' },
        likeButton(post),
        link(`#/p/${post.id}`, { class: 'pbx-action', 'aria-label': `${post.commentCount} comments` }, icon('comment', 'fa-regular'), h('span', { text: post.commentCount })))));
}

/** A grid of post cards with "Load more" keyset paging. */
function postGrid(loader, empty) {
  const grid = h('div', { class: 'pbx-grid' });
  const more = h('button', { type: 'button', class: 'pbx-btn pbx-btn--ghost hidden mx-auto' }, 'Load more');
  const wrap = h('div', { class: 'space-y-6' }, grid, h('div', { class: 'flex' }, more));
  let cursor = null;

  const load = async () => {
    more.disabled = true;
    try {
      const page = await loader(cursor);
      if (!cursor && page.posts.length === 0) {
        wrap.replaceChildren(empty);
        return;
      }
      grid.append(...page.posts.map(postCard));
      cursor = page.nextCursor;
      more.classList.toggle('hidden', !cursor);
    } catch (error) {
      wrap.replaceChildren(emptyState('triangle-exclamation', 'Could not load posters', error.message));
    } finally {
      more.disabled = false;
    }
  };
  more.addEventListener('click', load);
  load();
  return wrap;
}

// ---------------------------------------------------------------------------
// Views

function feedView(scope) {
  const tabs = h('div', { class: 'pbx-tabs', role: 'tablist' },
    link('#/', { role: 'tab', 'aria-selected': String(scope === 'global'), class: `pbx-tab ${scope === 'global' ? 'is-active' : ''}` }, 'Everyone'),
    link('#/following', { role: 'tab', 'aria-selected': String(scope === 'following'), class: `pbx-tab ${scope === 'following' ? 'is-active' : ''}` }, 'Following'));

  if (scope === 'following' && !viewer) {
    return [tabs, emptyState('user-group', 'See posters from people you follow', 'Sign in, follow other film fans and their posters show up here.',
      h('button', { type: 'button', class: 'pbx-btn pbx-btn--primary', onclick: async () => { if (await requireViewer()) route(); } }, 'Sign in'))];
  }
  return [tabs, postGrid((cursor) => api.feed(scope, cursor),
    scope === 'following'
      ? emptyState('user-group', 'Nothing here yet', 'Follow people from the Everyone feed, or share your own poster.', createPosterButton())
      : emptyState('film', 'No posters yet', 'Be the first: make a review poster in the studio and tap Post.', createPosterButton()))];
}

async function postView(id) {
  const post = await api.post(id);
  document.title = `${post.film.title} by @${post.author.handle} — PosterBoxd`;
  const isOwner = viewer?.handle === post.author.handle;

  const commentsList = h('ul', { class: 'space-y-3' });
  const renderComment = (comment) => {
    const canDelete = viewer && (viewer.handle === comment.author.handle || isOwner);
    const item = h('li', { class: 'flex gap-2.5' },
      link(`#/u/${comment.author.handle}`, { 'aria-hidden': 'true', tabindex: '-1' }, avatar(comment.author, 28)),
      h('div', { class: 'min-w-0 flex-1' },
        h('div', { class: 'text-xs' }, userLink(comment.author), ' ', h('span', { class: 'text-gray-500', text: `· ${timeAgo(comment.createdAt)}` })),
        h('p', { class: 'text-sm text-gray-200 whitespace-pre-line break-words', text: comment.body })),
      canDelete ? h('button', {
        type: 'button', class: 'pbx-iconbtn pbx-iconbtn--sm', 'aria-label': 'Delete comment',
        onclick: async () => {
          if (!confirm('Delete this comment?')) return;
          try { await api.deleteComment(comment.id); item.remove(); } catch (error) { toast(error.message, true); }
        }
      }, icon('trash-can', 'fa-regular')) : null);
    return item;
  };
  api.comments(id).then((comments) => {
    commentsList.replaceChildren(...(comments.length ? comments.map(renderComment) : [h('li', { class: 'pbx-no-comments text-sm text-gray-500', text: 'No comments yet.' })]));
  }).catch((error) => commentsList.replaceChildren(h('li', { class: 'pbx-error', text: error.message })));

  const commentInput = h('textarea', { class: 'pbx-input min-h-[44px]', rows: 2, maxlength: 1000, placeholder: 'Add a comment…', 'aria-label': 'Comment' });
  const commentForm = h('form', {
    class: 'flex gap-2 items-end',
    onsubmit: async (event) => {
      event.preventDefault();
      const body = commentInput.value.trim();
      if (!body || !(await requireViewer('Sign in to comment.'))) return;
      try {
        const comment = await api.addComment(id, body);
        commentsList.querySelector('.pbx-no-comments')?.remove();
        commentsList.append(renderComment(comment));
        commentInput.value = '';
      } catch (error) {
        toast(error.message, true);
      }
    }
  }, commentInput, h('button', { type: 'submit', class: 'pbx-btn pbx-btn--primary' }, 'Post'));

  return h('div', { class: 'pbx-detail' },
    h('div', { class: 'pbx-poster pbx-detail-poster', style: `aspect-ratio:${post.width}/${post.height}` },
      postImage(post, { width: 1080, eager: true, alt: `${post.film.title} review poster by @${post.author.handle}` })),
    h('section', { class: 'space-y-4 min-w-0' },
      h('div', { class: 'flex items-center gap-3' },
        link(`#/u/${post.author.handle}`, { 'aria-hidden': 'true', tabindex: '-1' }, avatar(post.author, 44)),
        h('div', { class: 'min-w-0 flex-1 leading-tight' }, userLink(post.author), h('div', {}, handleText(post.author), h('span', { class: 'text-gray-500 text-xs', text: ` · ${timeAgo(post.createdAt)}` })))),
      h('div', { class: 'text-lg' }, filmLine(post)),
      post.caption ? h('p', { class: 'text-sm text-gray-200 whitespace-pre-line break-words', text: post.caption }) : null,
      post.review ? h('blockquote', { class: 'pbx-quote', text: post.review }) : null,
      h('div', { class: 'flex items-center gap-1 -ml-2 flex-wrap' },
        likeButton(post),
        h('button', {
          type: 'button', class: 'pbx-action', 'aria-label': 'Download poster',
          onclick: () => downloadPostImage(post).catch((error) => toast(error.message, true))
        }, icon('download')),
        navigator.share ? h('button', {
          type: 'button', class: 'pbx-action', 'aria-label': 'Share',
          onclick: () => navigator.share({ title: document.title, url: location.href }).catch(() => {})
        }, icon('arrow-up-from-bracket')) : null,
        isOwner ? h('button', {
          type: 'button', class: 'pbx-action text-red-400 ml-auto', 'aria-label': 'Delete post',
          onclick: async () => {
            if (!confirm('Delete this poster? This cannot be undone.')) return;
            try { await api.deletePost(id); toast('Poster deleted'); location.hash = `#/u/${post.author.handle}`; } catch (error) { toast(error.message, true); }
          }
        }, icon('trash-can', 'fa-regular'), ' Delete') : null),
      h('div', { class: 'pbx-panel space-y-3' },
        h('h2', { class: 'text-sm font-bold text-white', text: 'Comments' }),
        commentsList,
        commentForm)));
}

async function profileView(handle) {
  const data = await api.profile(handle);
  const { user, stats } = data;
  document.title = `${user.displayName} (@${user.handle}) — PosterBoxd`;
  let following = data.viewerFollows;
  const followers = h('strong', { class: 'text-white', text: stats.followers });

  const followButton = h('button', {
    type: 'button',
    class: `pbx-btn ${following ? 'pbx-btn--ghost' : 'pbx-btn--primary'}`,
    onclick: async () => {
      if (!(await requireViewer(`Sign in to follow @${user.handle}.`))) return;
      if (viewer.handle.toLowerCase() === user.handle.toLowerCase()) return;
      try {
        const result = await api.follow(user.handle, !following);
        following = result.following;
        followers.textContent = result.followers;
        followButton.textContent = following ? 'Following' : 'Follow';
        followButton.className = `pbx-btn ${following ? 'pbx-btn--ghost' : 'pbx-btn--primary'}`;
      } catch (error) {
        toast(error.message, true);
      }
    }
  }, following ? 'Following' : 'Follow');

  const statButton = (count, label, kind) => h('button', {
    type: 'button', class: 'hover:underline',
    onclick: () => showFollowList(user.handle, kind)
  }, count, ` ${label}`);

  return [
    h('section', { class: 'pbx-profile' },
      avatar(user, 84),
      h('div', { class: 'min-w-0 flex-1 space-y-2' },
        h('div', { class: 'flex items-center gap-3 flex-wrap' },
          h('div', { class: 'leading-tight' }, h('h1', { class: 'text-xl font-bold text-white', text: user.displayName }), handleText(user)),
          data.isViewer ? link('#/settings', { class: 'pbx-btn pbx-btn--ghost' }, 'Edit profile') : followButton),
        user.bio ? h('p', { class: 'text-sm text-gray-300 whitespace-pre-line break-words', text: user.bio }) : null,
        h('div', { class: 'flex gap-4 text-sm text-gray-400 flex-wrap' },
          h('span', {}, h('strong', { class: 'text-white', text: stats.posts }), ' posters'),
          statButton(followers, 'followers', 'followers'),
          statButton(h('strong', { class: 'text-white', text: stats.following }), 'following', 'following'),
          user.letterboxd ? link(`https://letterboxd.com/${encodeURIComponent(user.letterboxd)}/`, { class: 'text-lbgreen hover:underline', target: '_blank', rel: 'noopener noreferrer' }, icon('arrow-up-right-from-square', 'text-[10px]'), ` letterboxd/${user.letterboxd}`) : null))),
    postGrid((cursor) => api.profilePosts(user.handle, cursor),
      emptyState('image', data.isViewer ? 'You have not posted yet' : 'No posters yet', data.isViewer ? 'Make a poster in the studio and tap Post to share it here.' : null, data.isViewer ? createPosterButton() : null))
  ];
}

async function showFollowList(handle, kind) {
  const list = h('ul', { class: 'space-y-2 max-h-[60vh] overflow-y-auto' }, h('li', { class: 'text-sm text-gray-500', text: 'Loading…' }));
  const overlay = h('div', { class: 'pbx-overlay', onclick: (e) => { if (e.target === overlay || e.target.closest('a')) overlay.remove(); } },
    h('div', { class: 'pbx-dialog space-y-3', role: 'dialog', 'aria-modal': 'true', 'aria-label': kind },
      h('div', { class: 'flex items-center justify-between' },
        h('h2', { class: 'text-base font-bold text-white capitalize', text: kind }),
        h('button', { type: 'button', class: 'pbx-iconbtn', 'aria-label': 'Close', onclick: () => overlay.remove() }, icon('xmark'))),
      list));
  document.body.append(overlay);
  try {
    const users = await api.followList(handle, kind);
    list.replaceChildren(...(users.length ? users.map(userRow) : [h('li', { class: 'text-sm text-gray-500', text: 'Nobody yet.' })]));
  } catch (error) {
    list.replaceChildren(h('li', { class: 'pbx-error', text: error.message }));
  }
}

const userRow = (user) => h('li', {},
  link(`#/u/${user.handle}`, { class: 'flex items-center gap-3 p-2 rounded-xl hover:bg-white/5' },
    avatar(user, 36),
    h('div', { class: 'min-w-0 leading-tight' },
      h('div', { class: 'font-semibold text-white text-sm truncate', text: user.displayName }),
      handleText(user))));

function filmView(mediaType, tmdbId) {
  const heading = h('h1', { class: 'text-xl font-bold text-white', text: 'Posters for this film' });
  return [
    h('div', { class: 'space-y-1' }, heading, h('p', { class: 'text-sm text-gray-400', text: 'Every poster the community has shared for this title.' })),
    postGrid(async (cursor) => {
      const page = await api.filmPosts(mediaType, tmdbId, cursor);
      if (!cursor && page.posts[0]) {
        const film = page.posts[0].film;
        heading.textContent = `${film.title}${film.year ? ` (${film.year})` : ''}`;
        document.title = `${film.title} posters — PosterBoxd`;
      }
      return page;
    }, emptyState('film', 'No posters for this title yet', null, createPosterButton()))
  ];
}

function searchView(query) {
  const results = h('ul', { class: 'space-y-1' });
  const input = h('input', { type: 'search', class: 'pbx-input', placeholder: 'Search people by handle or name', value: query, 'aria-label': 'Search people' });
  let timer = null;
  const run = async () => {
    const q = input.value.trim();
    history.replaceState(null, '', `#/search${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    if (!q) { results.replaceChildren(); return; }
    try {
      const users = await api.searchUsers(q);
      results.replaceChildren(...(users.length ? users.map(userRow) : [h('li', { class: 'text-sm text-gray-500 p-2', text: 'No one found.' })]));
    } catch (error) {
      results.replaceChildren(h('li', { class: 'pbx-error', text: error.message }));
    }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 250); });
  setTimeout(() => { input.focus(); if (query) run(); });
  return h('div', { class: 'max-w-xl mx-auto w-full space-y-4' }, h('h1', { class: 'text-xl font-bold text-white', text: 'Find people' }), input, results);
}

function settingsView() {
  if (!viewer) {
    return emptyState('gear', 'Sign in to edit your profile', null,
      h('button', { type: 'button', class: 'pbx-btn pbx-btn--primary', onclick: async () => { if (await requireViewer()) route(); } }, 'Sign in'));
  }
  const field = (label, control) => h('label', { class: 'pbx-field' }, h('span', { text: label }), control);
  const displayName = h('input', { class: 'pbx-input', maxlength: 50, value: viewer.displayName });
  const bio = h('textarea', { class: 'pbx-input', rows: 3, maxlength: 280 });
  bio.value = viewer.bio || '';
  const letterboxd = h('input', { class: 'pbx-input', maxlength: 30, value: viewer.letterboxd || '', placeholder: 'username', autocapitalize: 'off' });

  const profileForm = h('form', {
    class: 'pbx-panel space-y-3',
    onsubmit: async (event) => {
      event.preventDefault();
      try {
        setViewer(await api.updateMe({ displayName: displayName.value, bio: bio.value, letterboxd: letterboxd.value }));
        toast('Profile saved');
      } catch (error) {
        toast(error.message, true);
      }
    }
  },
  h('h2', { class: 'text-sm font-bold text-white', text: 'Profile' }),
  field('Display name', displayName), field('Bio', bio), field('Letterboxd username', letterboxd),
  h('div', { class: 'flex justify-end' }, h('button', { type: 'submit', class: 'pbx-btn pbx-btn--primary' }, 'Save')));

  const deletePassword = h('input', { type: 'password', class: 'pbx-input', autocomplete: 'current-password', required: true });
  const dangerForm = h('form', {
    class: 'pbx-panel space-y-3 border-red-500/30',
    onsubmit: async (event) => {
      event.preventDefault();
      if (!confirm('Delete your account, posters, likes and comments for good?')) return;
      try {
        await api.deleteAccount(deletePassword.value);
        setViewer(null);
        toast('Account deleted');
        location.hash = '#/';
      } catch (error) {
        toast(error.message, true);
      }
    }
  },
  h('h2', { class: 'text-sm font-bold text-red-400', text: 'Delete account' }),
  h('p', { class: 'text-xs text-gray-400', text: 'Removes your profile, every poster you shared, your likes, comments and follows.' }),
  field('Confirm with your password', deletePassword),
  h('div', { class: 'flex justify-end' }, h('button', { type: 'submit', class: 'pbx-btn pbx-btn--danger' }, 'Delete my account')));

  return h('div', { class: 'max-w-xl mx-auto w-full space-y-4' },
    h('div', { class: 'flex items-center justify-between' },
      h('div', {}, h('h1', { class: 'text-xl font-bold text-white', text: 'Settings' }), h('p', { class: 'text-xs text-gray-500', text: `Signed in as @${viewer.handle} · ${viewer.email}` })),
      h('button', {
        type: 'button', class: 'pbx-btn pbx-btn--ghost',
        onclick: async () => { await api.logout(); setViewer(null); location.hash = '#/'; }
      }, 'Sign out')),
    profileForm, dangerForm);
}

// ---------------------------------------------------------------------------
// Router

async function route() {
  const token = ++renderToken;
  const [path, queryString = ''] = location.hash.replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  const query = new URLSearchParams(queryString);
  document.title = 'Community — PosterBoxd';
  document.querySelectorAll('[data-nav]').forEach((el) => el.classList.toggle('is-active', el.dataset.nav === (parts[0] || 'feed')));

  main.replaceChildren(h('div', { class: 'pbx-loading', role: 'status' }, h('span', { class: 'pbx-spinner', 'aria-hidden': 'true' }), 'Loading…'));
  let view;
  try {
    if (parts[0] === 'p' && parts[1]) view = await postView(parts[1]);
    else if (parts[0] === 'u' && parts[1]) view = await profileView(parts[1]);
    else if (parts[0] === 'film' && /^(movie|tv)$/.test(parts[1]) && /^\d+$/.test(parts[2] || '')) view = filmView(parts[1], parts[2]);
    else if (parts[0] === 'search') view = searchView(query.get('q') || '');
    else if (parts[0] === 'settings') view = settingsView();
    else if (parts[0] === 'login' || parts[0] === 'signup') {
      const user = viewer || await openAuthDialog({ mode: parts[0] });
      if (user) setViewer(user);
      location.replace(query.get('next') === 'studio' ? './' : '#/');
      return;
    } else view = feedView(parts[0] === 'following' ? 'following' : 'global');
  } catch (error) {
    view = emptyState(error.status === 404 ? 'ghost' : 'triangle-exclamation', error.status === 404 ? 'Not found' : 'Something went wrong', error.message,
      link('#/', { class: 'pbx-btn pbx-btn--ghost' }, 'Back to the feed'));
  }
  if (token !== renderToken) return;
  main.replaceChildren(...[view].flat());
  window.scrollTo(0, 0);
}

async function start() {
  if (!isSocialEnabled()) {
    main.replaceChildren(emptyState('cloud', 'Community runs on the PosterBoxd Social server',
      'This copy of PosterBoxd is served without the Cloudflare Worker in social/, so there is no feed here. See social/README.md to deploy it.',
      link('./', { class: 'pbx-btn pbx-btn--primary' }, 'Open the poster studio')));
    accountSlot.replaceChildren();
    return;
  }
  setViewer(await api.me());
  window.addEventListener('hashchange', route);
  route();
}

start();
