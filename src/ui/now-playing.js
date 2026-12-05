// Home › In theaters: a slow, endless reel of now-playing posters. Cards that leave on the left are
// removed and the next film is added on the right (a swipe to the right brings them back); more pages are fetched from TMDB as the reel runs
// low, and once every page is shown it starts over. Hover or press pauses it, it can be dragged, and a
// tap opens the film. With "reduce motion" it is a plain sideways-scrolling row.

const SPEED = 24;          // px per second
const MIN_QUEUE = 6;       // fetch the next page when fewer films than this are waiting
const MAX_PAGES = 5;       // 100 films is plenty for a reel; then it starts over
const POSTER = 'https://image.tmdb.org/t/p/w185';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * @param {HTMLElement} viewport  the reel's clipping box (#now-playing-reel)
 * @param {{ fetchPage: (page: number) => Promise<{results?: object[], total_pages?: number}>, onPick: (id: number) => void }} options
 */
export async function startNowPlayingReel(viewport, { fetchPage, onPick }) {
  if (!viewport) return;
  viewport.replaceChildren();
  const track = document.createElement('div');
  track.className = 'reel-track';
  track.setAttribute('role', 'list');
  viewport.appendChild(track);

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const seen = new Set();
  const shown = [];          // every film shown so far, to start over once TMDB has no more pages
  let queue = [];
  let page = 0;
  let totalPages = 1;
  let loading = null;
  let replayIndex = 0;

  const loadMore = () => {
    if (loading) return loading;
    if (page >= totalPages) return Promise.resolve();
    loading = fetchPage(page + 1).then((data) => {
      page += 1;
      totalPages = Math.min(Number(data?.total_pages) || page, MAX_PAGES);
      (data?.results || []).forEach((movie) => {
        if (movie?.poster_path && !seen.has(movie.id)) { seen.add(movie.id); queue.push(movie); }
      });
    }).catch(() => { totalPages = page; }).finally(() => { loading = null; });
    return loading;
  };

  const nextMovie = () => {
    if (queue.length < MIN_QUEUE) loadMore();
    if (queue.length) { const movie = queue.shift(); shown.push(movie); return movie; }
    if (page >= totalPages && shown.length) { replayIndex %= shown.length; return shown[replayIndex++]; }
    return null;
  };

  const makeCard = (movie) => {
    const year = (movie.release_date || '').slice(0, 4);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'reel-card';
    card.dataset.liveId = movie.id;
    card.movie = movie;
    card.setAttribute('role', 'listitem');
    card.title = `${movie.title}${year ? ` (${year})` : ''}`;
    card.innerHTML = `
      <span class="reel-poster"><img src="${POSTER}${movie.poster_path}" alt="" loading="lazy" decoding="async" draggable="false" /></span>
      <span class="reel-title">${escapeHtml(movie.title)}</span>`;
    const img = card.querySelector('img');
    img.addEventListener('load', () => card.classList.add('is-loaded'), { once: true });
    return card;
  };

  // Cards that left on the left wait in `behind` (newest last) so a swipe to the right brings them
  // back; cards pushed off the right by that wait in `ahead` and come back first going forward.
  const behind = [];
  const ahead = [];
  const appendNext = () => {
    const movie = ahead.pop() || nextMovie();
    if (!movie) return false;
    track.appendChild(makeCard(movie));
    return true;
  };

  await loadMore();
  if (!queue.length) { viewport.closest('[data-reel-section]')?.classList.add('hidden'); return; }
  viewport.closest('[data-reel-section]')?.classList.remove('hidden');

  // Fill two screens' worth so there is always something coming in from the right.
  const fill = () => {
    let guard = 0;
    while (track.scrollWidth < viewport.clientWidth * 2 + 200 && guard++ < 40) { if (!appendNext()) break; }
  };
  fill();

  let dragged = false;
  track.addEventListener('click', (event) => {
    const card = event.target.closest('.reel-card');
    if (!card) return;
    if (dragged) { event.preventDefault(); return; }
    onPick(Number(card.dataset.liveId));
  });

  if (reduceMotion) {
    viewport.classList.add('is-static');
    viewport.addEventListener('scroll', () => {
      if (viewport.scrollLeft + viewport.clientWidth > track.scrollWidth - 300) { appendNext(); appendNext(); }
    }, { passive: true });
    return;
  }

  // ---- Endless motion ----
  // The reel only runs while it is on screen. When Home is hidden (Review, Studio, History) the cards
  // measure 0px wide; running then used to delete and re-add cards every frame (thousands a second),
  // which froze the page and pulled every TMDB page. Now the loop stops and restarts when it is shown.
  let offset = 0;
  let last = 0;
  let hovering = false;
  let pressed = false;
  let onScreen = true;
  let running = false;
  const gap = () => parseFloat(getComputedStyle(track).columnGap) || 0;
  const canRun = () => onScreen && !document.hidden && viewport.isConnected && viewport.clientWidth > 0;

  const recycle = () => {
    let first = track.firstElementChild;
    while (first && first.offsetWidth > 0 && first.offsetWidth + gap() <= -offset) {
      offset += first.offsetWidth + gap();
      if (first.movie) { behind.push(first.movie); if (behind.length > 120) behind.shift(); }
      first.remove();
      first = track.firstElementChild;
    }
    // Swiped right past the first card: bring back the ones that left on the left.
    let guard = 0;
    while (offset > 0 && behind.length && guard++ < 20) {
      const card = makeCard(behind.pop());
      track.prepend(card);
      offset -= (card.offsetWidth || 102) + gap();
    }
    if (!behind.length && offset > 0) offset = 0; // the very first film: nothing before it
    // Keep the right side short: cards far off the right go back to `ahead`.
    let tail = track.lastElementChild;
    while (tail && track.children.length > 4 && track.scrollWidth + offset - tail.offsetWidth > viewport.clientWidth * 3) {
      if (tail.movie) ahead.push(tail.movie);
      tail.remove();
      tail = track.lastElementChild;
    }
    if (track.scrollWidth + offset < viewport.clientWidth * 2) fill();
  };

  const frame = (now) => {
    if (!canRun()) { running = false; last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (!hovering && !pressed) offset -= SPEED * dt;
    recycle();
    track.style.transform = `translate3d(${offset}px, 0, 0)`;
    requestAnimationFrame(frame);
  };
  const start = () => {
    if (running || !canRun()) return;
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  };
  start();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; start(); }).observe(viewport);
  }
  document.addEventListener('visibilitychange', start);

  viewport.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') hovering = true; });
  viewport.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') hovering = false; });

  // Drag sideways to look ahead or back. Moves are applied as deltas, so cards recycled mid-drag do
  // not make the reel run away (it used to jump by a card per frame while dragging).
  let startX = 0;
  let lastX = 0;
  viewport.addEventListener('pointerdown', (event) => {
    pressed = true;
    dragged = false;
    startX = event.clientX;
    lastX = event.clientX;
  });
  viewport.addEventListener('pointermove', (event) => {
    if (!pressed) return;
    if (!dragged && Math.abs(event.clientX - startX) > 6) { dragged = true; viewport.setPointerCapture?.(event.pointerId); }
    if (dragged) offset += event.clientX - lastX; // recycle() adds or removes cards at either end
    lastX = event.clientX;
  });
  const release = () => { pressed = false; setTimeout(() => { dragged = false; }, 0); };
  viewport.addEventListener('pointerup', release);
  viewport.addEventListener('pointercancel', release);
}
