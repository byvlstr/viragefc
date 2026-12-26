import { STORAGE, storage } from '../app/environment.js';
import {
  closestLanguage,
  currentLanguage,
  LANGUAGES,
  onLanguageChange,
  setLanguage,
  translatePage,
} from '../texts/index.js';
import { byId, createElement, setPressed } from './dom.js';

/** Last language chosen, else the one of the device, which is kept from the first visit on. */
export function startLanguage() {
  onLanguageChange(translatePage);
  if (!storage.get(STORAGE.language)) {
    storage.set(STORAGE.language, closestLanguage(navigator.languages));
  }
  setLanguage(storage.get(STORAGE.language) ?? closestLanguage(navigator.languages));
}

/** Settings of the visitor, inside the season menu. */
export function setUpSettings() {
  const buttons = Object.entries(LANGUAGES).map(([code, texts]) => {
    const button = createElement('button', { text: texts.language.name });
    button.lang = code;
    button.onclick = () => {
      storage.set(STORAGE.language, code);
      setLanguage(code);
    };
    return button;
  });
  byId('languages').replaceChildren(...buttons);
  const showChoice = () => {
    for (const button of buttons) setPressed(button, button.lang === currentLanguage());
  };
  onLanguageChange(showChoice);
  showChoice();
}
