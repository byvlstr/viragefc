import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { prefersCalm, urlOptions } from './environment.js';

const EYE_HEIGHT = 1.75;
const SEATED_EYE_HEIGHT = 1.32;
const WALK_SPEED = 3.4;
const RUN_SPEED = 7.5;
/** Point that the drone looks at when it arrives. */
export const DRONE_TARGET = new THREE.Vector3(0, 4, -8);
/** How close the drone gets to what it zooms on, and how far it flies away, in metres. */
const DRONE_CLOSEST = 5;
const DRONE_FARTHEST = 420;
/** Share of the zoom still to do that is done in a second. */
const DRONE_ZOOM_SPEED = 12;
/** Field of view of each view, in degrees. */
const FIELD_OF_VIEW = { pitch: 62, drone: 46, seat: 60 };
/** Direction of each side seen from the centre spot. */
const YAW_TO_SIDE = [0, -Math.PI / 2, Math.PI, Math.PI / 2];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const clampPitch = (pitch) => clamp(pitch, -1.45, 1.5);
const easeInOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Yaw and pitch to look from one point at another. */
export function directionTo(from, to) {
  const x = to.x - from.x;
  const z = to.z - from.z;
  return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(to.y - from.y, Math.hypot(x, z)) };
}

/**
 * The three views: walking on the pitch, flying around like a drone, sitting in the stands.
 * Before the visitor enters, the camera slowly turns above the pitch.
 */
export class CameraRig {
  view = 'drone';
  hasEntered = false;
  isAutoRotating = false;
  /** Where the visitor stands or sits, and where they look. */
  position = new THREE.Vector3(0, EYE_HEIGHT, 0);
  yaw = 0;
  pitch = 0.12;
  yawSpeed = 0;
  pitchSpeed = 0;
  walked = 0;
  flight = null;
  /** Zoom of the drone in progress: { point, amount }, `amount` being the logarithm of a factor. */
  droneZoom = null;
  /** Where the drone sees the whole stadium. */
  droneHome = null;

  constructor(viewport) {
    this.viewport = viewport;
    this.camera = viewport.camera;
    this.orbit = new OrbitControls(viewport.camera, viewport.canvas);
    this.orbit.enableDamping = true;
    this.orbit.maxPolarAngle = 1.52;
    // The drone zooms on what is under the pointer, not on the centre spot: see `zoomDrone`.
    this.orbit.enableZoom = false;
    this.orbit.enabled = false;
  }

  get isFlying() {
    return this.flight !== null;
  }

  /** From the centre spot, towards a side. */
  showPitch(side) {
    this.view = 'pitch';
    this.position.set(0, EYE_HEIGHT, 0);
    this.yaw = YAW_TO_SIDE[side];
    this.pitch = 0.2;
    this.viewport.setFieldOfView(FIELD_OF_VIEW.pitch);
    this.flyTo(this.position, this);
  }

  showDrone(dronePosition) {
    this.view = 'drone';
    this.viewport.setFieldOfView(FIELD_OF_VIEW.drone);
    const position = new THREE.Vector3(...dronePosition);
    this.droneHome = position;
    this.flyTo(position, directionTo(position, DRONE_TARGET), {
      onArrival: () => {
        this.orbit.target.copy(DRONE_TARGET);
        this.orbit.enabled = true;
        this.orbit.update();
      },
    });
  }

  showSeat(seat) {
    this.view = 'seat';
    this.position.set(seat.x, seat.y + SEATED_EYE_HEIGHT, seat.z);
    Object.assign(this, directionTo(this.position, new THREE.Vector3(0, 0, 0)));
    this.viewport.setFieldOfView(FIELD_OF_VIEW.seat);
    this.flyTo(this.position, this);
  }

  /** Turns on the spot towards a point, by the shortest way. */
  turnTowards(point) {
    const { yaw, pitch } = directionTo(this.position, point);
    const fullTurn = Math.PI * 2;
    let turn = (yaw - this.yaw) % fullTurn;
    if (turn > Math.PI) turn -= fullTurn;
    if (turn < -Math.PI) turn += fullTurn;
    this.yaw += turn;
    this.pitch = pitch;
    this.yawSpeed = 0;
    this.pitchSpeed = 0;
    this.flyTo(this.position, this, { duration: 0.9 });
  }

  /** Angle between the view and a ground point, in radians. */
  angleTo(x, z) {
    const { camera } = this;
    const wanted = Math.atan2(-(x - camera.position.x), -(z - camera.position.z));
    const forward = camera.getWorldDirection(new THREE.Vector3());
    const angle = wanted - Math.atan2(-forward.x, -forward.z);
    return Math.abs(((angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  }

  flyTo(position, { yaw, pitch }, { duration = 2.2, onArrival } = {}) {
    const isInstant = prefersCalm || urlOptions.skipsFlights;
    this.flight = {
      fromPosition: this.camera.position.clone(),
      toPosition: position.clone(),
      fromRotation: this.camera.quaternion.clone(),
      toRotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')),
      progress: 0,
      duration: isInstant ? 0.01 : duration,
      onArrival,
    };
    this.orbit.enabled = false;
    this.droneZoom = null;
  }

  /** Turns the head after a drag of the given number of pixels. */
  drag(pixelsX, pixelsY) {
    const perPixel = ((this.camera.fov / innerHeight) * Math.PI) / 180;
    this.yawSpeed = pixelsX * perPixel * 1.05;
    this.pitchSpeed = pixelsY * perPixel * 1.05;
    this.yaw += this.yawSpeed;
    this.pitch = clampPitch(this.pitch + this.pitchSpeed);
  }

  zoom(factor) {
    this.viewport.setFieldOfView(clamp(this.viewport.fieldOfView * factor, 18, 80));
  }

  /** Brings the drone closer to a point of the stadium (factor below 1) or takes it away. */
  zoomDrone(factor, point) {
    if (this.isFlying || !this.hasEntered) return;
    const amount = (this.droneZoom?.amount ?? 0) + Math.log(factor);
    this.droneZoom = { point, amount };
  }

  continueDroneZoom(seconds) {
    const { droneZoom } = this;
    const share = prefersCalm ? 1 : Math.min(1, seconds * DRONE_ZOOM_SPEED);
    const step = droneZoom.amount * share;
    droneZoom.amount -= step;
    if (Math.abs(droneZoom.amount) < 0.002) this.droneZoom = null;
    if (step < 0) this.bringDroneCloser(Math.exp(step), droneZoom.point);
    else this.takeDroneAway(Math.exp(step), droneZoom.point);
  }

  /** The point stays at the same place in the picture while the drone moves. */
  bringDroneCloser(factor, point) {
    const { camera, orbit } = this;
    const distance = camera.position.distanceTo(point);
    if (distance <= DRONE_CLOSEST) return;
    const left = Math.max(DRONE_CLOSEST, distance * factor);
    camera.position.sub(point).setLength(left).add(point);
    // The drone then turns around what it is looking at, at the distance of the point.
    const forward = camera.getWorldDirection(new THREE.Vector3());
    orbit.target.copy(camera.position).addScaledVector(forward, left);
  }

  /** Back to the view of the whole stadium, from the side where the drone is; then further away. */
  takeDroneAway(factor, point) {
    const { camera, orbit, droneHome } = this;
    const { position } = camera;
    const reach = droneHome.distanceTo(DRONE_TARGET);
    if (position.distanceTo(DRONE_TARGET) >= reach) {
      const farther = Math.min(DRONE_FARTHEST, position.distanceTo(DRONE_TARGET) * factor);
      position.sub(DRONE_TARGET).setLength(farther).add(DRONE_TARGET);
      orbit.target.lerp(DRONE_TARGET, 1 - 1 / factor);
      return;
    }
    const home = camera.getWorldDirection(new THREE.Vector3()).setY(0);
    const width = Math.hypot(droneHome.x - DRONE_TARGET.x, droneHome.z - DRONE_TARGET.z);
    home.setLength(-width).add(DRONE_TARGET).setY(droneHome.y);
    const move = Math.max(DRONE_CLOSEST, position.distanceTo(point)) * (factor - 1);
    const share = Math.min(1, move / Math.max(0.01, position.distanceTo(home)));
    position.lerp(home, share);
    orbit.target.lerp(DRONE_TARGET, share);
  }

  /** Slides the drone so that a point follows the fingers, moved by some pixels. */
  panDrone(pixelsX, pixelsY, point) {
    if (this.isFlying) return;
    const { camera, orbit } = this;
    const distance = camera.position.distanceTo(point);
    const perPixel = (2 * distance * Math.tan((camera.fov * Math.PI) / 360)) / innerHeight;
    const move = new THREE.Vector3(-pixelsX * perPixel, pixelsY * perPixel, 0);
    move.applyQuaternion(camera.quaternion);
    camera.position.add(move);
    orbit.target.add(move);
  }

  /**
   * `walk` comes from the keyboard and the joystick: { x, z, isRunning }.
   * Returns true when the visitor is moving on the pitch.
   */
  update({ seconds, now, walk, limits, isDragging }) {
    if (this.flight) this.continueFlight(seconds);
    else if (!this.hasEntered) this.circleAbovePitch(now);
    else if (this.view === 'drone') this.updateDrone(seconds);
    else return this.updateFirstPerson({ seconds, walk, limits, isDragging });
    return false;
  }

  continueFlight(seconds) {
    const { flight, camera } = this;
    flight.progress = Math.min(1, flight.progress + seconds / flight.duration);
    const eased = easeInOut(flight.progress);
    camera.position.lerpVectors(flight.fromPosition, flight.toPosition, eased);
    camera.quaternion.slerpQuaternions(flight.fromRotation, flight.toRotation, eased);
    if (flight.progress < 1) return;
    this.flight = null;
    flight.onArrival?.();
  }

  circleAbovePitch(now) {
    const angle = prefersCalm ? 1.1 : 1.1 + now * 0.00003;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.camera.position.set(cos * 52, 21, sin * 34);
    this.camera.lookAt(-cos * 70, 13, -sin * 52);
  }

  updateDrone(seconds) {
    if (this.droneZoom) this.continueDroneZoom(seconds);
    this.orbit.autoRotate = this.isAutoRotating;
    this.orbit.autoRotateSpeed = 0.6;
    this.orbit.update();
    this.camera.position.y = Math.max(2, this.camera.position.y);
  }

  updateFirstPerson({ seconds, walk, limits, isDragging }) {
    if (!isDragging) {
      // The head keeps turning a little after a drag.
      this.yaw += this.yawSpeed;
      this.pitch = clampPitch(this.pitch + this.pitchSpeed);
      this.yawSpeed *= 0.9;
      this.pitchSpeed *= 0.9;
      if (this.isAutoRotating) this.yaw -= seconds * 0.16;
    }
    const isWalking = this.view === 'pitch' && this.updateWalk(seconds, walk, limits);
    this.camera.position.copy(this.position);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    return isWalking;
  }

  updateWalk(seconds, { x, z, isRunning }, [limitX, limitZ]) {
    const { position, yaw } = this;
    const amount = Math.hypot(x, z);
    const isWalking = amount > 0.05;
    if (isWalking) {
      const step = ((isRunning ? RUN_SPEED : WALK_SPEED) * seconds) / Math.max(1, amount);
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      position.x = clamp(position.x + (x * cos + z * sin) * step, -limitX, limitX);
      position.z = clamp(position.z + (-x * sin + z * cos) * step, -limitZ, limitZ);
      this.walked += step * 2.4;
    }
    const headBob = prefersCalm ? 0 : Math.sin(this.walked * 1.6) * 0.035;
    position.y = EYE_HEIGHT + headBob;
    return isWalking;
  }
}
