import { t } from '../texts/index.js';
import { showToast } from './dom.js';

/** Gives a file to the visitor, through claude.ai when the game is published there. */
export async function saveFile(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  if (window.claude?.use) {
    try {
      const downloads = await window.claude.use('downloads');
      if (downloads) await downloads.save({ filename: name, data: blob });
      else showToast(t('common.cannotSave'));
    } catch {
      // The visitor declined.
    }
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}
