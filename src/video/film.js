import { writeMp4 } from './mp4.js';

/** Vertical format of the social networks. */
export const FILM_SIZE = { width: 720, height: 1280 };
export const FRAMES_PER_SECOND = 30;
const BITRATE = 5_000_000;
const SECONDS_BETWEEN_KEY_FRAMES = 2;
/** Pictures waiting for the encoder: more would fill the memory of a phone. */
const MAX_WAITING = 4;
/** H.264 profiles, best first. */
const CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f'];

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Settings of the first profile that this browser can write, or null. */
export async function findFilmSettings() {
  if (!window.VideoEncoder) return null;
  for (const codec of CODECS) {
    const settings = {
      ...FILM_SIZE,
      codec,
      bitrate: BITRATE,
      framerate: FRAMES_PER_SECOND,
      avc: { format: 'avc' },
    };
    try {
      const { supported } = await window.VideoEncoder.isConfigSupported(settings);
      if (supported) return settings;
    } catch {
      // Unknown profile: try the next one.
    }
  }
  return null;
}

/** Turns pictures into an MP4 file. */
export class Film {
  samples = [];
  frameCount = 0;
  error = null;

  constructor(settings) {
    this.encoder = new window.VideoEncoder({
      output: (chunk, metadata) => this.keep(chunk, metadata),
      error: (error) => {
        this.error = error;
      },
    });
    this.encoder.configure(settings);
  }

  keep(chunk, metadata) {
    const { description } = metadata?.decoderConfig ?? {};
    if (description) {
      this.description ??= ArrayBuffer.isView(description)
        ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength)
        : new Uint8Array(description);
    }
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    this.samples.push({ data, isKey: chunk.type === 'key', time: chunk.timestamp });
  }

  async add(canvas) {
    const microseconds = 1e6 / FRAMES_PER_SECOND;
    const frame = new window.VideoFrame(canvas, {
      timestamp: Math.round(this.frameCount * microseconds),
      duration: Math.round(microseconds),
    });
    const isKey = this.frameCount % (SECONDS_BETWEEN_KEY_FRAMES * FRAMES_PER_SECOND) === 0;
    this.encoder.encode(frame, { keyFrame: isKey });
    frame.close();
    this.frameCount++;
    // Also lets the browser draw the progress and answer to "Annuler".
    do {
      await wait(0);
      if (this.error) throw this.error;
    } while (this.encoder.encodeQueueSize > MAX_WAITING);
  }

  async finish() {
    await this.encoder.flush();
    if (this.error) throw this.error;
    const { samples, description } = this;
    const parts = writeMp4({
      ...FILM_SIZE,
      framesPerSecond: FRAMES_PER_SECOND,
      description,
      samples,
    });
    return new Blob(parts, { type: 'video/mp4' });
  }

  close() {
    if (this.encoder.state !== 'closed') this.encoder.close();
  }
}
