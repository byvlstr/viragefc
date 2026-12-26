import { onLanguageChange, standName, t } from '../texts/index.js';
import { byId } from './dom.js';

/** Card of the seat that was touched, with "compose here" and "sit here". */
export class SeatCard {
  card = byId('seat-card');

  constructor(game, studio) {
    this.game = game;
    this.studio = studio;
    game.addEventListener('viewchange', () => this.hide());
    game.addEventListener('loaded', () => this.hide());
    onLanguageChange(() => this.hide());
  }

  hide() {
    this.card.hidden = true;
  }

  showSeatAt(screenPoint) {
    const index = this.game.seatAt(screenPoint);
    if (index < 0) {
      this.hide();
      return;
    }
    const { bowl, stadium } = this.game.world;
    const seat = bowl.seats[index];
    byId('seat-title').textContent = blockTitle(bowl.blocks[seat.block].name);
    byId('seat-details').textContent = t('seatCard.place', {
      stand: standName(stadium.sides[seat.side]),
      row: seat.rowNumber,
      seat: seat.number,
    });
    this.card.hidden = false;
    this.studio.aimAt(`s${seat.side}`);
    byId('compose-here').onclick = () => {
      this.studio.open();
      this.hide();
    };
    byId('sit-here').onclick = () => this.game.showView('seat', index);
  }
}

/** Some blocks have a real name ("Loges"), most have a number, a few have nothing. */
function blockTitle(name) {
  if (!name) return t('seatCard.noBlock');
  return /^[A-Z][a-z]/.test(name) ? name : t('seatCard.block', { name });
}
