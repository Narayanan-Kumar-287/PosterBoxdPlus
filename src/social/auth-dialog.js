// Sign in / create account dialog, shared by the community page and the poster studio.
import { api } from './api.js';
import { h, icon } from './dom.js';

/** Opens the dialog; resolves with the signed-in user, or null if closed. */
export function openAuthDialog({ mode = 'login', reason = '' } = {}) {
  return new Promise((resolve) => {
    let current = mode;
    const error = h('p', { class: 'pbx-error hidden', role: 'alert' });
    const fields = h('div', { class: 'space-y-3' });
    const submit = h('button', { type: 'submit', class: 'pbx-btn pbx-btn--primary w-full' });
    const switcher = h('button', { type: 'button', class: 'pbx-link text-xs' });
    const title = h('h2', { class: 'text-lg font-bold text-white' });

    const input = (name, label, type = 'text', extra = {}) => h('label', { class: 'pbx-field' },
      h('span', { text: label }),
      h('input', { name, type, required: true, class: 'pbx-input', ...extra }));

    const render = () => {
      title.textContent = current === 'login' ? 'Sign in to PosterBoxd' : 'Join PosterBoxd';
      submit.textContent = current === 'login' ? 'Sign in' : 'Create account';
      switcher.textContent = current === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in';
      fields.replaceChildren(...(current === 'login'
        ? [input('login', 'Handle or email', 'text', { autocomplete: 'username', autocapitalize: 'off' }),
           input('password', 'Password', 'password', { autocomplete: 'current-password' })]
        : [input('handle', 'Handle', 'text', { autocomplete: 'username', autocapitalize: 'off', pattern: '[A-Za-z0-9_]{3,20}', title: '3–20 letters, numbers or underscores', maxlength: 20 }),
           input('displayName', 'Display name', 'text', { autocomplete: 'name', maxlength: 50, required: false }),
           input('email', 'Email', 'email', { autocomplete: 'email' }),
           input('password', 'Password (8+ characters)', 'password', { autocomplete: 'new-password', minlength: 8 })]));
      error.classList.add('hidden');
      fields.querySelector('input')?.focus();
    };

    const close = (user) => {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
      resolve(user);
    };
    const onKey = (event) => { if (event.key === 'Escape') close(null); };

    const form = h('form', {
      class: 'pbx-dialog space-y-4',
      onsubmit: async (event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        submit.disabled = true;
        try {
          const user = current === 'login' ? await api.login(data.login, data.password) : await api.signup(data);
          close(user);
        } catch (err) {
          error.textContent = err.message;
          error.classList.remove('hidden');
        } finally {
          submit.disabled = false;
        }
      }
    },
    h('div', { class: 'flex items-start justify-between gap-3' },
      h('div', {}, title, reason ? h('p', { class: 'text-xs text-gray-400 mt-1', text: reason }) : null),
      h('button', { type: 'button', class: 'pbx-iconbtn', 'aria-label': 'Close', onclick: () => close(null) }, icon('xmark'))),
    fields, error, submit,
    h('div', { class: 'text-center' }, switcher));

    switcher.addEventListener('click', () => { current = current === 'login' ? 'signup' : 'login'; render(); });
    const overlay = h('div', { class: 'pbx-overlay', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === overlay) close(null); } }, form);
    document.body.append(overlay);
    document.addEventListener('keydown', onKey);
    render();
  });
}
