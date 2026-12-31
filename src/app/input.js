import { byId } from '../ui/dom.js';

/** A press that moves less than this is a tap, in pixels. */
const TAP_TOLERANCE = 8;
/** Spacing of the brush strokes along a drag, in pixels. */
const STROKE_SPACING = 7;
/** Zoom of the drone for one pixel of the wheel, and height of a line for the mice that count them. */
const WHEEL_ZOOM = 0.0015;
const LINE_HEIGHT = 33;
/** The wheel keeps zooming on the same point until it rests this long, in milliseconds. */
const WHEEL_REST = 250;

const isTyping = (event) => /INPUT|TEXTAREA|SELECT/.test(event.target.tagName);

/** Mouse, touch, keyboard and on-screen joystick. */
export class Input {
  pointers = new Map();
  keys = new Set();
  joystick = { x: 0, y: 0 };
  dragged = 0;
  /** Two fingers on the picture: { distance, x, y, point }, `point` being what the drone zooms on. */
  pinch = null;
  isPainting = false;
  /** After a pinch, the last finger does not paint. */
  hasPinched = false;
  wheel = { point: null, time: 0 };

  /**
   * `brush`: { isActive, begin(), paint(point), end(), cancel() }
   * `pointAt(point)`: place of the stadium under a point of the screen
   * `actions`: { tap(point), kick(), raise(), showPitch(), showDrone(), areBlocked() }
   */
  constructor({ canvas, rig, brush, pointAt, actions }) {
    Object.assign(this, { canvas, rig, brush, pointAt, actions });
    this.listenToPointers();
    this.listenToKeyboard();
    this.listenToJoystick();
  }

  get isDragging() {
    return this.pointers.size > 0;
  }

  /** Walking direction: x to the right, z backwards. */
  get walk() {
    const { keys, joystick } = this;
    const isDown = (...codes) => (codes.some((code) => keys.has(code)) ? 1 : 0);
    const isRunning =
      isDown('ShiftLeft', 'ShiftRight') === 1 || Math.hypot(joystick.x, joystick.y) > 0.95;
    return {
      x: isDown('KeyD', 'ArrowRight') - isDown('KeyA', 'KeyQ', 'ArrowLeft') + joystick.x,
      z: isDown('KeyS', 'ArrowDown') - isDown('KeyW', 'KeyZ', 'ArrowUp') + joystick.y,
      isRunning,
    };
  }

  listenToPointers() {
    const { canvas, rig, brush } = this;
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointerdown', (event) => {
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.pointers.size === 2) {
        // The first finger was the beginning of a pinch, not a brush stroke.
        if (this.isPainting && this.dragged < TAP_TOLERANCE) {
          brush.cancel();
          this.isPainting = false;
        }
        this.hasPinched = true;
      }
      if (this.pointers.size === 1) this.hasPinched = false;
      this.dragged = 0;
      if (brush.isActive && event.button === 0 && this.pointers.size === 1) {
        rig.orbit.enabled = false;
        brush.begin();
        this.isPainting = true;
        brush.paint({ x: event.clientX, y: event.clientY });
      }
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => this.movePointer(event));
    canvas.addEventListener('pointerup', (event) => this.releasePointer(event));
    canvas.addEventListener('pointercancel', (event) => this.releasePointer(event));
    const onWheel = (event) => {
      event.preventDefault();
      if (rig.view === 'drone') return this.zoomDroneWithWheel(event);
      rig.zoom(event.deltaY > 0 ? 1.07 : 0.935);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
  }

  zoomDroneWithWheel(event) {
    const { wheel, rig } = this;
    if (event.timeStamp - wheel.time > WHEEL_REST) {
      wheel.point = this.pointAt({ x: event.clientX, y: event.clientY });
    }
    wheel.time = event.timeStamp;
    const pixels = event.deltaY * (event.deltaMode ? LINE_HEIGHT : 1);
    const amount = Math.max(-120, Math.min(120, pixels)) * WHEEL_ZOOM;
    rig.zoomDrone(Math.exp(amount), wheel.point);
  }

  movePinch() {
    const { rig, brush, pinch } = this;
    const [a, b] = [...this.pointers.values()];
    const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    const isDrone = rig.view === 'drone';
    this.pinch = {
      x,
      y,
      distance,
      point: pinch?.point ?? (isDrone ? this.pointAt({ x, y }) : null),
    };
    if (!pinch) return;
    const factor = pinch.distance / distance;
    if (!isDrone) return rig.zoom(factor);
    rig.zoomDrone(factor, this.pinch.point);
    // Without the brush, the orbit controls already follow the two fingers.
    if (brush.isActive) rig.panDrone(x - pinch.x, y - pinch.y, this.pinch.point);
  }

  movePointer(event) {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) return;
    const { rig, brush } = this;
    const moveX = event.clientX - previous.x;
    const moveY = event.clientY - previous.y;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.dragged += Math.abs(moveX) + Math.abs(moveY);

    if (this.pointers.size === 2) return this.movePinch();
    const isRightButton = event.buttons & 2;
    if (brush.isActive && this.pointers.size === 1 && !isRightButton) {
      if (this.hasPinched) return;
      const strokes = Math.min(12, Math.ceil(Math.hypot(moveX, moveY) / STROKE_SPACING));
      for (let i = 1; i <= strokes; i++) {
        brush.paint({
          x: previous.x + (moveX * i) / strokes,
          y: previous.y + (moveY * i) / strokes,
        });
      }
      return;
    }
    if (rig.view === 'drone') return;
    rig.drag(moveX, moveY);
  }

  releasePointer(event) {
    const { rig, brush } = this;
    const isTap =
      this.pointers.has(event.pointerId) &&
      this.dragged < TAP_TOLERANCE &&
      event.type === 'pointerup';
    if (isTap && !brush.isActive && !this.hasPinched)
      this.actions.tap({ x: event.clientX, y: event.clientY });
    this.pointers.delete(event.pointerId);
    if (this.pointers.size !== 2) this.pinch = null;
    if (!brush.isActive || this.pointers.size) return;
    if (rig.view === 'drone' && !rig.isFlying) rig.orbit.enabled = true;
    if (this.isPainting) brush.end();
    this.isPainting = false;
  }

  listenToKeyboard() {
    const { keys, rig, actions } = this;
    const isOnPitch = () => rig.view === 'pitch';
    addEventListener('keydown', (event) => {
      if (isTyping(event) || actions.areBlocked()) return;
      keys.add(event.code);
      if (event.code === 'Space') {
        if (event.target.tagName === 'BUTTON') return;
        event.preventDefault();
        if (isOnPitch() && !event.repeat) actions.kick();
      }
      if (event.code === 'KeyT') actions.raise();
      if (event.code === 'Digit1') actions.showPitch();
      if (event.code === 'Digit2') actions.showDrone();
      if (event.code.startsWith('Arrow') && isOnPitch()) event.preventDefault();
    });
    addEventListener('keyup', (event) => keys.delete(event.code));
    addEventListener('blur', () => keys.clear());
  }

  listenToJoystick() {
    const { joystick } = this;
    const base = byId('joystick');
    const knob = byId('joystick-knob');
    let activePointer = null;
    const move = (event) => {
      const box = base.getBoundingClientRect();
      const x = (event.clientX - box.left - box.width / 2) / (box.width / 2);
      const y = (event.clientY - box.top - box.height / 2) / (box.height / 2);
      const length = Math.max(1, Math.hypot(x, y));
      joystick.x = x / length;
      joystick.y = y / length;
      knob.style.transform = `translate(${joystick.x * 34}px,${joystick.y * 34}px)`;
    };
    const release = () => {
      activePointer = null;
      joystick.x = joystick.y = 0;
      knob.style.transform = '';
    };
    base.addEventListener('pointerdown', (event) => {
      activePointer = event.pointerId;
      base.setPointerCapture(activePointer);
      move(event);
    });
    base.addEventListener('pointermove', (event) => {
      if (event.pointerId === activePointer) move(event);
    });
    base.addEventListener('pointerup', release);
    base.addEventListener('pointercancel', release);
  }
}
