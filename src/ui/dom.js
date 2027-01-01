import { openLayer } from './back-button.js';

export const byId = (id) => document.getElementById(id);
export const all = (selector, root = document) => [...root.querySelectorAll(selector)];

export const setPressed = (button, isPressed) => button.setAttribute('aria-pressed', isPressed);
export const setExpanded = (button, isExpanded) => button.setAttribute('aria-expanded', isExpanded);

export function createElement(tag, { className, text, children = [] } = {}) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  element.append(...children);
  return element;
}

const TOAST_DURATION = 3500;
let toastTimer;

/** Short message at the bottom of the screen. */
export function showToast(message) {
  const toast = byId('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, TOAST_DURATION);
}

/** Ways to close a sheet: its buttons, a click beside it, or Escape, which closes nothing else. */
export function setUpSheet(dialog) {
  for (const button of all('[data-close-sheet]', dialog)) button.onclick = () => dialog.close();
  dialog.onclick = (event) => {
    if (event.target === dialog) dialog.close();
  };
  dialog.onkeydown = (event) => event.stopPropagation();
}

/** Opens a sheet at the bottom of the screen, that the back button also closes. */
export function openSheet(dialog) {
  dialog.showModal();
  const leave = openLayer(() => dialog.close());
  dialog.addEventListener('close', leave, { once: true });
}
