import * as THREE from 'three';

const FONT_FAMILY = '"Saira Semi Condensed",Arial Narrow,Arial';
const font = (size, weight = 800) => `${weight} ${size}px ${FONT_FAMILY}`;
const BOARD = { width: 2048, height: 64 };
const SCREEN = { width: 1024, height: 576 };

function createCanvas({ width, height }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, context: canvas.getContext('2d') };
}

function centreText(context) {
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#fff';
}

/** Moving LED boards and giant screens: what they show is drawn on two canvases. */
export class Displays {
  stadium = null;
  score = 0;

  constructor() {
    this.boards = createCanvas(BOARD);
    this.boards.texture.wrapS = THREE.RepeatWrapping;
    this.boardMaterial = new THREE.MeshBasicMaterial({
      map: this.boards.texture,
      side: THREE.DoubleSide,
    });
    this.screen = createCanvas(SCREEN);
    this.screenMaterial = new THREE.MeshBasicMaterial({ map: this.screen.texture });
  }

  setStadium(stadium) {
    this.stadium = stadium;
    this.score = 0;
    this.drawBoards();
    this.showScore();
  }

  drawBoards() {
    const { context, texture } = this.boards;
    const { accent, accentAlt, boards } = this.stadium;
    context.fillStyle = accentAlt;
    context.fillRect(0, 0, BOARD.width, BOARD.height);
    context.fillStyle = accent;
    context.fillRect(0, 0, 683, BOARD.height);
    context.fillRect(1366, 0, 682, BOARD.height);
    context.font = font(44);
    centreText(context);
    boards.forEach((text, index) => context.fillText(text, 341 + index * 683, 34));
    texture.needsUpdate = true;
  }

  drawScreenBackground() {
    const { context } = this.screen;
    const { accent, accentAlt, screenColor } = this.stadium;
    const { width, height } = SCREEN;
    const gradient = context.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, accent);
    gradient.addColorStop(1, screenColor);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    context.fillStyle = accentAlt;
    context.fillRect(0, height - 36, width, 36);
    centreText(context);
  }

  showScore() {
    const { context, texture } = this.screen;
    this.drawScreenBackground();
    context.font = font(150);
    context.fillText(this.stadium.city.toUpperCase(), 512, 170, 900);
    context.font = font(190);
    context.fillText(String(this.score), 512, 355);
    context.font = font(44, 600);
    context.fillText(this.score > 1 ? 'buts marqués' : 'but marqué', 512, 480);
    texture.needsUpdate = true;
  }

  showMessage(message) {
    const { context, texture } = this.screen;
    this.drawScreenBackground();
    context.font = font(message.length > 8 ? 130 : 240);
    context.fillText(message, 512, 280, 960);
    texture.needsUpdate = true;
  }

  /** Scrolls the boards. */
  update(seconds) {
    const { offset } = this.boards.texture;
    offset.x = (offset.x + seconds * 0.018) % 1;
  }
}
