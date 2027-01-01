import { t } from '../texts/index.js';
import { byId, openSheet, setUpSheet } from './dom.js';

/** Asks to confirm a report. `kind`: 'votes' or 'ranking', whose texts differ. */
export class ReportSheet {
  sheet = byId('report-sheet');

  constructor() {
    setUpSheet(this.sheet);
  }

  open(kind, onSend) {
    byId('report-title').textContent = t(`${kind}.reportTitle`);
    byId('report-reasons').textContent = t(`${kind}.reportReasons`);
    byId('report-details').textContent = t(`${kind}.reportDetails`);
    byId('send-report').onclick = () => {
      this.close();
      onSend();
    };
    openSheet(this.sheet);
  }

  close() {
    if (this.sheet.open) this.sheet.close();
  }
}
