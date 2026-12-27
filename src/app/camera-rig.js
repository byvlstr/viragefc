import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { prefersCalm, urlOptions } from './environment.js';

const EYE_HEIGHT = 1.75;
const SEATED_EYE_HEIGHT = 1.32;
const WALK_SPEED = 3.4;
const RUN_SPEED = 7.5;
/** Metres from the centre spot: further, the net of the goal hides the view. */
const IN_FRONT_OF_GOAL = 48;
/** Point that the drone looks at when it arrives. */
const DRONE_TARGET = new THREE.Vector3(0, 4, -8);
/** Field of view of each view, in degrees. */
const FIELD_OF_VIEW = { pitch: 62, widePitch: 74, drone: 46, seat: 60 };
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

  constructor(viewport) {
    this.viewport = viewport;
    this.camera = viewport.camera;
    this.orbit = new OrbitControls(viewport.camera, viewport.canvas);
    this.orbit.enableDamping = true;
    this.orbit.maxPolarAngle = 1.52;
    this.orbit.minDistance = 8;
    this.orbit.maxDistance = 420;
    this.orbit.enabled = false;
  }

  get isFlying() {
    return this.flight !== null;
  }

  showPitch(homeSide) {
    this.view = 'pitch';
    this.position.set(0, EYE_HEIGHT, 0);
    this.yaw = YAW_TO_SIDE[homeSide];
    this.pitch = 0.2;
    this.viewport.setFieldOfView(FIELD_OF_VIEW.pitch);
    this.flyTo(this.position, this);
  }

  /** Same, but far enough to see a whole stand: on a narrow screen, from the end of the pitch. */
  showWholeSide(side, { walkX, walkZ }) {
    this.showPitch(side);
    const { width, height } = this.viewport.size;
    const isNarrow = width < height;
    const furthest = Math.min(IN_FRONT_OF_GOAL, (side % 2 ? walkX : walkZ) * 0.9);
    const distance = furthest * (isNarrow ? 1 : 0.4);
    this.position.set(Math.sin(this.yaw) * distance, EYE_HEIGHT, Math.cos(this.yaw) * distance);
    this.pitch = isNarrow ? 0.1 : 0.16;
    if (isNarrow) this.viewport.setFieldOfView(FIELD_OF_VIEW.widePitch);
    this.flyTo(this.position, this);
  }

  showDrone(dronePosition) {
    this.view = 'drone';
    this.viewport.setFieldOfView(FIELD_OF_VIEW.drone);
    const position = new THREE.Vector3(...dronePosition);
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

  /**
   * `walk` comes from the keyboard and the joystick: { x, z, isRunning }.
   * Returns true when the visitor is moving on the pitch.
   */
  update({ seconds, now, walk, limits, isDragging }) {
    if (this.flight) this.continueFlight(seconds);
    else if (!this.hasEntered) this.circleAbovePitch(now);
    else if (this.view === 'drone') this.updateDrone();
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

  updateDrone() {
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
