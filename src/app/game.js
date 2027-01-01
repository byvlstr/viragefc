import * as THREE from 'three';
import { StadiumSound } from '../audio/stadium-sound.js';
import {
  createAnimationUniforms,
  createCrowdMaterials,
  setCrowdStill,
} from '../engine/crowd-materials.js';
import { Displays } from '../engine/displays.js';
import { DEFAULT_TIME, Lighting } from '../engine/lighting.js';
import { createMaterials } from '../engine/materials.js';
import { Viewport } from '../engine/viewport.js';
import { STADIUMS } from '../stadiums/index.js';
import { CameraRig } from './camera-rig.js';
import { isTouchDevice, prefersCalm, STORAGE, storage, urlOptions } from './environment.js';
import { automaticQuality, chosenQuality, rememberQuality } from './quality-memory.js';
import { QUALITIES, QualityPilot, STANDARD_QUALITY } from './quality-pilot.js';
import { learnFromLastStart, watchStart } from './recovery.js';
import { StadiumWorld } from './stadium-world.js';
import { t } from '../texts/index.js';

const DEFAULT_STADIUM = 'lyon';
/** Excitement of the crowd when nothing happens. */
const RESTING_HYPE = 0.12;
/** Time needed to raise the whole tifo, in seconds. */
const RAISE_DURATION = 6.5;
const RESET_AFTER_GOAL = 5200;
/** Shortest time between two pictures, in milliseconds. */
const SHORTEST_FRAME = 10;
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0));

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * The game itself, without its menus. It tells the interface what happens through events:
 *  - loading {message, percent}, loaded {isAdapted}
 *  - viewchange {view}, timechange, goal
 *  - tifochange: another tifo is shown in the same stadium
 */
export class Game extends EventTarget {
  world = null;
  /** Set by main.js, see input.js. */
  input = null;
  isLoading = true;
  isCrowdVisible = true;
  hype = RESTING_HYPE;
  /** Progress of the raising tifo, 0–1, or null. */
  raise = null;
  /** Seconds before the screens show the score again. */
  messageTime = 0;
  /** The studio is open: the picture makes room for it. */
  isPanelOpen = false;
  /** The video is being made, see video/tour.js: the picture is not free. */
  isFilming = false;
  lastFrame = performance.now();
  /** Where the tifo of the contest is kept, or null: each stadium then has its own tifo. */
  contestPlace = null;
  /** Side of the tifo of someone else, while it is shown instead of the one of the player. */
  guestSide = null;

  constructor(canvas) {
    super();
    if (!urlOptions.quality) learnFromLastStart();
    /** 'auto', or the quality chosen by the player. */
    this.qualityChoice = urlOptions.quality || chosenQuality() || 'auto';
    this.quality = this.qualityChoice === 'auto' ? automaticQuality().quality : this.qualityChoice;
    this.viewport = new Viewport({
      canvas,
      quality: this.quality,
      pixelRatioFactor: urlOptions.pixelRatioFactor,
    });
    this.displays = new Displays();
    this.animation = createAnimationUniforms();
    this.materials = {
      ...createMaterials(),
      ...createCrowdMaterials(this.animation),
      led: this.displays.boardMaterial,
      screen: this.displays.screenMaterial,
    };
    setCrowdStill(this.materials, this.quality === 'low');
    this.lighting = new Lighting(this.viewport, this.materials);
    this.timeOfDay = urlOptions.time || DEFAULT_TIME;
    this.sound = new StadiumSound();
    this.rig = new CameraRig(this.viewport);
    this.pilot = this.createPilot();
  }

  emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  /* ---- Stadium ---- */

  /** Stadium asked by the URL, else the last one visited. */
  get firstStadium() {
    const keys = [urlOptions.stadium, storage.get(STORAGE.stadium), DEFAULT_STADIUM];
    return keys.find((key) => Object.hasOwn(STADIUMS, key ?? ''));
  }

  async loadStadium(key) {
    this.isLoading = true;
    const onProgress = async (message, percent) => {
      this.emit('loading', { message, percent });
      await wait(30); // lets the browser draw the progress bar
    };
    if (this.world) {
      this.saveTifo();
      this.guestSide = null;
      if (key !== this.world.key) this.contestPlace = null;
      this.world.dispose();
    }
    const stadium = STADIUMS[key];
    const world = new StadiumWorld({
      stadium,
      materials: this.materials,
      animation: this.animation,
      quality: this.quality,
    });
    await world.build({
      onProgress,
      isCrowdVisible: this.isCrowdVisible,
      flareLight: this.lighting.flareLight,
      refreshShadows: () => this.viewport.refreshShadows(),
      ballEvents: {
        onGoal: () => this.celebrateGoal(),
        onPost: () => this.sound.playPost(),
        onNearMiss: () => this.sound.playNearMiss(),
      },
    });
    this.world = world;
    this.lighting.stadiumMaterials = world.stadiumMaterials;
    this.sound.setEnds(
      world.middleOfSide(stadium.homeSide),
      world.middleOfSide((stadium.homeSide + 2) % 4),
    );
    const isAdapted = this.restoreTifo();
    this.viewport.scene.add(world.root);
    storage.set(STORAGE.stadium, key);
    this.displays.setStadium(stadium);
    document.documentElement.style.setProperty('--club', stadium.accent);
    this.setTime(this.timeOfDay);
    await onProgress(t('loading.kickOff'), 100);
    this.isLoading = false;
    this.emit('loaded', { isAdapted });
  }

  /** Name of the current tifo in the browser storage. */
  get tifoPlace() {
    return this.contestPlace ?? STORAGE.tifo(this.world.key);
  }

  /** Shows the saved tifo, else the opening one. Returns true when it had to be adjusted. */
  restoreTifo() {
    const { tifo, key } = this.world;
    const saved = urlOptions.ignoresSavedTifo ? null : storage.get(this.tifoPlace);
    let result = false;
    if (saved) {
      try {
        result = tifo.load(JSON.parse(saved));
      } catch {
        // Unreadable: start again from the opening tifo.
      }
    }
    if (result === 'adapted') storage.set(STORAGE.previousTifo(key), saved);
    if (!result) tifo.applyOpeningTifo();
    return result === 'adapted';
  }

  saveTifo() {
    if (this.guestSide !== null) return;
    storage.set(this.tifoPlace, this.world.tifo.toJSON());
  }

  /** Shows the tifo of someone else. Nothing of it is kept on this device. */
  showGuestTifo(file) {
    const { tifo } = this.world;
    this.saveTifo();
    if (!tifo.load(file)) throw new Error('Unreadable tifo');
    tifo.history = [];
    this.guestSide = tifo.mainSide;
    this.emit('tifochange');
  }

  /** Back to the tifo of the player. */
  hideGuestTifo() {
    if (this.guestSide === null) return;
    this.guestSide = null;
    this.showOwnTifo();
    if (this.rig.view === 'pitch') this.showView('pitch');
  }

  showOwnTifo() {
    const { tifo } = this.world;
    tifo.apply({ pattern: 'clear', zone: 'all', tier: 'all' });
    this.restoreTifo();
    tifo.history = []; // "Annuler" must not bring back the other tifo
    this.showTifoRaised();
    this.emit('tifochange');
  }

  /** Leaves the current tifo, which is kept, for the one of the contest, or back with null. */
  switchTifo(contestPlace) {
    if (contestPlace === this.contestPlace) return;
    this.saveTifo();
    this.contestPlace = contestPlace;
    this.showOwnTifo();
  }

  /* ---- Settings ---- */

  setTime(time) {
    this.timeOfDay = time;
    this.lighting.setTime(time);
    this.emit('timechange');
  }

  /** `choice`: 'auto', or one of QUALITIES. */
  chooseQuality(choice) {
    this.qualityChoice = choice;
    if (choice === 'auto') storage.remove(STORAGE.quality);
    else storage.set(STORAGE.quality, choice);
    this.setQuality(choice === 'auto' ? automaticQuality().quality : choice);
    this.pilot = this.createPilot();
  }

  setQuality(quality) {
    if (quality === this.quality) return;
    if (QUALITIES.indexOf(quality) > QUALITIES.indexOf(this.quality)) watchStart(quality)();
    this.quality = quality;
    setCrowdStill(this.materials, quality === 'low');
    this.viewport.setQuality(quality);
    this.world.setQuality(quality);
    this.lighting.setTime(this.timeOfDay); // the shadows depend on the quality
  }

  createPilot() {
    const { limit } = automaticQuality();
    return new QualityPilot({
      quality: this.quality,
      // On a battery, the best quality is only for those who ask for it.
      highest: limit ?? (isTouchDevice ? STANDARD_QUALITY : 'high'),
      isAutomatic: this.qualityChoice === 'auto',
      setScale: (scale) => this.viewport.setResolutionScale(scale),
      setQuality: (quality) => {
        const isTooHeavy = QUALITIES.indexOf(quality) < QUALITIES.indexOf(this.quality);
        rememberQuality({ quality, limit: isTooHeavy ? quality : automaticQuality().limit });
        this.setQuality(quality);
      },
    });
  }

  /** Changes stadium and keeps the same kind of view: a seat does not exist elsewhere. */
  async reloadStadium(key) {
    const view = this.rig.view === 'seat' ? 'pitch' : this.rig.view;
    await this.loadStadium(key);
    if (this.rig.hasEntered) this.showView(view);
  }

  setCrowdVisible(isVisible) {
    this.isCrowdVisible = isVisible;
    this.world.crowd.setVisible(isVisible);
  }

  setFlares(areLit) {
    this.world.flares.setLit(areLit);
    if (areLit) this.sound.playRoar(0.5);
  }

  /* ---- Views ---- */

  /** `view`: 'pitch', 'drone' or 'seat' (with the index of the seat). */
  showView(view, seatIndex) {
    if (!this.world) return;
    const { stadium, bowl, bannerCloths } = this.world;
    const viewerSeat = this.animation.viewerSeat.value;
    viewerSeat.set(0, -99, 0);
    bannerCloths.hideSide(-1);
    if (view === 'pitch') this.rig.showPitch(this.guestSide ?? stadium.homeSide);
    if (view === 'drone') this.rig.showDrone(stadium.dronePosition);
    if (view === 'seat') {
      const seat = bowl.seats[seatIndex];
      viewerSeat.set(seat.x, seat.y, seat.z);
      bannerCloths.hideSide(seat.side);
      this.rig.showSeat(seat);
    }
    this.emit('viewchange', { view });
  }

  /** A good seat in the main side: upper tier if there is one, else half-way up. */
  showRandomSeat() {
    const { seats } = this.world.bowl;
    const isUpper = (seat) => seat.tier === 2 && seat.row === 12;
    const isHalfWay = (seat) => seat.row >= (seat.tierRows || 20) * 0.45;
    const indicesOf = (isWanted) =>
      seats.flatMap((seat, index) => (seat.side === 0 && isWanted(seat) ? [index] : []));
    const upper = indicesOf(isUpper);
    const choices = upper.length ? upper : indicesOf(isHalfWay);
    this.showView('seat', choices[Math.floor(Math.random() * choices.length)]);
  }

  enterPitch() {
    this.rig.hasEntered = true;
    this.showView('pitch');
  }

  raycasterAt({ x, y }) {
    const pointer = new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, this.viewport.camera);
    return raycaster;
  }

  /** Seat or stand point under a screen position, or null. */
  standPointAt(screenPoint) {
    const raycaster = this.raycasterAt(screenPoint);
    return raycaster.intersectObjects(this.world.standMeshes, false)[0]?.point ?? null;
  }

  /** Point of the pitch under a screen position, or null. */
  pitchPointAt(screenPoint) {
    const { ray } = this.raycasterAt(screenPoint);
    const point = ray.intersectPlane(GROUND, new THREE.Vector3());
    const { walkX, walkZ } = this.world.pitch;
    return point && Math.abs(point.x) <= walkX && Math.abs(point.z) <= walkZ ? point : null;
  }

  /** What is under a screen position: the stands, else the ground, else a point in the air. */
  stadiumPointAt(screenPoint) {
    const stand = this.standPointAt(screenPoint);
    if (stand) return stand;
    const { ray } = this.raycasterAt(screenPoint);
    const { camera, orbit } = this.rig;
    const reach = camera.position.distanceTo(orbit.target);
    const ground = ray.intersectPlane(GROUND, new THREE.Vector3());
    const isClose = ground && ground.distanceTo(camera.position) < reach * 1.5;
    return isClose ? ground : ray.at(reach, new THREE.Vector3());
  }

  seatAt(screenPoint) {
    const point = this.standPointAt(screenPoint);
    return point ? this.world.seatFinder.nearest(point, 6) : -1;
  }

  /* ---- Tifo ---- */

  /** Shows the tifo as it is, without the raising animation. */
  showTifoRaised() {
    this.animation.reveal.value = 1;
    this.raise = null;
  }

  raiseTifo(order) {
    if (!this.world) return;
    this.world.tifo.setRaiseOrder(order);
    this.raise = 0;
    this.animation.reveal.value = 0;
    this.sound.playDrumRoll();
    this.showMessage(t('screen.tifo'), 9);
  }

  updateRaise(seconds) {
    if (this.raise === null) return;
    this.raise = Math.min(1, this.raise + seconds / (prefersCalm ? 0.1 : RAISE_DURATION));
    this.animation.reveal.value = this.raise;
    this.hype = Math.max(this.hype, 0.15 + 0.35 * this.raise);
    if (this.raise < 1) return;
    this.raise = null;
    this.sound.playRoar(0.8);
    this.hype = 0.8;
  }

  /* ---- Ball ---- */

  kick(yaw = this.rig.yaw) {
    const { rig, world } = this;
    if (world.ball.kick(rig.position, yaw, rig.pitch)) this.sound.playKick();
  }

  /** Shoots towards the pitch point that was touched. Returns false when there is none. */
  kickTowards(screenPoint) {
    const { rig } = this;
    const target = rig.view === 'pitch' ? this.pitchPointAt(screenPoint) : null;
    if (!target) return false;
    this.kick(Math.atan2(rig.position.x - target.x, rig.position.z - target.z));
    return true;
  }

  celebrateGoal() {
    this.displays.score++;
    this.hype = 1;
    this.showMessage(t('screen.goal'), 5);
    this.sound.playGoal();
    this.emit('goal');
    const { ball } = this.world;
    setTimeout(() => {
      if (ball.isInGoal) ball.reset();
    }, RESET_AFTER_GOAL);
  }

  /** After a change of language. */
  translateScreens() {
    if (this.world && this.messageTime <= 0) this.displays.showScore();
  }

  showMessage(message, seconds) {
    this.displays.showMessage(message);
    this.messageTime = seconds;
  }

  /* ---- Loop ---- */

  startLoop() {
    const loop = (now) => {
      requestAnimationFrame(loop);
      // Fast screens ask for 120 pictures per second or more: half of them is as smooth to the
      // eye, for half of the battery.
      if (now - this.lastFrame >= SHORTEST_FRAME) this.frame(now);
    };
    requestAnimationFrame(loop);
  }

  frame(now) {
    const realSeconds = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    if (!this.world || this.isLoading || this.isFilming) return;
    const seconds = Math.min(0.05, realSeconds);
    this.updateAnimations(seconds, now);
    this.updateCamera(seconds, now);
    this.world.ball.update(seconds);
    this.followCamera();
    this.updatePanelShift(seconds);
    this.viewport.render(seconds, now);
    if (document.visibilityState === 'visible' && !urlOptions.hasFixedResolution) {
      this.pilot.update(realSeconds);
    }
  }

  /** Same as `frame`, but the camera and the clock are those of the video. */
  drawFilmFrame(seconds) {
    this.updateAnimations(seconds, this.lastFrame);
    this.world.ball.update(seconds);
    this.followCamera();
    this.viewport.render(seconds, this.lastFrame);
  }

  updateAnimations(seconds, now) {
    const { animation, displays, lighting, world, viewport } = this;
    lighting.sky.uniforms.time.value += seconds;
    if (!prefersCalm) {
      animation.time.value += seconds;
      displays.update(seconds);
    }
    this.updateRaise(seconds);
    this.hype = Math.max(RESTING_HYPE, this.hype - seconds * 0.075);
    animation.hype.value = prefersCalm ? 0 : this.hype;
    this.sound.setHype(this.hype);
    if (this.messageTime > 0) {
      this.messageTime -= seconds;
      if (this.messageTime <= 0) displays.showScore();
    }
    world.flares.update({
      seconds,
      now,
      pixelHeight: viewport.size.height * viewport.pixelRatio,
      isDaytime: this.timeOfDay === 'jour',
    });
    world.bannerCloths.setFullyRaised(animation.reveal.value >= 0.97);
  }

  updateCamera(seconds, now) {
    const { rig, world, input } = this;
    const isWalking = rig.update({
      seconds,
      now,
      walk: input.walk,
      limits: [world.pitch.walkX, world.pitch.walkZ],
      isDragging: input.isDragging,
    });
    if (isWalking) world.ball.dribble(rig.position);
  }

  /** Everything that depends on where the camera is. */
  followCamera() {
    const { world, sound, animation } = this;
    const { camera } = this.viewport;
    const forward = camera.getWorldDirection(new THREE.Vector3());
    sound.setListener(camera.position, forward);
    world.crowd.updateDetail(camera.position);
    const { blades } = world.pitch;
    if (!blades) return;
    blades.mesh.visible = camera.position.y < 9;
    forward.y = 0;
    forward.normalize();
    blades.uniforms.patchCentre.value.copy(camera.position).addScaledVector(forward, blades.reach);
    blades.uniforms.time.value = animation.time.value;
  }

  updatePanelShift(seconds) {
    const target = this.isPanelOpen ? 1 : 0;
    const shift = this.viewport.panelShift;
    if (Math.abs(target - shift) <= 0.001) return;
    const next = prefersCalm ? target : shift + (target - shift) * Math.min(1, seconds * 9);
    this.viewport.setPanelShift(Math.abs(target - next) < 0.004 ? target : next);
  }
}
