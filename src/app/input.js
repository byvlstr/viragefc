import { byId } from '../ui/dom.js';

/** A press that moves less than this is a tap, in pixels. */
const TAP_TOLERANCE = 8;
/** Spacing of the brush strokes along a drag, in pixels. */
const STROKE_SPACING = 7;

const isTyping = (event) => /INPUT|TEXTAREA|SELECT/.test(event.target.tagName);

/** Mouse, touch, keyboard and on-screen joystick. */
export class Input {
  pointers = new Map();
  keys = new Set();
  joystick = { x: 0, y: 0 };
  dragged = 0;
  pinchDistance = 0;

  /**
   * `brush`: { isActive, begin(), paint(point), end() }
   * `actions`: { tap(point), kick(), raise(), showPitch(), showDrone(), areBlocked() }
   */
  constructor({ canvas, rig, brush, actions }) {
    Object.assign(this, { canvas, rig, brush, actions });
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
      this.dragged = 0;
      if (brush.isActive && event.button === 0) {
        rig.orbit.enabled = false;
        brush.begin();
        brush.paint({ x: event.clientX, y: event.clientY });
      }
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => this.movePointer(event));
    canvas.addEventListener('pointerup', (event) => this.releasePointer(event));
    canvas.addEventListener('pointercancel', (event) => this.releasePointer(event));
    const onWheel = (event) => {
      if (rig.view === 'drone') return;
      event.preventDefault();
      rig.zoom(event.deltaY > 0 ? 1.07 : 0.935);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
  }

  movePointer(event) {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) return;
    const { rig, brush } = this;
    const moveX = event.clientX - previous.x;
    const moveY = event.clientY - previous.y;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.dragged += Math.abs(moveX) + Math.abs(moveY);

    const isRightButton = event.buttons & 2;
    if (brush.isActive && this.pointers.size === 1 && !isRightButton) {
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
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinchDistance) rig.zoom(this.pinchDistance / distance);
      this.pinchDistance = distance;
      return;
    }
    rig.drag(moveX, moveY);
  }

  releasePointer(event) {
    const { rig, brush } = this;
    const isTap =
      this.pointers.has(event.pointerId) &&
      this.dragged < TAP_TOLERANCE &&
      event.type === 'pointerup';
    if (isTap && !brush.isActive) this.actions.tap({ x: event.clientX, y: event.clientY });
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinchDistance = 0;
    if (!brush.isActive) return;
    if (rig.view === 'drone' && !rig.isFlying) rig.orbit.enabled = true;
    brush.end();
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
