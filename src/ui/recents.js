// Home screen: "Recents from @username", the latest entries from the user's Letterboxd profile.
// Tapping an entry builds its poster straight from the feed (rating, like, review, date).
import {
  LETTERBOXD_PROFILE_STORAGE_KEY,
  entryToReviewData,
  fetchLetterboxdRecents,
  normaliseUsername
} from '../services/letterboxd-rss.js';
import { applyLetterboxdReviewData } from '../controllers/letterboxd-import.js';
import { openLoadedPosterStudio } from './search.js';

const MAX_CARDS = 12;
const LOADER = '<span class="pb-loader" aria-hidden="true"><span></span><span></span><span></span></span>';
let entries = [];

// Home's poster field shows the diary's posters: it listens for this event (detail: the entries,
// or [] when no profile is set), and the splash waits for the first one (see main.js).
const announce = () => document.dispatchEvent(new CustomEvent('pb:recents', { detail: entries.slice() }));
let resolveFirst;
export const recentsReady = new Promise((resolve) => { resolveFirst = resolve; });
const settleFirst = () => { if (resolveFirst) { resolveFirst(entries.slice()); resolveFirst = null; } };
export const hasLetterboxdProfile = () => Boolean(readProfile());

const readProfile = () => {
  try { return normaliseUsername(localStorage.getItem(LETTERBOXD_PROFILE_STORAGE_KEY)); } catch { return ''; }
};
const saveProfile = (user) => {
  try {
    if (user) localStorage.setItem(LETTERBOXD_PROFILE_STORAGE_KEY, user);
    else localStorage.removeItem(LETTERBOXD_PROFILE_STORAGE_KEY);
  } catch { /* private mode: keep it for this visit only */ }
};

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const starString = (rating) => (rating > 0 ? '★'.repeat(Math.floor(rating)) + (rating % 1 ? '½' : '') : '');

function setStatus(html, { error = false } = {}) {
  const status = document.getElementById('recents-status');
  if (!status) return;
  status.classList.toggle('hidden', !html);
  status.classList.toggle('is-error', error);
  status.innerHTML = html || '';
}

function showConnected(user) {
  const handle = document.getElementById('recents-handle');
  if (handle) {
    handle.textContent = user ? `from @${user}` : '';
    handle.classList.toggle('hidden', !user);
  }
  document.getElementById('recents-connect-form')?.classList.toggle('hidden', Boolean(user));
  document.getElementById('recents-change-btn')?.classList.toggle('hidden', !user);
  document.getElementById('recents-refresh-btn')?.classList.toggle('hidden', !user);
  if (!user) document.getElementById('recents-strip')?.classList.add('hidden');
}

function renderCards() {
  const strip = document.getElementById('recents-strip');
  if (!strip) return;
  const shown = entries.slice(0, MAX_CARDS);
  strip.classList.toggle('hidden', shown.length === 0);
  strip.innerHTML = shown.map((entry, index) => {
    const stars = starString(entry.rating);
    const label = `${entry.title}${entry.year ? ` (${entry.year})` : ''}${stars ? `, rated ${entry.rating} ${entry.rating === 1 ? 'star' : 'stars'}` : ''}${entry.hasReview ? ', with review' : ''}`;
    return `<button type="button" class="recent-card" role="listitem" data-recent-index="${index}" aria-label="${escapeHtml(label)}">
      <span class="recent-poster">${entry.posterUrl ? `<img src="${escapeHtml(entry.posterUrl)}" alt="" loading="lazy" decoding="async" />` : '<i class="fa-solid fa-film" aria-hidden="true"></i>'}
        ${entry.hasReview ? '<span class="recent-flag" title="Has a review"><i class="fa-solid fa-align-left" aria-hidden="true"></i></span>' : ''}
      </span>
      <span class="recent-title">${escapeHtml(entry.title)}</span>
      <span class="recent-meta">${stars ? `<span class="recent-stars">${stars}</span>` : '<span class="recent-unrated">No rating</span>'}${entry.liked ? '<i class="fa-solid fa-heart recent-like" aria-hidden="true"></i>' : ''}</span>
    </button>`;
  }).join('');
}

/**
 * Loads and shows a profile's recents. A username typed into the form is only remembered
 * once its feed loads, so a typo leaves the form open with the error.
 */
async function loadRecents(user, { fromForm = false } = {}) {
  if (!fromForm) showConnected(user);
  setStatus(`${LOADER}<span>Loading @${escapeHtml(user)}’s diary…</span>`);
  try {
    entries = await fetchLetterboxdRecents(user);
    if (fromForm) {
      saveProfile(user);
      showConnected(user);
    }
    renderCards();
    setStatus(entries.length ? '' : `No diary entries on @${escapeHtml(user)} yet.`);
  } catch (error) {
    entries = [];
    renderCards();
    setStatus(escapeHtml(error.message), { error: true });
  }
  announce();
  settleFirst();
}

export function initRecents() {
  const section = document.getElementById('home-recents');
  if (!section) return;
  const form = document.getElementById('recents-connect-form');
  const input = document.getElementById('recents-username-input');

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const user = normaliseUsername(input?.value);
    if (!user) {
      setStatus('That doesn’t look like a Letterboxd username.', { error: true });
      input?.focus();
      return;
    }
    input?.blur();
    loadRecents(user, { fromForm: true });
  });

  document.getElementById('recents-change-btn')?.addEventListener('click', () => {
    const current = readProfile();
    saveProfile('');
    entries = [];
    setStatus('');
    showConnected('');
    announce();
    if (input) {
      input.value = current;
      input.focus();
      input.select();
    }
  });

  document.getElementById('recents-refresh-btn')?.addEventListener('click', () => {
    const user = readProfile();
    if (user) loadRecents(user);
  });

  document.getElementById('recents-strip')?.addEventListener('click', (event) => {
    const card = event.target.closest('[data-recent-index]');
    const entry = card && entries[Number(card.dataset.recentIndex)];
    if (!entry) return;
    openLoadedPosterStudio(() => applyLetterboxdReviewData(entryToReviewData(entry)));
  });

  // A sharp poster tapped in Home's background opens that diary entry, like a card here.
  document.addEventListener('pb:open-entry', (event) => {
    if (event.detail && !event.detail.fromTmdb) openLoadedPosterStudio(() => applyLetterboxdReviewData(entryToReviewData(event.detail)));
  });

  const user = readProfile();
  if (user) {
    loadRecents(user);
  } else {
    // Suggest the name used on earlier posters, without assuming it is the user's own profile.
    let lastUsed = '';
    try { lastUsed = normaliseUsername(localStorage.getItem('posterboxd_username')); } catch { /* ignore */ }
    if (input && lastUsed) input.value = lastUsed;
    showConnected('');
    settleFirst();
  }
}
