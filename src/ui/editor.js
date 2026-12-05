import { state } from '../state.js';
import { syncStyleSettings } from './style-settings.js';
import { ARCHETYPE_NAMES } from '../constants.js';
import { addAfterRenderListener, renderArchetypeInto } from '../rendering/canvas-renderer.js';

// iOS photo-editor style studio: the poster stays pinned on top, one tool panel
// is visible underneath, and the tool bar at the bottom switches between panels.

let activeTool = 'style';
let thumbSignature = '';
let thumbQueueToken = 0;
let thumbTimer = null;
let lastArchetype = '';

function isEditorVisible() {
  const view = document.getElementById('view-preview');
  return Boolean(view && !view.classList.contains('hidden'));
}

function setEditMode(shouldBeOn) {
  if (Boolean(state.isInteractiveEdit) !== shouldBeOn) {
    document.getElementById('toggle-edit-mode-btn')?.click();
  }
}

function updatePanelScrollCue() {
  const panels = document.querySelector('.editor-panels');
  if (!panels) return;
  const more = panels.scrollTop + panels.clientHeight < panels.scrollHeight - 4;
  panels.classList.toggle('can-scroll-down', more);
}

let lastToolBeforeMove = 'style';

export function openEditorPanel(tool = 'style') {
  const panel = document.querySelector(`[data-editor-panel="${tool}"]`);
  if (!panel) return;
  activeTool = tool;
  document.querySelectorAll('[data-editor-panel]').forEach((element) => {
    element.classList.toggle('hidden', element !== panel);
  });
  document.querySelectorAll('[data-editor-tool]').forEach((button) => {
    const active = button.dataset.editorTool === tool;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
    if (active) button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  // "Move" is a mode, not just a panel: blocks are only draggable while it is open. While it is,
  // the header's Save button reads "Done" and leaves Move (saving there would capture the guides).
  setEditMode(tool === 'move');
  if (tool !== 'move') lastToolBeforeMove = tool;
  const saveButton = document.getElementById('download-poster-btn');
  if (saveButton) {
    saveButton.textContent = tool === 'move' ? 'Done' : 'Save';
    saveButton.classList.toggle('is-done', tool === 'move');
    saveButton.setAttribute('aria-label', tool === 'move' ? 'Done moving' : 'Save poster');
  }
  if (tool === 'style') scrollActiveStyleIntoView(false);
  const panels = document.querySelector('.editor-panels');
  if (panels) panels.scrollTop = 0;
  updatePanelScrollCue();
  if (tool === 'style') sizeStyleThumbnails();
}

export function closeEditorModes() {
  setEditMode(false);
  if (activeTool === 'move') openEditorPanel(lastToolBeforeMove || 'style');
}

// In Move, the header button is "Done": it leaves Move instead of saving (capture phase, so the
// export handler never runs).
document.getElementById('download-poster-btn')?.addEventListener('click', (event) => {
  if (activeTool !== 'move') return;
  event.stopImmediatePropagation();
  event.preventDefault();
  closeEditorModes();
}, true);

function initSubTabs() {
  document.querySelectorAll('.subtabs').forEach((tabList) => {
    const panel = tabList.closest('.editor-panel');
    if (!panel) return;
    tabList.querySelectorAll('[data-sub-target]').forEach((button) => {
      button.addEventListener('click', () => {
        const target = button.dataset.subTarget;
        tabList.querySelectorAll('[data-sub-target]').forEach((other) => other.classList.toggle('active', other === button));
        panel.querySelectorAll('.subpane').forEach((pane) => pane.classList.toggle('hidden', pane.dataset.sub !== target));
        button.scrollIntoView({ block: 'nearest', inline: 'center' });
        syncRangeFills();
      });
    });
  });
}

// Paints the filled part of each slider track (CSS reads --fill).
export function syncRangeFills() {
  document.querySelectorAll('input[type="range"]').forEach((slider) => {
    const min = Number(slider.min || 0);
    const max = Number(slider.max || 100);
    const value = Number(slider.value);
    const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
    slider.style.setProperty('--fill', `${Math.max(0, Math.min(100, percent)).toFixed(1)}%`);
  });
}

function scrollActiveStyleIntoView(smooth = true) {
  const active = document.querySelector('#archetype-pill-strip .arch-select-btn.active');
  if (active && active.offsetParent) {
    active.scrollIntoView({ block: 'nearest', inline: 'center', behavior: smooth ? 'smooth' : 'auto' });
  }
}

function getThumbSignature() {
  return [
    state.title, state.year, state.aspectRatio, state.mediaType, state.review, state.rating, state.isLiked,
    state.posterImg?.src || '', state.backdropImg?.src || '', state.logoImg?.src || '', state.useLogoImage,
    (state.palette || []).join(''), state.medium, state.username
  ].join('|');
}

// Each style button shows a miniature of the real poster. They are drawn one per
// frame so a new film never blocks the UI, and only when something that changes
// every style (film, artwork, palette, ratio, review) has changed.
function refreshStyleThumbnails() {
  if (!isEditorVisible()) return;
  const signature = getThumbSignature();
  if (signature === thumbSignature) return;
  thumbSignature = signature;
  const token = ++thumbQueueToken;
  const buttons = [...document.querySelectorAll('#archetype-pill-strip .arch-select-btn')]
    .filter((button) => !button.classList.contains('hidden'));
  // Start with the selected style and its neighbours: those are on screen.
  const activeIndex = Math.max(0, buttons.findIndex((button) => button.classList.contains('active')));
  buttons.sort((a, b) => Math.abs(buttons.indexOf(a) - activeIndex) - Math.abs(buttons.indexOf(b) - activeIndex));
  const ordered = [...buttons];
  sizeStyleThumbnails();

  const step = () => {
    if (token !== thumbQueueToken || !isEditorVisible()) {
      if (token === thumbQueueToken) thumbSignature = '';
      return;
    }
    const button = ordered.shift();
    if (!button) return;
    const canvas = button.querySelector('canvas.style-thumb');
    // Draw at the thumbnail's real size on screen (it grows with the tray on phones), capped for speed.
    const cssHeight = canvas ? canvas.getBoundingClientRect().height : 0;
    const pixelHeight = Math.min(420, Math.max(176, Math.round(cssHeight * Math.min(2, window.devicePixelRatio || 1))));
    if (canvas) renderArchetypeInto(canvas, button.dataset.archetype, pixelHeight);
    setTimeout(step, 30);
  };
  step();
}

/**
 * Phones: make the style thumbnails as tall as the tray allows (it is sized for the tallest tool),
 * in the poster's own shape, so there is no empty band under them.
 */
export function sizeStyleThumbnails() {
  const strip = document.querySelector('.style-strip');
  if (!strip || window.matchMedia('(min-width: 1024px)').matches || !strip.offsetParent) return;
  const name = strip.querySelector('.style-name');
  const nameH = name ? name.getBoundingClientRect().height : 14;
  const thumbH = Math.max(56, Math.floor(strip.clientHeight - nameH - 10));
  const [rw, rh] = ({ '9:16': [9, 16], '4:5': [4, 5], '1:1': [1, 1], '2:3': [2, 3] })[state.aspectRatio] || [9, 16];
  strip.style.setProperty('--thumb-h', `${thumbH}px`);
  strip.style.setProperty('--thumb-w', `${Math.round((thumbH * rw) / rh)}px`);
}

function scheduleThumbnailRefresh() {
  clearTimeout(thumbTimer);
  thumbTimer = setTimeout(refreshStyleThumbnails, 450);
}

function initStageSwipe() {
  const stage = document.getElementById('desktop-poster-col');
  if (!stage) return;
  let start = null;
  stage.addEventListener('touchstart', (event) => {
    start = (!state.isInteractiveEdit && event.touches.length === 1)
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY, time: Date.now() }
      : null;
  }, { passive: true });
  stage.addEventListener('touchend', (event) => {
    if (!start || state.isInteractiveEdit) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const quick = Date.now() - start.time < 700;
    start = null;
    if (quick && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      document.getElementById(dx < 0 ? 'next-style-btn' : 'prev-style-btn')?.click();
    }
  }, { passive: true });
  stage.addEventListener('touchcancel', () => { start = null; }, { passive: true });
}

export function initEditor({ onBack } = {}) {
  // Style tray: fade only the ends that have more cards beyond them.
  const strip = document.querySelector('.style-strip');
  const wrap = strip?.closest('.style-strip-wrap');
  if (strip && wrap) {
    const syncEdges = () => {
      wrap.classList.toggle('at-start', strip.scrollLeft < 4);
      wrap.classList.toggle('at-end', strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 4);
    };
    strip.addEventListener('scroll', syncEdges, { passive: true });
    window.addEventListener('resize', syncEdges);
    new ResizeObserver(syncEdges).observe(strip);
    syncEdges();
  }
  document.querySelectorAll('[data-editor-tool]').forEach((button) => {
    button.addEventListener('click', () => openEditorPanel(button.dataset.editorTool));
  });
  document.getElementById('editor-back-btn')?.addEventListener('click', () => {
    closeEditorModes();
    if (typeof onBack === 'function') onBack();
  });
  initSubTabs();
  initStageSwipe();
  document.querySelector('.editor-panels')?.addEventListener('scroll', updatePanelScrollCue, { passive: true });
  window.addEventListener('resize', () => { updatePanelScrollCue(); sizeStyleThumbnails(); });

  document.addEventListener('input', (event) => {
    if (event.target instanceof HTMLInputElement && event.target.type === 'range') syncRangeFills();
  });

  addAfterRenderListener(() => {
    syncRangeFills();
    if (state.archetype !== lastArchetype) {
      lastArchetype = state.archetype;
      syncStyleSettings(state.archetype);
      scrollActiveStyleIntoView(true);
      const title = document.getElementById('editor-style-name');
      // Use the same name as the style tray, so a style has one name everywhere.
      const trayName = document.querySelector(`.arch-select-btn[data-archetype="${state.archetype}"] .style-name`)?.textContent.trim();
      if (title) title.textContent = trayName || String(ARCHETYPE_NAMES[state.archetype] || 'Poster').split('· ').pop();
    }
    scheduleThumbnailRefresh();
  });
  syncRangeFills();
}
