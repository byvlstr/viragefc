import { DRONE_TARGET, directionTo } from '../app/camera-rig.js';
import { Film, FILM_SIZE, FRAMES_PER_SECOND } from './film.js';
import { drawLogo } from './logo.js';

/** The camera looks slightly up, towards the middle of the stands. */
const PITCH = 0.14;
/** Fields of view, in degrees. */
const FIELD_OF_VIEW = 58;
const DRONE_FIELD_OF_VIEW = 46;
/** From a seat, the camera only turns this far on each side: behind there is nothing to see. */
const SEAT_ANGLE = 0.8;
const FULL_TURN = Math.PI * 2;
/** One slow turn. */
const DURATION = 16;
/** Width of the logo and height of its centre, as shares of the picture. */
const LOGO_WIDTH = 0.6;
const LOGO_HEIGHT = 0.74;

/** On the pitch: a full turn from where the visitor stands, starting with what they look at. */
function pitchPath({ position, yaw }) {
  return (camera, progress) => {
    camera.position.copy(position);
    camera.rotation.set(PITCH, yaw - progress * FULL_TURN, 0, 'YXZ');
  };
}

/** In the stands: from the left to the right of the stadium, slower at both ends. */
function seatPath({ position }) {
  const { yaw, pitch } = directionTo(position, { x: 0, y: 0, z: 0 });
  return (camera, progress) => {
    camera.position.copy(position);
    camera.rotation.set(pitch, yaw + Math.cos(progress * Math.PI) * SEAT_ANGLE, 0, 'YXZ');
  };
}

/** With the drone: around the stadium, starting where it is, on an oval like the stands. */
function dronePath({ camera, orbit }, { curve, stadium }) {
  const [halfLength, halfWidth] = [
    Math.abs(curve.pointAt(2.5, 0)[0]),
    Math.abs(curve.pointAt(0.5, 0)[1]),
  ];
  const ratio = halfLength / halfWidth;
  // Close to a stand, the oval would go through the others: film the whole stadium instead.
  const isNearStand = Math.hypot(orbit.target.x / halfLength, orbit.target.z / halfWidth) > 0.6;
  const target = isNearStand ? DRONE_TARGET : orbit.target.clone();
  const [x, y, z] = isNearStand ? stadium.dronePosition : camera.position.toArray();
  const width = Math.max(1, Math.hypot((x - target.x) / ratio, z - target.z));
  const start = Math.atan2(z - target.z, (x - target.x) / ratio);
  return (filmCamera, progress) => {
    const angle = start + progress * FULL_TURN;
    filmCamera.position.set(
      target.x + Math.cos(angle) * width * ratio,
      y,
      target.z + Math.sin(angle) * width,
    );
    filmCamera.lookAt(target);
  };
}

const PATHS = { pitch: pitchPath, seat: seatPath, drone: dronePath };

/**
 * Films the tifo from where the visitor is, see the paths above. Returns an MP4 Blob, or null once
 * `signal` is aborted.
 */
export async function filmTour(game, { settings, signal, onProgress, duration = DURATION }) {
  const { viewport, world, rig } = game;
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
  };
  const moveCamera = PATHS[rig.view](rig, world.bowl);
  const frameCount = Math.round(duration * FRAMES_PER_SECOND);
  const film = new Film(settings);

  game.isFilming = true;
  rig.orbit.enabled = false;
  game.showTifoRaised();
  viewport.setFilmSize(FILM_SIZE);
  viewport.setFieldOfView(rig.view === 'drone' ? DRONE_FIELD_OF_VIEW : FIELD_OF_VIEW);
  try {
    for (let i = 0; i < frameCount; i++) {
      if (signal.aborted) return null;
      moveCamera(camera, i / frameCount);
      game.drawFilmFrame(1 / FRAMES_PER_SECOND);
      context.drawImage(viewport.canvas, 0, 0, width, height);
      context.drawImage(logo, ...logoPlace);
      await film.add(picture);
      onProgress((i + 1) / frameCount);
    }
    return await film.finish();
  } finally {
    film.close();
    viewport.setFilmSize(null);
    viewport.setFieldOfView(before.fieldOfView);
    camera.position.copy(before.position);
    camera.quaternion.copy(before.rotation);
    rig.orbit.enabled = rig.view === 'drone' && !rig.isFlying;
    game.isFilming = false;
  }
}
