/** Size of the picture of the stadium on the supporter card. */
export const PHOTO_SIZE = { width: 1118, height: 600 };
const TIME = 'nuit';

/** Looks at the home stand from the other half of the pitch, closer when it is low. */
function aimCamera({ camera }, { bowl, stadium: { homeSide } }) {
  const middle = homeSide * 2 + 0.5;
  const [frontX, frontZ] = bowl.curve.pointAt(middle, 0);
  const [backX, backZ] = bowl.curve.pointAt(middle, 10);
  const length = Math.hypot(backX - frontX, backZ - frontZ);
  const at = (distance, height) => [
    frontX + ((backX - frontX) / length) * distance,
    height,
    frontZ + ((backZ - frontZ) / length) * distance,
  ];
  const seats = bowl.seats.filter((seat) => seat.side === homeSide);
  const top = seats.reduce((highest, { y }) => Math.max(highest, y), 0);
  const closeness = Math.min(1, top / 30);
  camera.position.set(...at(-50 - 24 * closeness, 9 + 8 * closeness));
  camera.lookAt(...at(10, 5 + 12 * closeness));
  camera.updateMatrixWorld();
  return 32 + 14 * closeness;
}

/** Picture of the tifo at night, for the supporter card. The view of the player does not change. */
export function takeCardPhoto(game) {
  const { viewport, world, rig, animation, timeOfDay } = game;
  const { camera } = viewport;
  const before = {
    position: camera.position.clone(),
    rotation: camera.quaternion.clone(),
    fieldOfView: viewport.fieldOfView,
    panelShift: viewport.panelShift,
    viewerSeat: animation.viewerSeat.value.clone(),
    hiddenSide: world.bannerCloths.hiddenSide,
  };
  const picture = Object.assign(document.createElement('canvas'), PHOTO_SIZE);

  game.isFilming = true;
  animation.viewerSeat.value.set(0, -99, 0);
  world.bannerCloths.hideSide(-1);
  game.showTifoRaised();
  try {
    viewport.setPanelShift(0);
    viewport.setFilmSize(PHOTO_SIZE);
    if (timeOfDay !== TIME) game.setTime(TIME);
    viewport.setFieldOfView(aimCamera(viewport, world));
    // The light effects need a second picture.
    for (let i = 0; i < 2; i++) game.drawFilmFrame(1 / 60);
    picture.getContext('2d').drawImage(viewport.canvas, 0, 0);
  } finally {
    if (timeOfDay !== TIME) game.setTime(timeOfDay);
    animation.viewerSeat.value.copy(before.viewerSeat);
    world.bannerCloths.hideSide(before.hiddenSide);
    viewport.setFilmSize(null);
    viewport.setPanelShift(before.panelShift);
    viewport.setFieldOfView(before.fieldOfView);
    camera.position.copy(before.position);
    camera.quaternion.copy(before.rotation);
    rig.orbit.enabled = rig.view === 'drone' && !rig.isFlying;
    game.isFilming = false;
  }
  return picture;
}
