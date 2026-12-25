import { decodeClips, fetchClips } from './clips.js';

const between = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const pickOther = (list, previous) => pick(list.filter((item) => item !== previous));

/**
 * Ambiences of the sound menu.
 *  - murmur, brightness: level of the background crowd and highest frequency let through (Hz)
 *  - chants, chantPause: level of the chants and pause between two of them (s, may overlap)
 *  - reactions, reactionPause: roars and "ooh"s
 *  - echo: how much the stadium resonates
 *  - hasDrum: drum and hand claps without a break
 */
const AMBIENCES = {
  match: {
    murmur: 1.1,
    brightness: 9000,
    chants: 0.5,
    chantPause: [13, 28],
    reactions: 0.42,
    reactionPause: [16, 34],
    echo: 0.26,
    hasDrum: false,
  },
  kop: {
    murmur: 0.55,
    brightness: 9000,
    chants: 1.05,
    chantPause: [-1.5, 2],
    reactions: 0.35,
    reactionPause: [30, 55],
    echo: 0.3,
    hasDrum: true,
  },
  avant: {
    murmur: 0.85,
    brightness: 1500,
    chants: 0.34,
    chantPause: [26, 50],
    reactions: 0.12,
    reactionPause: [40, 75],
    echo: 0.6,
    hasDrum: false,
  },
};

const CHANTS = ['chant2', 'chant3', 'chant4'];
const GOALS = ['goal1', 'goal2', 'goal3', 'goal4'];
const BAR_DURATION = 2.4;

/** Crowd ambience, placed in the stadium and mixed live from short recordings. */
export class StadiumSound {
  ambience = null;
  volume = 0.85;
  hype = 0.1;
  /** World positions of the home and away ends. */
  ends = [
    [-60, 8, 0],
    [60, 8, 0],
  ];
  clips = {};
  /** Recordings being downloaded, as a promise. */
  recordings = null;
  playingChants = [];

  get isOn() {
    return this.ambience !== null;
  }

  /* ---- Set-up ---- */

  /** Downloads the recordings; a failure is only reported when they are needed. */
  preload() {
    this.recordings ??= fetchClips();
    this.recordings.catch(() => {
      this.recordings = null;
    });
  }

  async loadClips() {
    this.preload();
    this.clips = await decodeClips(this.context, await this.recordings);
  }

  /** Browsers only allow this after a click, and some only during it. */
  createContext() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error('Web Audio is not available');
    const context = new AudioContext();
    this.context = context;

    this.master = this.createGain(0);
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.3;
    this.master.connect(limiter).connect(context.destination);

    const reverb = context.createConvolver();
    reverb.buffer = this.createStadiumEcho();
    this.echo = this.createGain(0.26);
    this.echo.connect(reverb).connect(this.master);

    this.murmurFilter = context.createBiquadFilter();
    this.murmurFilter.type = 'lowpass';
    this.murmurFilter.frequency.value = 9000;
    this.murmur = this.createGain(0);
    this.murmur.connect(this.murmurFilter);
    this.murmurFilter.connect(this.master);
    this.murmurFilter.connect(this.echo);

    this.effects = this.createGain(1);
    this.effects.connect(this.master);
    this.effects.connect(this.echo);

    this.endPanners = this.ends.map(() => {
      const panner = context.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 55;
      panner.rolloffFactor = 0.55;
      panner.connect(this.master);
      panner.connect(this.echo);
      return panner;
    });
    this.placeEnds();
    context.resume();

    setInterval(() => this.tick(), 300);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) context.suspend();
      else if (this.isOn) context.resume();
    });
  }

  createGain(value) {
    const gain = this.context.createGain();
    gain.gain.value = value;
    return gain;
  }

  /** Echoes from the roof, then a diffuse tail. */
  createStadiumEcho() {
    const { sampleRate } = this.context;
    const length = Math.floor(sampleRate * 2.8);
    const buffer = this.context.createBuffer(2, length, sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = buffer.getChannelData(channel);
      let filtered = 0;
      for (let i = 0; i < length; i++) {
        const time = i / sampleRate;
        const brightness = 0.12 + 0.8 * Math.exp(-time * 2);
        filtered += (Math.random() * 2 - 1 - filtered) * brightness;
        samples[i] = filtered * Math.exp(-time * 2.1) * Math.min(1, time * 14) * 0.5;
      }
      for (const time of [0.13, 0.21, 0.29, 0.38]) {
        const index = Math.floor((time + channel * 0.011) * sampleRate);
        samples[index] += 0.35 * Math.exp(-time * 2);
      }
    }
    return buffer;
  }

  setEnds(home, away) {
    this.ends = [home, away];
    this.placeEnds();
  }

  placeEnds() {
    this.endPanners?.forEach((panner, index) => {
      const [x, y, z] = this.ends[index];
      if (panner.positionX) {
        panner.positionX.value = x;
        panner.positionY.value = y;
        panner.positionZ.value = z;
      } else {
        panner.setPosition(x, y, z);
      }
    });
  }

  /* ---- Controls ---- */

  /** `name` is a key of AMBIENCES, or null for silence. */
  async setAmbience(name) {
    this.requested = name;
    if (name) {
      if (!this.context) this.createContext();
      this.ready ??= this.loadClips();
      try {
        await this.ready;
      } catch (error) {
        this.ready = null; // the next choice tries again
        throw error;
      }
    }
    if (this.requested !== name || !this.context) return;
    this.ambience = name && AMBIENCES[name];
    const now = this.context.currentTime;
    if (this.ambience) {
      const { murmur, brightness, echo, hasDrum } = this.ambience;
      this.context.resume();
      this.murmur.gain.setTargetAtTime(murmur, now, 0.6);
      this.murmurFilter.frequency.setTargetAtTime(brightness, now, 0.5);
      this.echo.gain.setTargetAtTime(echo, now, 0.5);
      this.nextMurmur = now;
      this.nextChant = now + (hasDrum ? 0.4 : between(3, 7));
      this.nextReaction = now + between(8, 18);
      this.nextBar = now + 1;
      this.fadeChants(0.4);
    }
    this.master.gain.setTargetAtTime(this.ambience ? this.volume : 0, now, 0.25);
  }

  setVolume(volume) {
    this.volume = volume;
    if (this.isOn) this.master.gain.setTargetAtTime(volume, this.context.currentTime, 0.1);
  }

  /** The murmur follows the excitement of the crowd, 0–1. */
  setHype(hype) {
    this.hype = hype;
    if (!this.isOn) return;
    const level = this.ambience.murmur * (0.85 + hype * 0.7);
    this.murmur.gain.setTargetAtTime(level, this.context.currentTime, 0.4);
  }

  /** Moves the ears of the listener. */
  setListener(position, forward) {
    if (!this.isOn) return;
    const { listener } = this.context;
    if (listener.positionX) {
      listener.positionX.value = position.x;
      listener.positionY.value = position.y;
      listener.positionZ.value = position.z;
      listener.forwardX.value = forward.x;
      listener.forwardY.value = forward.y;
      listener.forwardZ.value = forward.z;
    } else {
      listener.setPosition(position.x, position.y, position.z);
      listener.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0);
    }
  }

  /* ---- Continuous ambience ---- */

  play(name, options = {}) {
    const {
      to = this.effects,
      gain: level = 1,
      at = 0,
      rate = 1,
      offset = 0,
      duration = 99,
      fadeIn = 0.03,
      fadeOut = 0.6,
    } = options;
    const { context } = this;
    const buffer = this.clips[name];
    if (!buffer) return null;
    const start = Math.max(at, context.currentTime);
    const length = Math.min(duration, (buffer.duration - offset) / rate);
    const source = context.createBufferSource();
    const gain = this.createGain(0);
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + fadeIn);
    gain.gain.setValueAtTime(level, Math.max(start + fadeIn, start + length - fadeOut));
    gain.gain.linearRampToValueAtTime(0, start + length);
    source.connect(gain).connect(to);
    source.start(start, offset);
    source.stop(start + length + 0.05);
    return { gain, end: start + length };
  }

  fadeChants(seconds) {
    const now = this.context.currentTime;
    for (const chant of this.playingChants) chant.gain.gain.setTargetAtTime(0, now, seconds);
    this.playingChants = [];
  }

  tick() {
    if (!this.isOn || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const isGoalPlaying = now < (this.goalEnd ?? 0);
    this.continueMurmur(now);
    if (!isGoalPlaying && now > this.nextChant) this.startChant(now);
    if (!isGoalPlaying && now > this.nextReaction) {
      const { reactions, reactionPause } = this.ambience;
      this.play(pick(['roar2', 'roar3', 'roar4', 'ooh']), { gain: reactions });
      this.nextReaction = now + between(...reactionPause);
    }
    if (this.ambience.hasDrum) {
      while (this.nextBar < now + 1.2) {
        if (!isGoalPlaying) this.playBar(this.nextBar);
        this.nextBar += BAR_DURATION;
      }
    }
  }

  /** Random overlapping fragments, so that no loop can be heard. */
  continueMurmur(now) {
    while (this.nextMurmur < now + 1) {
      const name = pick(['cheerLoop', 'cheerLoop', 'chant4']);
      const duration = between(5.5, 8);
      this.play(name, {
        to: this.murmur,
        gain: between(0.42, 0.6),
        at: this.nextMurmur,
        rate: between(0.93, 1.04),
        offset: between(0, Math.max(0, this.clips[name].duration - duration * 1.05)),
        duration,
        fadeIn: 2.2,
        fadeOut: 2.4,
      });
      this.nextMurmur += 2.7;
    }
  }

  /** Mostly the home end; sometimes the other one answers. */
  startChant(now) {
    const { chants, chantPause, hasDrum } = this.ambience;
    const name = pickOther(CHANTS, this.lastChant);
    this.lastChant = name;
    const end = Math.random() < 0.72 ? 0 : 1;
    const chant = this.play(name, {
      to: this.endPanners[end],
      gain: chants,
      rate: between(0.98, 1.02),
      fadeIn: 0.8,
      fadeOut: 2,
    });
    if (!chant) return;
    this.playingChants.push(chant);
    this.nextChant = chant.end + between(...chantPause);
    if (hasDrum && Math.random() < 0.35) {
      this.play(name, {
        to: this.endPanners[1 - end],
        gain: chants * 0.55,
        at: now + 0.5,
        fadeIn: 1,
        fadeOut: 2,
      });
    }
  }

  /* ---- Drum and claps ---- */

  /** One bar: two strokes, then three quick ones. */
  playBar(start) {
    [0, 2, 4, 5, 6].forEach((beat, index) => {
      const time = start + beat * 0.3;
      this.playDrum(time, index < 2 ? 0.5 : 0.42);
      this.playClaps(time, 0.16 + this.hype * 0.2);
    });
  }

  playDrum(time, level) {
    const { context } = this;
    const start = Math.max(time + between(0, 0.012), context.currentTime);
    const oscillator = context.createOscillator();
    const gain = this.createGain(0);
    oscillator.frequency.setValueAtTime(128, start);
    oscillator.frequency.exponentialRampToValueAtTime(54, start + 0.13);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
    oscillator.connect(gain).connect(this.endPanners[0]);
    oscillator.start(start);
    oscillator.stop(start + 0.45);
  }

  playClaps(time, level) {
    this.clapBuffer ??= this.createClaps();
    const source = this.context.createBufferSource();
    const gain = this.createGain(level * 5);
    source.buffer = this.clapBuffer;
    source.connect(gain).connect(this.endPanners[0]);
    source.start(Math.max(time, this.context.currentTime));
  }

  /** Hundreds of people clapping almost together. */
  createClaps() {
    const { sampleRate } = this.context;
    const length = Math.floor(sampleRate * 0.34);
    const buffer = this.context.createBuffer(2, length, sampleRate);
    const clapLength = Math.floor(0.012 * sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = buffer.getChannelData(channel);
      for (let clap = 0; clap < 420; clap++) {
        const time = between(-0.05, 0.05) + between(-0.05, 0.05) + between(0.03, 0.09);
        const start = Math.floor(Math.abs(time * sampleRate));
        const level = between(0.02, 0.09);
        let filtered = 0;
        for (let i = 0; i < clapLength && start + i < length; i++) {
          filtered += (Math.random() * 2 - 1 - filtered) * 0.42;
          samples[start + i] += filtered * level * Math.exp((-i / clapLength) * 5);
        }
      }
    }
    return buffer;
  }

  /* ---- Events ---- */

  playTone(frequency, duration, level) {
    if (!this.isOn) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.createGain(0);
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.45, now + duration);
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(this.effects);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  playKick() {
    this.playTone(150, 0.13, 0.9);
  }

  playPost() {
    this.playTone(620, 0.5, 0.35);
    this.playTone(935, 0.4, 0.2);
    this.playNearMiss();
  }

  playNearMiss() {
    if (this.isOn) this.play('ooh', { gain: 0.95 });
  }

  /** `strength`: 0–1 */
  playRoar(strength) {
    if (this.isOn) this.play(pick(['roar1', 'roar2', 'roar3']), { gain: 1.05 * strength });
  }

  /** Accelerating drum roll while the tifo goes up. */
  playDrumRoll() {
    if (!this.isOn) return;
    const start = this.context.currentTime + 0.15;
    for (let i = 0; i < 14; i++) {
      const hurry = Math.max(0, i - 8) * 0.022 * (i - 8) * 0.6;
      this.playDrum(start + i * 0.42 - hurry, 0.35 + i * 0.04);
    }
    this.play('surge', { gain: 0.8, at: start + 0.4 });
  }

  /** A real goal explosion doubled by the home end, then a celebration chant. */
  playGoal() {
    if (!this.isOn) return;
    const now = this.context.currentTime;
    const [homeEnd, awayEnd] = this.endPanners;
    const main = pickOther(GOALS, this.lastGoal);
    this.lastGoal = main;
    this.fadeChants(0.12);
    this.goalEnd = now + 7.5;
    this.nextReaction = now + 24;
    this.play(main, { gain: 1.5, at: now + 0.12, fadeIn: 0.02, fadeOut: 3 });
    this.play(pickOther(GOALS, main), {
      to: homeEnd,
      gain: 1.25,
      at: now + 0.38,
      rate: 0.95,
      fadeIn: 0.1,
      fadeOut: 3,
    });
    this.play('roar1', { to: awayEnd, gain: 0.9, at: now + 0.6, rate: 0.97 });
    this.playDrum(now + 0.12, 1);

    const celebration = this.play(pick(['chant3', 'chant4']), {
      to: homeEnd,
      gain: 1.1,
      at: now + 7.6,
      fadeIn: 1.2,
      fadeOut: 2.5,
    });
    this.playingChants.push(celebration);
    this.nextChant = now + 24;
    for (let bar = 0; bar < 5; bar++) this.playBar(now + 8.4 + bar * BAR_DURATION);
  }
}
