import { state } from '../state.js';
import { getSavedHistory } from '../services/storage.js';
import { scheduleCanvasRender } from '../rendering/canvas-renderer.js';
import { showToast } from './toast.js';
import { syncDesignControlsUI } from './design-controls.js';
import { closeEditorModes, openEditorPanel } from './editor.js';

let renderHistoryList = () => {};

export function configureNavigation({ historyRenderer } = {}) {
  if (typeof historyRenderer === 'function') renderHistoryList = historyRenderer;
}

export function updateHeaderHistoryVisibility() {
  const historyButton = document.getElementById('header-history-btn');
  const countBadge = document.getElementById('header-history-count');
  if (!historyButton) return;

  const history = getSavedHistory();
  if (countBadge) countBadge.textContent = String(history.length);
  const navCount = document.getElementById('nav-history-count');
  if (navCount) {
    navCount.textContent = history.length > 99 ? '99+' : String(history.length);
    navCount.classList.toggle('hidden', history.length === 0);
    navCount.closest('button')?.setAttribute('aria-label', history.length ? `History, ${history.length} saved` : 'History');
  }
  if (history.length > 0) {
    historyButton.classList.remove('hidden');
    historyButton.classList.add('flex');
  } else {
    historyButton.classList.add('hidden');
    historyButton.classList.remove('flex');
  }
}

export function updateNavigationButtonsDisabledState() {
  const hasMedia = Boolean(state.hasSelectedMedia);

  ['breadcrumb-review-btn', 'breadcrumb-design-btn'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.disabled = !hasMedia;
      btn.classList.toggle('opacity-30', !hasMedia);
      btn.classList.toggle('cursor-not-allowed', !hasMedia);
      btn.classList.toggle('pointer-events-none', !hasMedia);
      btn.setAttribute('aria-disabled', String(!hasMedia));
    }
  });

  document.querySelectorAll('.bottom-nav-btn').forEach((btn) => {
    const target = btn.dataset.navTarget;
    if (['review', 'design', 'settings'].includes(target)) {
      btn.disabled = !hasMedia;
      btn.classList.toggle('opacity-30', !hasMedia);
      btn.classList.toggle('cursor-not-allowed', !hasMedia);
      btn.classList.toggle('pointer-events-none', !hasMedia);
      btn.setAttribute('aria-disabled', String(!hasMedia));
    }
  });
}

export function switchView(viewName, openSettingsDrawer = false) {
  if (['review', 'preview'].includes(viewName) && !state.hasSelectedMedia) {
    showToast('Please search or select a film from History first');
    return;
  }

  if (state.currentView === 'preview' && viewName !== 'preview') closeEditorModes();
  state.currentView = viewName;
  document.body.dataset.view = viewName; // Home has no top bar (styles.css)
  // The editor is a full-screen sheet: page chrome is hidden and the page cannot scroll behind it.
  document.body.classList.toggle('editor-open', viewName === 'preview');
  const homeView = document.getElementById('view-home');
  const reviewView = document.getElementById('view-review');
  const previewView = document.getElementById('view-preview');
  const historyView = document.getElementById('view-history');
  document.getElementById('view-foryou')?.classList.toggle('hidden', viewName !== 'foryou');
  const headerSearch = document.getElementById('header-search-container');
  const bottomNavigation = document.getElementById('mobile-bottom-nav');

  homeView?.classList.toggle('hidden', viewName !== 'home');
  reviewView?.classList.toggle('hidden', viewName !== 'review');
  previewView?.classList.toggle('hidden', viewName !== 'preview');
  historyView?.classList.toggle('hidden', viewName !== 'history');
  updateHeaderHistoryVisibility();
  updateNavigationButtonsDisabledState();
  syncDesignControlsUI();

  document.querySelectorAll('[data-breadcrumb-target]').forEach((button) => {
    const isActive = button.dataset.breadcrumbTarget === viewName;
    button.classList.toggle('text-white', isActive);
    button.classList.toggle('text-lbgreen', isActive);
    button.classList.toggle('font-semibold', isActive);
    button.setAttribute('aria-current', isActive ? 'page' : 'false');
  });

  headerSearch?.classList.toggle('hidden', viewName === 'home');
  bottomNavigation?.classList.remove('bottom-nav-hidden');

  const activeTab = { home: 'home', foryou: 'foryou', review: 'review', history: 'history', preview: 'design' }[viewName] || 'home';
  document.querySelectorAll('.bottom-nav-btn').forEach((button) => {
    const isActive = button.dataset.navTarget === activeTab;
    button.classList.toggle('active', isActive);
    if (isActive) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });

  if (viewName === 'history') renderHistoryList();

  if (viewName === 'preview') {
    scheduleCanvasRender();
    openEditorPanel(openSettingsDrawer ? 'adjust' : 'style');
    window.scrollTo({ top: 0 });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

export function initNavigation() {
  document.getElementById('brand-home-trigger')?.addEventListener('click', () => switchView('home'));
  document.getElementById('header-history-btn')?.addEventListener('click', () => switchView('history'));
  document.getElementById('proceed-to-preview-btn')?.addEventListener('click', () => switchView('preview', false));

  document.querySelectorAll('[data-breadcrumb-target]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = button.dataset.breadcrumbTarget;
      if (['review', 'preview'].includes(target) && !state.hasSelectedMedia) {
        showToast('Please search or select a film from History first');
        return;
      }
      switchView(target, false);
    });
  });

  document.querySelectorAll('.bottom-nav-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const target = button.dataset.navTarget;
      if (['review', 'design', 'settings'].includes(target) && !state.hasSelectedMedia) {
        showToast('Please search or select a film from History first');
        return;
      }
      if (target === 'home') switchView('home', false);
      else if (target === 'review') switchView('review', false);
      else if (target === 'design') switchView('preview', false);
      else if (target === 'settings') switchView('preview', true);
      else if (target === 'history') switchView('history', false);
      else if (target === 'foryou') switchView('foryou', false);
    });
  });

  updateNavigationButtonsDisabledState();
}
