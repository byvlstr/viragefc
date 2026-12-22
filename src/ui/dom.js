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

export const formatNumber = (value) => value.toLocaleString('fr-FR');

let toastTimer;

/** Short message in the middle of the screen. */
export function showToast(message) {
  const toast = byId('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2600);
}
