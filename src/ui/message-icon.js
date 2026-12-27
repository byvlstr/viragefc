import { byId } from './dom.js';

/** Shows one of the symbols of the page, `icon-…`, or nothing. The styles give it its movement. */
export function setMessageIcon(id, name) {
  const icon = byId(id);
  icon.toggleAttribute('hidden', !name);
  icon.dataset.icon = name ?? '';
  icon.firstElementChild.setAttribute('href', name ? `#icon-${name}` : '');
}
