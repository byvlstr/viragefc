import { takeCardPhoto } from './app/card-photo.js';
import { Contest } from './app/contest.js';
import { prefersCalm, urlOptions } from './app/environment.js';
import { Game } from './app/game.js';
import { Input } from './app/input.js';
import { automaticQuality } from './app/quality-memory.js';
import { watchPicture, watchStart } from './app/recovery.js';
import { Reminders } from './app/reminders.js';
import { Supporter } from './app/supporter.js';
import { onLanguageChange, t, translatePage } from './texts/index.js';
import { setUpBackButton } from './ui/back-button.js';
import { Connection } from './ui/connection.js';
import { byId, showToast } from './ui/dom.js';
import { GameIntro } from './ui/game-intro.js';
import { InstallInvitation } from './ui/install-invitation.js';
import { LegalNotice } from './ui/legal-notice.js';
import { setUpLoadingScreen, showPictureError } from './ui/loading-screen.js';
import { RankingView } from './ui/ranking-view.js';
import { ReminderSettings } from './ui/reminder-settings.js';
import { ReportSheet } from './ui/report-sheet.js';
import { SeasonMenu } from './ui/season-menu.js';
import { SeatCard } from './ui/seat-card.js';
import { SoundMenu } from './ui/sound-menu.js';
import { setUpSettings, startLanguage } from './ui/settings.js';
import { StadiumPicker } from './ui/stadium-picker.js';
import { showSpeed } from './ui/speed-meter.js';
import { Studio } from './ui/studio.js';
import { TifoReview } from './ui/tifo-review.js';
import { TifoViewer } from './ui/tifo-viewer.js';
import { setUpToolbar } from './ui/toolbar.js';
import { Voting } from './ui/voting.js';
import { WeeklyTifo } from './ui/weekly-tifo.js';

const FONTS = ['800 40px "Saira Semi Condensed"', '600 40px "Saira Semi Condensed"'];
const MAX_FONT_WAIT = 1500;

function createGame() {
  try {
    return new Game(byId('stage'));
  } catch (error) {
    showPictureError(automaticQuality().limit ? 'refused' : 'noWebGL');
    throw error;
  }
}

function setUpInterface(game) {
  setUpLoadingScreen(game);
  setUpToolbar(game);
  const studio = new Studio(game);
  const seatCard = new SeatCard(game, studio);
  const legalNotice = new LegalNotice();
  const closeMenus = () => {
    for (const menu of [soundMenu, picker, seasonMenu]) menu.close();
  };
  const soundMenu = new SoundMenu(game, {
    onOpen: () => {
      picker.close();
      seasonMenu.close();
    },
  });
  const picker = new StadiumPicker(game, { onOpen: closeMenus });
  const seasonMenu = new SeasonMenu({
    onOpen: closeMenus,
    onCreate: () => {
      weeklyTifo.stopComposing();
      enter();
      studio.open();
    },
  });
  const supporter = new Supporter();
  const connection = new Connection(game, { seasonMenu, supporter });
  const invitation = new InstallInvitation({ connection, supporter, seasonMenu });
  const gameIntro = new GameIntro({ supporter, installation: invitation.installation });
  const contest = new Contest(supporter);
  const weeklyTifo = new WeeklyTifo(game, {
    contest,
    supporter,
    seasonMenu,
    studio,
    onCompose: () => {
      seasonMenu.close();
      enter();
    },
    onSent: () => reminderSettings.ask(),
  });
  const viewer = new TifoViewer(game, {
    enter: () => {
      weeklyTifo.stopComposing();
      studio.close();
      closeMenus();
      enter();
    },
  });
  const reminders = new Reminders({ supporter, installation: invitation.installation });
  const reminderSettings = new ReminderSettings({
    reminders,
    supporter,
    invitation,
    seasonMenu,
    viewer,
  });
  const reportSheet = new ReportSheet();
  const voting = new Voting({ contest, seasonMenu, viewer, reportSheet });
  const ranking = new RankingView({ contest, seasonMenu, viewer, reportSheet });
  const review = new TifoReview(viewer);
  game.addEventListener('goal', () => showToast(t('goal')));

  const canvas = byId('stage');
  game.input = new Input({
    canvas,
    rig: game.rig,
    brush: studio.brush,
    pointAt: (point) => game.stadiumPointAt(point),
    actions: {
      tap: (point) => {
        if (game.kickTowards(point)) seatCard.hide();
        else seatCard.showSeatAt(point);
      },
      kick: () => game.kick(),
      raise: () => studio.raise(),
      showPitch: () => game.showView('pitch'),
      showDrone: () => game.showView('drone'),
      areBlocked: () => game.isFilming || legalNotice.isOpen,
    },
  });
  canvas.addEventListener('pointerdown', closeMenus);
  addEventListener('keydown', (event) => {
    if (event.code === 'Escape') closeMenus();
  });

  const intro = byId('intro');
  intro.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('button')) closeMenus();
  });
  /** Leaves the welcome screen, once. */
  const enter = () => {
    if (intro.hidden) return;
    byId('stadium-picker').hidden = true;
    intro.hidden = true;
    document.body.classList.add('is-playing');
    game.enterPitch();
    soundMenu.startLastAmbience();
  };
  byId('enter-pitch').onclick = () => {
    enter();
    setTimeout(() => studio.raise(), prefersCalm ? 100 : 2300);
  };
  byId('toggle-studio').addEventListener('click', closeMenus);
  return {
    studio,
    picker,
    soundMenu,
    seasonMenu,
    seatCard,
    connection,
    weeklyTifo,
    invitation,
    gameIntro,
    voting,
    ranking,
    review,
    reminderSettings,
  };
}

/** The tifo texts and the screens are drawn with this font: wait for it, but not for long. */
async function loadFonts() {
  if (!document.fonts) return;
  const fonts = Promise.all(FONTS.map((font) => document.fonts.load(font))).catch(() => {});
  await Promise.race([fonts, new Promise((resolve) => setTimeout(resolve, MAX_FONT_WAIT))]);
}

async function start() {
  startLanguage();
  setUpBackButton();
  const game = createGame();
  const confirmStart = urlOptions.quality ? () => {} : watchStart(game.quality);
  watchPicture(game, () => showPictureError('stopped'));
  const ui = setUpInterface(game);
  setUpSettings();
  translatePage();
  onLanguageChange(() => game.translateScreens());
  await loadFonts();
  await game.loadStadium(game.firstStadium);
  game.startLoop();
  confirmStart();
  if (urlOptions.showsSpeed) showSpeed(game);
  ui.soundMenu.preload();
  ui.gameIntro.start();
  ui.connection.start();
  ui.invitation.start();
  ui.review.start();
  ui.reminderSettings.start();
  // For the automated tests and the browser console.
  window.virage = { game, ui, takeCardPhoto };
}

start();
