// "Post" in the poster editor: shares the current poster to PosterBoxd Community.
// Only shown when the page is served by the social Worker (social/), which sets __POSTERBOXD_SOCIAL__.
import { state } from '../state.js';
import { canvasToCleanBlob } from './export-controls.js';
import { showToast } from './toast.js';
import { api, isSocialEnabled } from '../social/api.js';
import { h, icon, avatar } from '../social/dom.js';
import { openAuthDialog } from '../social/auth-dialog.js';

// The social Worker stores posters in D1 and accepts up to 1.9 MB: step the JPEG quality
// down until the poster fits (film grain can make a 9:16 poster large at 0.9).
const MAX_POST_BYTES = 1900 * 1000;
const JPEG_QUALITIES = [0.9, 0.82, 0.74, 0.65, 0.55];
const toJpeg = (canvas, quality) => new Promise((resolve) => canvasToCleanBlob(canvas, resolve, 'image/jpeg', quality));

async function renderJpeg(canvas) {
  let blob = null;
  for (const quality of JPEG_QUALITIES) {
    blob = await toJpeg(canvas, quality);
    if (!blob || blob.size <= MAX_POST_BYTES) return blob;
  }
  return null;
}

export function initShareToCommunity() {
  if (!isSocialEnabled()) return;
  const canvas = document.getElementById('poster-canvas');
  const button = document.getElementById('post-poster-btn');
  const communityLink = document.getElementById('header-community-link');
  communityLink?.classList.remove('hidden');
  communityLink?.classList.add('flex');
  if (!canvas || !button) return;
  button.classList.remove('hidden');

  button.addEventListener('click', async () => {
    let user = await api.me();
    if (!user) {
      user = await openAuthDialog({ reason: 'Sign in or create an account to share this poster with the community.' });
      if (!user) return;
    }
    const blob = await renderJpeg(canvas);
    if (!blob) {
      showToast('Could not render the poster — try a different artwork', true);
      return;
    }
    openPostDialog(user, blob, canvas);
  });
}

function openPostDialog(user, blob, canvas) {
  const previewUrl = URL.createObjectURL(blob);
  const caption = h('textarea', { class: 'pbx-input', rows: 3, maxlength: 500, placeholder: 'Say something about it (optional)', 'aria-label': 'Caption' });
  const error = h('p', { class: 'pbx-error hidden', role: 'alert' });
  const submit = h('button', { type: 'submit', class: 'pbx-btn pbx-btn--primary' }, icon('paper-plane'), ' Post');

  const close = () => {
    overlay.remove();
    URL.revokeObjectURL(previewUrl);
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (event) => { if (event.key === 'Escape') close(); };

  const form = h('form', {
    class: 'pbx-dialog space-y-4',
    onsubmit: async (event) => {
      event.preventDefault();
      submit.disabled = true;
      error.classList.add('hidden');
      try {
        const post = await api.createPost(blob, {
          title: state.title,
          year: state.year,
          mediaType: state.mediaType,
          tmdbId: state.tmdbId,
          rating: state.rating || null,
          likedFilm: Boolean(state.isLiked),
          review: state.review || '',
          caption: caption.value,
          archetype: state.archetype,
          width: canvas.width,
          height: canvas.height
        });
        close();
        showPostedToast(post.id);
      } catch (err) {
        error.textContent = err.status === 401 ? 'Your session ended — sign in again.' : err.message;
        error.classList.remove('hidden');
      } finally {
        submit.disabled = false;
      }
    }
  },
  h('div', { class: 'flex items-center justify-between' },
    h('h2', { class: 'text-lg font-bold', text: 'Post to Community' }),
    h('button', { type: 'button', class: 'pbx-iconbtn', 'aria-label': 'Close', onclick: close }, icon('xmark'))),
  h('div', { class: 'flex gap-3 items-start' },
    h('img', { src: previewUrl, alt: 'Poster preview', class: 'pbx-share-preview' }),
    h('div', { class: 'min-w-0 space-y-1.5' },
      h('div', { class: 'font-semibold text-white truncate', text: `${state.title || 'Untitled'}${state.year ? ` (${state.year})` : ''}` }),
      h('div', { class: 'flex items-center gap-2 text-xs text-gray-400' }, avatar(user, 20), `Posting as @${user.handle}`),
      h('p', { class: 'text-[11px] text-gray-500', text: 'Anyone can see posts on PosterBoxd Community.' }))),
  caption, error,
  h('div', { class: 'flex justify-end gap-2' },
    h('button', { type: 'button', class: 'pbx-btn pbx-btn--ghost', onclick: close }, 'Cancel'),
    submit));

  const overlay = h('div', { class: 'pbx-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Post to Community', onclick: (e) => { if (e.target === overlay) close(); } }, form);
  document.body.append(overlay);
  document.addEventListener('keydown', onKey);
  caption.focus();
}

function showPostedToast(postId) {
  const toast = h('div', { class: 'pbx-toast flex items-center gap-3', role: 'status' },
    h('span', {}, icon('circle-check', 'text-lbgreen'), ' Posted to Community'),
    h('a', { href: `./community.html#/p/${postId}`, class: 'pbx-link' }, 'View'));
  document.body.append(toast);
  setTimeout(() => toast.remove(), 5000);
}
