// Home background, shown once a Letterboxd profile is set (For you › Recents): the posters from the
// user's diary float in depth over a slowly moving star field, like a camera focused on the search
// box. Far posters are small and soft, near ones large and very blurred, the middle layer is sharp.
// Each drifts slowly; the field shifts with the pointer (desktop) by depth. With no profile, Home
// stays plain black.

const COUNT_PHONE = 18;
const COUNT_WIDE = 28;

// Small seeded random, so the layout is the same on every visit (no jumping around between loads).
function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function layout(count, isWide) {
  const rand = seeded(Math.floor(Math.random() * 2 ** 31)); // a new arrangement on every visit
  const cards = [];
  let guard = 0;
  while (cards.length < count && guard++ < 600) {
    const depth = rand(); // 0 = far, 1 = near
    const x = rand() * 100;
    const y = rand() * 100;
    // Keep the band behind the logo and search clear of sharp posters, so they stay readable.
    // Only far, soft posters may sit behind the logo and search; sharp and near ones keep to the sides.
    const inBand = y > 8 && y < 78 && x > 16 && x < 84;
    if (inBand && depth > 0.3) continue;
    // The search row spans the width: nothing sharp or near crosses it.
    if (y > 36 && y < 58 && depth > 0.3) continue;
    // Near (big, very blurred) posters only at the side edges, and clear of the nav at the bottom.
    if (depth > 0.82 && ((x > 12 && x < 88) || y > 80)) continue;
    // Avoid stacking two posters of the same layer on top of each other.
    if (cards.some((c) => Math.abs(c.depth - depth) < 0.25 && Math.hypot(c.x - x, (c.y - y) * (isWide ? 0.6 : 1.4)) < 11)) continue;
    cards.push({
      x, y, depth,
      rot: (rand() - 0.5) * 34,
      tilt: (rand() - 0.5) * 40,
      drift: 9 + rand() * 9,
      delay: -rand() * 18,
      dx: (rand() - 0.5) * 22,
      dy: -8 - rand() * 18
    });
  }
  return cards.sort((a, b) => a.depth - b.depth);
}

function cardStyle(card, isWide) {
  const base = isWide ? 1.25 : 1;
  const width = Math.round((30 + card.depth * card.depth * 118) * base);
  let blur = 0;
  let opacity = 0.95;
  if (card.depth < 0.3) { blur = 2.2 - card.depth * 5; opacity = 0.45 + card.depth; }
  else if (card.depth > 0.82) { blur = 6 + (card.depth - 0.82) * 40; opacity = 0.8; }
  return { width, blur: Math.max(0, blur), opacity };
}

const STARS = '<div class="pf-stars pf-stars--far"></div><div class="pf-stars pf-stars--mid"></div><div class="pf-stars pf-stars--near"></div>';

/** Resolves once the first posters have loaded (or after `timeoutMs`), so the splash can wait for it. */
function whenImagesLoad(images, count, timeoutMs) {
  const first = images.slice(0, count);
  return Promise.race([
    Promise.all(first.map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; })))),
    new Promise((r) => setTimeout(r, timeoutMs))
  ]);
}

/**
 * Builds (or clears) the field from Letterboxd diary entries. Returns a promise that settles when
 * the visible posters have loaded, for the startup splash.
 */
export function renderPosterField(host, entries) {
  if (!host) return Promise.resolve();
  const posters = [...new Set((entries || []).map((entry) => entry.posterUrl).filter(Boolean))];
  for (let i = posters.length - 1; i > 0; i -= 1) { // and a new order of posters
    const j = Math.floor(Math.random() * (i + 1));
    [posters[i], posters[j]] = [posters[j], posters[i]];
  }
  if (posters.length < 1) {
    host.replaceChildren();
    host.classList.remove('is-on');
    document.body.classList.remove('has-poster-field');
    return Promise.resolve();
  }
  const isWide = window.matchMedia('(min-width: 768px)').matches;
  const cards = layout(isWide ? COUNT_WIDE : COUNT_PHONE, isWide);
  const layer = document.createElement('div');
  layer.className = 'pf-layer';
  const images = [];
  cards.forEach((card, index) => {
    const { width, blur, opacity } = cardStyle(card, isWide);
    const el = document.createElement('div');
    el.className = 'pf-card';
    el.style.cssText = [
      `left:${card.x.toFixed(2)}%`, `top:${card.y.toFixed(2)}%`, `width:${width}px`,
      `--rot:${card.rot.toFixed(1)}deg`, `--tilt:${card.tilt.toFixed(1)}deg`,
      `--dx:${card.dx.toFixed(1)}px`, `--dy:${card.dy.toFixed(1)}px`,
      `--depth:${card.depth.toFixed(3)}`,
      `--dur:${card.drift.toFixed(1)}s`, `--delay:${card.delay.toFixed(1)}s`,
      `--o:${opacity.toFixed(2)}`,
      blur ? `filter:blur(${blur.toFixed(1)}px)` : '',
      `z-index:${Math.round(card.depth * 100)}`
    ].filter(Boolean).join(';');
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    img.src = posters[index % posters.length];
    img.addEventListener('load', () => el.classList.add('is-in'), { once: true });
    el.appendChild(img);
    layer.appendChild(el);
    images.push(img);
  });
  host.innerHTML = STARS;
  host.appendChild(layer);
  host.classList.add('is-on');
  document.body.classList.add('has-poster-field');
  bindParallax(host, layer);
  // The sharp middle layer is what the eye sees first; wait for those (a few seconds at most).
  return whenImagesLoad(images.filter((_, i) => cards[i].depth > 0.3 && cards[i].depth < 0.82), 8, 3000);
}

// The field reacts to the pointer, a finger moving on Home, and (on Android) tilting the phone:
// near posters move more than far ones. A minute after the last input it settles back.
let parallaxBound = false;
let parallaxLayer = null;
function bindParallax(host, layer) {
  parallaxLayer = layer;
  if (parallaxBound || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  parallaxBound = true;
  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;
  let raf = 0;
  let settleTimer = 0;
  const visible = () => document.body.dataset.view === 'home' && host.classList.contains('is-on');
  const tick = () => {
    curX += (targetX - curX) * 0.07;
    curY += (targetY - curY) * 0.07;
    parallaxLayer?.style.setProperty('--px', curX.toFixed(3));
    parallaxLayer?.style.setProperty('--py', curY.toFixed(3));
    raf = (Math.abs(targetX - curX) > 0.001 || Math.abs(targetY - curY) > 0.001) ? requestAnimationFrame(tick) : 0;
  };
  const aim = (x, y) => {
    if (!visible()) return;
    targetX = Math.max(-1, Math.min(1, x));
    targetY = Math.max(-1, Math.min(1, y));
    if (!raf) raf = requestAnimationFrame(tick);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => aim(0, 0), 60000);
  };
  const fromPoint = (clientX, clientY) => aim((clientX / window.innerWidth - 0.5) * 2, (clientY / window.innerHeight - 0.5) * 2);
  window.addEventListener('pointermove', (event) => fromPoint(event.clientX, event.clientY), { passive: true });
  window.addEventListener('pointerdown', (event) => fromPoint(event.clientX, event.clientY), { passive: true });
  window.addEventListener('touchmove', (event) => {
    const touch = event.touches[0];
    if (touch) fromPoint(touch.clientX, touch.clientY);
  }, { passive: true });
  // Tilt (Android and desktop browsers fire this without asking; iOS needs a permission prompt, so
  // it relies on touch there).
  window.addEventListener('deviceorientation', (event) => {
    if (event.gamma == null || event.beta == null) return;
    aim(event.gamma / 30, (event.beta - 45) / 30);
  }, { passive: true });
}
