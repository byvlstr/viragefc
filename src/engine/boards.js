import * as THREE from 'three';
import { evenPositions, scaleU, sweepAlongCurve } from './geometry.js';
import { PITCH_HALF_LENGTH, PITCH_HALF_WIDTH } from './pitch.js';

const BOARD_HEIGHT = 1.2;
const BOARD_CENTRE = BOARD_HEIGHT / 2 + 0.02;
/** Length covered by one pass of the texture: three sponsors. */
const PASS_LENGTH = 29;
/** Same on the edge of a tier, where the boards are lower: the text keeps its proportions. */
export const TIER_PASS_LENGTH = 20;

/** LED boards around the pitch, with a gap in front of the dugouts. */
export function addPitchBoards(root, { benchSide }, materials) {
  const x = PITCH_HALF_LENGTH + 4.2;
  const z = PITCH_HALF_WIDTH + 2.9;
  const addPanel = (width, repeat, position, heading) => {
    const geometry = scaleU(new THREE.PlaneGeometry(width, BOARD_HEIGHT), repeat);
    const panel = new THREE.Mesh(geometry, materials.led);
    panel.position.set(...position);
    panel.rotation.y = heading;
    root.add(panel);
  };
  const addBoard = (width, boardX, boardZ, heading) => {
    addPanel(width, width / PASS_LENGTH, [boardX, BOARD_CENTRE, boardZ], heading);
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(width, BOARD_HEIGHT, 0.12),
      materials.blackPanel,
    );
    back.position.set(boardX * 1.0025, BOARD_CENTRE - 0.01, boardZ + Math.sign(boardZ) * 0.08);
    back.rotation.y = heading;
    root.add(back);
  };

  for (const side of [-1, 1]) {
    const heading = side < 0 ? 0 : Math.PI;
    if (side === benchSide) {
      for (const half of [-1, 1]) {
        addPanel(PASS_LENGTH, 1, [half * 32, BOARD_CENTRE, side * z], heading);
      }
    } else {
      addBoard(96, 0, side * z, heading);
    }
  }
  addBoard(58, -x, 0, Math.PI / 2);
  addBoard(58, x, 0, -Math.PI / 2);
}

/** LED ring under the upper tier of the traced stadiums. */
export function addTierBoards(root, { curve, tiers }, materials) {
  const { offset, baseHeight } = tiers[2];
  const profile = [
    [offset - 0.32, baseHeight - 0.95],
    [offset - 0.32, baseHeight - 0.15],
  ];
  const geometry = sweepAlongCurve(curve, evenPositions(curve, offset, 260), () => profile);
  scaleU(geometry, Math.round(curve.perimeter(offset) / TIER_PASS_LENGTH));
  root.add(new THREE.Mesh(geometry, materials.led));
}
