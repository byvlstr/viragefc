import * as THREE from 'three';
import { directionTo } from '../app/camera-rig.js';
import { Film, FILM_SIZE, FRAMES_PER_SECOND } from './film.js';
import { drawLogo } from './logo.js';

const EYE_HEIGHT = 1.75;
/** The camera looks slightly up, towards the middle of the stands. */
const PITCH = 0.14;
const FIELD_OF_VIEW = 58;
/** One slow turn. */
const DURATION = 16;
/** Width of the logo and height of its centre, as shares of the picture. */
const LOGO_WIDTH = 0.6;
const LOGO_HEIGHT = 0.74;

/**
 * Films a full turn from the centre spot, starting with the home end. Returns an MP4 Blob, or null
 * once `signal` is aborted.
 */
export async function filmTour(game, { settings, signal, onProgress, duration = DURATION }) {
  const { viewport, world, rig, animation } = game;
  const { camera } = viewport;
  const { width, height } = FILM_SIZE;
  const picture = document.createElement('canvas');
  Object.assign(picture, { width, height });
  const context = picture.getContext('2d', { alpha: false });
  const logo = await drawLogo(Math.round(width * LOGO_WIDTH));
  const logoPlace = [(width - logo.width) / 2, height * LOGO_HEIGHT - logo.height / 2];

  const before = {
    position: camera.position.clone(),
    rotation: camera.quaternion.clone(),
    fieldOfView: viewport.fieldOfView,
    viewerSeat: animation.viewerSeat.value.clone(),
    hiddenSide: world.bannerCloths.hiddenSide,
  };
  const position = new THREE.Vector3(0, EYE_HEIGHT, 0);
  const [homeX, homeY, homeZ] = world.middleOfSide(world.stadium.homeSide);
  const { yaw } = directionTo(position, { x: homeX, y: homeY, z: homeZ });
  const frameCount = Math.round(duration * FRAMES_PER_SECOND);
  const film = new Film(settings);

  game.isFilming = true;
  rig.orbit.enabled = false;
  animation.viewerSeat.value.set(0, -99, 0);
  world.bannerCloths.hideSide(-1);
  game.showTifoRaised();
  viewport.setFilmSize(FILM_SIZE);
  viewport.setFieldOfView(FIELD_OF_VIEW);
  try {
    for (let i = 0; i < frameCount; i++) {
      if (signal.aborted) return null;
      camera.position.copy(position);
      camera.rotation.set(PITCH, yaw - (i / frameCount) * Math.PI * 2, 0, 'YXZ');
      game.drawFilmFrame(1 / FRAMES_PER_SECOND);
      context.drawImage(viewport.canvas, 0, 0, width, height);
      context.drawImage(logo, ...logoPlace);
      await film.add(picture);
      onProgress((i + 1) / frameCount);
    }
    return await film.finish();
  } finally {
    film.close();
    animation.viewerSeat.value.copy(before.viewerSeat);
    world.bannerCloths.hideSide(before.hiddenSide);
    viewport.setFilmSize(null);
    viewport.setFieldOfView(before.fieldOfView);
    camera.position.copy(before.position);
    camera.quaternion.copy(before.rotation);
    rig.orbit.enabled = rig.view === 'drone' && !rig.isFlying;
    game.isFilming = false;
  }
}
