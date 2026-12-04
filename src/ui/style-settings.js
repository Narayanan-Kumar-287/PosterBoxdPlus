// Shows only the editor controls that do something in the current poster style.
// Each control carries data-setting="<key>"; STYLE_SETTINGS (constants.js) lists, per style,
// the settings measured to change that style. Every tool keeps at least one control
// (text size, film grain, footer and artwork apply to all styles), so no tool is hidden.
import { state } from '../state.js';
import { styleUsesSetting } from '../constants.js';

export function syncStyleSettings(archetype = state.archetype) {
  document.querySelectorAll('[data-setting]').forEach((element) => {
    const keys = element.dataset.setting.split(/\s+/);
    element.classList.toggle('setting-off', !keys.some((key) => styleUsesSetting(archetype, key)));
  });

  // Adjust: if the selected slider was hidden, select the first one still shown.
  document.querySelectorAll('.subtabs').forEach((tabList) => {
    const active = tabList.querySelector('[data-sub-target].active');
    if (active && !active.classList.contains('setting-off')) return;
    const first = [...tabList.querySelectorAll('[data-sub-target]')].find((button) => !button.classList.contains('setting-off'));
    first?.click();
  });

}
