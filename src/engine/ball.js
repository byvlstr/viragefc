import * as THREE from 'three';
import { GOAL_HALF_WIDTH, PITCH_HALF_LENGTH } from './pitch.js';
import { ballTexture } from './textures.js';

const RADIUS = 0.11;
const GRAVITY = 9.81;
const DRAG = 0.0075;
const KICK_SPEED = 27;
/** Clear opening of the goal: half width and height. */
const OPENING_HALF_WIDTH = 3.66;
const OPENING_HEIGHT = 2.44;
const MAX_STEP = 0.008;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * The football and its physics. `onGoal`, `onPost` and `onNearMiss` are called when they happen.
 */
export class Ball {
  position = new THREE.Vector3(3, RADIUS, 0);
  velocity = new THREE.Vector3();
  spin = 0;
  isInGoal = false;

  constructor({ root, limits, startSide, onGoal, onPost, onNearMiss }) {
    this.limits = limits;
    this.startSide = startSide;
    this.events = { onGoal, onPost, onNearMiss };
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS, 28, 18),
      new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.4 }),
    );
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    );
    root.add(this.mesh, this.shadow);
    this.reset();
  }

  reset() {
    this.position.set(2.2 * this.startSide, RADIUS, 0.35);
    this.stop();
  }

  stop() {
    this.velocity.set(0, 0, 0);
    this.isInGoal = false;
  }

  horizontalDistanceTo(point) {
    return Math.hypot(this.position.x - point.x, this.position.z - point.z);
  }

  /**
   * Shoots where the player looks. When the ball is too far it is first brought to the player's
   * feet: returns false in that case.
   */
  kick(player, yaw, pitch) {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    if (this.horizontalDistanceTo(player) > 2.6) {
      this.position.copy(player).addScaledVector(forward, 1.3);
      this.position.y = RADIUS;
      this.stop();
      return false;
    }
    this.isInGoal = false;
    this.velocity.copy(forward).multiplyScalar(KICK_SPEED * Math.cos(clamp(pitch, 0, 0.9)));
    this.velocity.y = Math.max(1.5, KICK_SPEED * Math.sin(clamp(pitch, -0.02, 0.9)) * 0.75 + 2);
    this.spin = (Math.random() - 0.5) * 5;
    return true;
  }

  /** Pushes the ball when a moving player runs into it. */
  dribble(player) {
    const distance = this.horizontalDistanceTo(player);
    if (distance >= 0.55 || this.position.y >= 0.5) return;
    const push = 5.5 / Math.max(0.05, distance);
    this.velocity.x = (this.position.x - player.x) * push;
    this.velocity.z = (this.position.z - player.z) * push;
  }

  update(seconds) {
    for (let left = seconds; left > 0; left -= MAX_STEP) this.step(Math.min(left, MAX_STEP));
  }

  step(seconds) {
    const { position, velocity } = this;
    if (velocity.lengthSq() > 1e-4 || position.y > 0.12) {
      const previousX = position.x;
      this.fly(seconds);
      this.bounceOnGround(seconds);
      if (!this.isInGoal) this.checkGoalLine(previousX);
      if (this.isInGoal) this.stayInNet(seconds);
      else this.bounceOnLimits();
      const axis = new THREE.Vector3(velocity.z, 0, -velocity.x).normalize();
      const travelled = Math.hypot(velocity.x, velocity.z) * seconds;
      this.mesh.rotateOnWorldAxis(axis, travelled / RADIUS);
    }
    this.mesh.position.copy(position);
    this.shadow.position.set(position.x, 0.035, position.z);
    this.shadow.material.opacity = 0.42 * Math.exp(-position.y * 0.5);
  }

  fly(seconds) {
    const { position, velocity } = this;
    velocity.y -= GRAVITY * seconds;
    const speed = velocity.length();
    velocity.addScaledVector(velocity, -DRAG * speed * seconds);
    if (speed > 12) velocity.z += this.spin * seconds * Math.sign(velocity.x || 1) * 0.4;
    position.addScaledVector(velocity, seconds);
  }

  bounceOnGround(seconds) {
    const { position, velocity } = this;
    if (position.y >= RADIUS) return;
    position.y = RADIUS;
    velocity.y = Math.abs(velocity.y) < 0.7 ? 0 : -velocity.y * 0.58;
    velocity.x *= 1 - 0.9 * seconds;
    velocity.z *= 1 - 0.9 * seconds;
    if (velocity.y) return;
    const friction = Math.exp(-0.75 * seconds);
    velocity.x *= friction;
    velocity.z *= friction;
    if (Math.hypot(velocity.x, velocity.z) < 0.12) velocity.set(0, 0, 0);
  }

  checkGoalLine(previousX) {
    const { position, velocity } = this;
    const hasCrossed =
      Math.abs(previousX) < PITCH_HALF_LENGTH && Math.abs(position.x) >= PITCH_HALF_LENGTH;
    if (!hasCrossed) return;
    const { y } = position;
    const z = Math.abs(position.z);
    const isBetweenPosts = z < OPENING_HALF_WIDTH;
    const hitsPost = Math.abs(z - GOAL_HALF_WIDTH) < 0.17 && y < 2.55;
    const hitsBar = Math.abs(y - 2.5) < 0.17 && isBetweenPosts;
    const speed = Math.hypot(velocity.x, velocity.z);
    if (y < OPENING_HEIGHT && isBetweenPosts) {
      this.isInGoal = true;
      this.events.onGoal();
    } else if (hitsPost || hitsBar) {
      velocity.x *= -0.6;
      position.x = Math.sign(position.x) * 52.35;
      this.events.onPost();
    } else if (z < 7.5 && y < 5.5 && speed > 8) {
      this.events.onNearMiss();
    }
  }

  stayInNet(seconds) {
    const { position, velocity } = this;
    const end = Math.sign(position.x);
    const depth = Math.abs(position.x);
    if (depth > 54.3) {
      position.x = end * 54.3;
      velocity.x *= -0.1;
      velocity.z *= 0.3;
    }
    if (Math.abs(position.z) > 3.6) {
      position.z = Math.sign(position.z) * 3.6;
      velocity.z *= -0.1;
    }
    if (position.y > 2.3) {
      position.y = 2.3;
      velocity.y *= -0.1;
    }
    if (depth < 52.8) velocity.x += end * 4 * seconds;
  }

  bounceOnLimits() {
    const { position, velocity } = this;
    const [limitX, limitZ] = this.limits;
    if (Math.abs(position.x) > limitX) {
      position.x = Math.sign(position.x) * limitX;
      velocity.x *= -0.45;
    }
    if (Math.abs(position.z) > limitZ) {
      position.z = Math.sign(position.z) * limitZ;
      velocity.z *= -0.45;
    }
  }
}
