import { state } from '../state.js';
import { loadCorsImage, extractDominantPalette } from '../services/media-assets.js';
import { recordCurrentFetchToHistory } from '../services/storage.js';
import { scheduleCanvasRender } from '../rendering/canvas-renderer.js';
import { showToast } from './toast.js';
import { renderAccentPicker } from './poster-elements.js';
import { getFilmStillUrls } from '../rendering/posters/studio-shared.js';
import { styleUsesSetting } from '../constants.js';

// Contact Sheet: which frame the backdrop strip is choosing for (0 = the main backdrop).
let editingFrame = 0;
const choosingFrame = () => (styleUsesSetting(state.archetype, 'frames') ? editingFrame : 0);

/** Colour panel: the accent picker (Auto + colours sampled from the artwork + custom). */
export function renderPaletteSwatchesUI() {
  renderAccentPicker();
}

async function selectAndLoadAsset(type, index) {
  if (type === 'poster') {
    state.selectedPosterIndex = index;
    const image = await loadCorsImage(state.posters[index]);
    if (image) {
      state.posterImg = image;
      state.palette = extractDominantPalette(image, state.palette);
      renderPaletteSwatchesUI();
    }
  } else if (type === 'backdrop' && choosingFrame() > 0) {
    const frames = [...(state.frameStills || [])];
    frames[choosingFrame()] = state.backdrops[index];
    state.frameStills = frames;
  } else if (type === 'backdrop') {
    state.selectedBackdropIndex = index;
    const image = await loadCorsImage(state.backdrops[index]);
    if (image) state.backdropImg = image;
  } else if (type === 'logo') {
    state.selectedLogoIndex = index;
    state.logoImg = await loadCorsImage(state.logos[index]);
  }
  renderAssetPickerStrips();
  recordCurrentFetchToHistory();
  scheduleCanvasRender();
}

export function renderAssetPickerStrips() {
  const posterStrip = document.getElementById('poster-picker-strip');
  const backdropStrip = document.getElementById('backdrop-picker-strip');
  const logoStrip = document.getElementById('logo-picker-strip');
  const posterCountBadge = document.getElementById('poster-count-badge');
  const backdropCountBadge = document.getElementById('backdrop-count-badge');

  if (posterCountBadge) posterCountBadge.textContent = `${state.posters.length} images`;
  if (backdropCountBadge) backdropCountBadge.textContent = `${state.backdrops.length} images`;

  if (posterStrip) {
    posterStrip.innerHTML = state.posters.map((url, index) => `
      <button type="button" data-asset-type="poster" data-idx="${index}"
        class="w-16 h-22 rounded-lg overflow-hidden shrink-0 border-2 transition ${index === state.selectedPosterIndex ? 'border-lbgreen ring-2 ring-lbgreen/30 scale-105' : 'border-white/10 opacity-75 hover:opacity-100'}">
        <img src="${url}" alt="Foreground Option ${index + 1}" class="w-full h-full object-cover" />
      </button>
    `).join('');
  }

  if (backdropStrip) {
    // With a Contact Sheet frame chosen, the strip marks that frame's image instead of the main one.
    const frame = choosingFrame();
    const frameUrl = frame > 0 ? getFilmStillUrls(3)[frame] : null;
    const isSelected = (url, index) => (frame > 0 ? url === frameUrl : index === state.selectedBackdropIndex);
    document.querySelectorAll('[data-frame]').forEach((button) => {
      const on = Number(button.dataset.frame) === frame;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', String(on));
    });
    backdropStrip.innerHTML = state.backdrops.map((url, index) => `
      <button type="button" data-asset-type="backdrop" data-idx="${index}"
        class="w-24 h-16 rounded-lg overflow-hidden shrink-0 border-2 transition ${isSelected(url, index) ? 'border-lbblue ring-2 ring-lbblue/30 scale-105' : 'border-white/10 opacity-75 hover:opacity-100'}">
        <img src="${url}" alt="Background Option ${index + 1}" class="w-full h-full object-cover" />
      </button>
    `).join('');
  }

  if (logoStrip) {
    if (state.logos.length > 0) {
      logoStrip.innerHTML = state.logos.map((url, index) => `
        <button type="button" data-asset-type="logo" data-idx="${index}"
          class="w-28 h-12 p-1.5 rounded-lg bg-obsidian flex items-center justify-center shrink-0 border-2 transition ${index === state.selectedLogoIndex ? 'border-lbgreen' : 'border-white/10 opacity-75 hover:opacity-100'}">
          <img src="${url}" alt="Logo ${index + 1}" class="max-w-full max-h-full object-contain" />
        </button>
      `).join('');
    } else {
      logoStrip.innerHTML = '<div class="text-xs text-gray-500 font-mono py-1">Using vector display typography.</div>';
    }
  }

  document.querySelectorAll('[data-asset-type]').forEach((button) => {
    button.addEventListener('click', () => selectAndLoadAsset(button.dataset.assetType, parseInt(button.dataset.idx, 10)));
  });
}

export function initAssetControls() {
  document.getElementById('reextract-palette-btn')?.addEventListener('click', () => {
    if (state.posterImg) {
      state.palette = extractDominantPalette(state.posterImg, state.palette);
      renderPaletteSwatchesUI();
      scheduleCanvasRender();
      showToast('Re-sampled 5 colors from artwork');
    }
  });

  renderAssetPickerStrips();
}

/** Contact Sheet frame picker (Artwork › Backdrop): choose a frame, then tap an image for it. */
export function initFramePicker() {
  document.querySelectorAll('[data-frame]').forEach((button) => {
    button.addEventListener('click', () => {
      editingFrame = Number(button.dataset.frame);
      renderAssetPickerStrips();
    });
  });
  document.getElementById('frames-auto-btn')?.addEventListener('click', () => {
    state.frameStills = [];
    renderAssetPickerStrips();
    recordCurrentFetchToHistory();
    scheduleCanvasRender();
    showToast('Frames 2 and 3 picked automatically again');
  });
}
