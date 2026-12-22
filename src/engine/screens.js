import * as THREE from 'three';

/**
 * Giant screens. `stadium.screens` lists them:
 *  - t: position around the bowl
 *  - mount: how it is held
 *      'roof'          leaning under the roof of a traced stadium (`lift`)
 *      'tier'          on top of the lower tier, in a corner
 *      'posts'         on two posts, in an open corner
 *      'hanging'       from the roof, at `corner` [x, z] or at `offset`
 *      'freestanding'  on two posts, at `position` [x, z]
 *  - height, width: for the hanging and freestanding ones
 */
export function addScreens(root, bowl, screens, materials) {
  for (const screen of screens) MOUNTS[screen.mount](root, bowl, screen, materials);
}

const MOUNTS = {
  roof: addRoofScreen,
  tier: addTierScreen,
  posts: addPostScreen,
  hanging: addHangingScreen,
  freestanding: addFreestandingScreen,
};

function createPanel(width, height, materials, frameHeight = height + 0.6) {
  const group = new THREE.Group();
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(width, height), materials.screen);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.6, frameHeight, 0.5),
    materials.blackPanel,
  );
  frame.position.z = -0.3;
  group.add(picture, frame);
  return group;
}

function addBar(group, size, position, material) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  bar.position.set(...position);
  group.add(bar);
}

/** Places a 16:9 panel facing the centre spot. */
function placeFacingPitch(root, group, x, height, z) {
  group.position.set(x, height, z);
  group.rotation.y = Math.atan2(-x, -z);
  root.add(group);
}

const ratio = (width) => width * 0.5625;

function addRoofScreen(root, { curve, tiers }, { t, lift }, materials) {
  const upper = tiers[2];
  const [x, z] = curve.pointAt(t, upper.backOffset - 6);
  const height = upper.topHeight + 1.4;
  const group = createPanel(12.5, 7.03, materials, 7.6);
  group.position.set(x, height + lift, z);
  group.lookAt(0, height - 14, 0);
  root.add(group);
}

function addTierScreen(root, { curve }, { t }, materials) {
  const width = 9.6;
  const group = createPanel(width, ratio(width), materials);
  const base = [0, -ratio(width) / 2 - 1.6, -1];
  addBar(group, [width * 0.8, 4, 1], base, materials.blackPanel);
  const [x, z] = curve.pointAt(t, 14.5);
  placeFacingPitch(root, group, x, 11.6, z);
}

function addPostScreen(root, { curve }, { t }, materials) {
  const width = 11;
  const height = 11;
  const group = createPanel(width, ratio(width), materials);
  for (const x of [-3.5, 3.5]) {
    addBar(group, [0.5, height, 0.5], [x, -height / 2, -0.6], materials.steel);
  }
  const [cornerX, cornerZ] = curve.pointAt(t, 0);
  placeFacingPitch(root, group, Math.sign(cornerX) * 62.5, height, Math.sign(cornerZ) * 46.5);
}

function addHangingScreen(root, { curve }, screen, materials) {
  const { t, corner, offset, height, width } = screen;
  const group = createPanel(width, ratio(width), materials);
  const rodLength = corner ? 9 : 4;
  const rodHeight = ratio(width) / 2 + (corner ? 4 : 1.8);
  for (const x of [-width * 0.35, width * 0.35]) {
    addBar(group, [0.25, rodLength, 0.25], [x, rodHeight, -0.4], materials.steel);
  }
  let [x, z] = curve.pointAt(t, corner ? 0 : offset);
  if (corner) [x, z] = [Math.sign(x) * corner[0], Math.sign(z) * corner[1]];
  placeFacingPitch(root, group, x, height, z);
}

function addFreestandingScreen(root, bowl, { position, height, width }, materials) {
  const group = createPanel(width, ratio(width), materials);
  for (const x of [-width * 0.36, width * 0.36]) {
    addBar(group, [0.35, height, 0.35], [x, -height / 2, -0.6], materials.steel);
  }
  placeFacingPitch(root, group, position[0], height, position[1]);
}
