/*
 * Writes an MP4 file with a single H.264 track, from the chunks of a VideoEncoder. Every "box" of
 * the format is a size, a name of four letters and a content.
 */
/** Duration of a frame, in units of the clock of the file. */
const FRAME_TICKS = 512;
const IDENTITY_MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000];
const UNDEFINED_LANGUAGE = 0x55c4;

const text = (value) => [...value].map((letter) => letter.charCodeAt(0));
const u16 = (value) => [(value >> 8) & 255, value & 255];
const u32 = (...values) =>
  values.flatMap((value) => [(value >>> 24) & 255, (value >>> 16) & 255, ...u16(value & 0xffff)]);
const zeros = (count) => new Array(count).fill(0);

function box(name, ...contents) {
  const content = contents.flat();
  return [...u32(content.length + 8), ...text(name), ...content];
}
/** Box that starts with a version and flags. */
const fullBox = (name, version, flags, ...contents) =>
  box(name, u32((version << 24) | flags), ...contents);

function sampleTable({ width, height, description, samples, order }, dataStart) {
  const videoSample = [
    ...zeros(6),
    ...u16(1), // data reference
    ...zeros(16),
    ...u16(width),
    ...u16(height),
    ...u32(0x480000, 0x480000), // 72 dpi
    ...zeros(4),
    ...u16(1), // frames per sample
    ...zeros(32),
    ...u16(24), // colour depth
    ...u16(0xffff),
  ];
  const keyFrames = samples.flatMap(({ isKey }, index) => (isKey ? [index + 1] : []));
  // Only written when the encoder sends the frames in another order than they are shown.
  const shifts = order.map((position, index) => (position - index) * FRAME_TICKS);
  const isReordered = shifts.some((shift) => shift !== 0);
  return box(
    'stbl',
    fullBox('stsd', 0, 0, u32(1), box('avc1', videoSample, box('avcC', [...description]))),
    fullBox('stts', 0, 0, u32(1, samples.length, FRAME_TICKS)),
    isReordered
      ? fullBox('ctts', 1, 0, u32(samples.length, ...shifts.flatMap((shift) => [1, shift])))
      : [],
    fullBox('stss', 0, 0, u32(keyFrames.length, ...keyFrames)),
    fullBox('stsc', 0, 0, u32(1, 1, samples.length, 1)),
    fullBox('stsz', 0, 0, u32(0, samples.length, ...samples.map(({ data }) => data.byteLength))),
    fullBox('stco', 0, 0, u32(1, dataStart)),
  );
}

function movie(film, dataStart) {
  const { width, height, framesPerSecond, samples } = film;
  const clock = framesPerSecond * FRAME_TICKS;
  const duration = samples.length * FRAME_TICKS;
  const media = box(
    'minf',
    fullBox('vmhd', 0, 1, zeros(8)),
    box('dinf', fullBox('dref', 0, 0, u32(1), fullBox('url ', 0, 1))),
    sampleTable(film, dataStart),
  );
  return box(
    'moov',
    fullBox(
      'mvhd',
      0,
      0,
      u32(0, 0, clock, duration, 0x10000),
      u16(0x100), // volume
      zeros(10),
      u32(...IDENTITY_MATRIX),
      zeros(24),
      u32(2), // next track
    ),
    box(
      'trak',
      fullBox(
        'tkhd',
        0,
        3, // enabled, in the movie
        u32(0, 0, 1, 0, duration),
        zeros(16),
        u32(...IDENTITY_MATRIX, width << 16, height << 16),
      ),
      box(
        'mdia',
        fullBox('mdhd', 0, 0, u32(0, 0, clock, duration), u16(UNDEFINED_LANGUAGE), u16(0)),
        fullBox('hdlr', 0, 0, u32(0), text('vide'), zeros(12), text('Video'), [0]),
        media,
      ),
    ),
  );
}

/**
 * `samples`: [{ data: Uint8Array, isKey, time }] in the order of the encoder; `description`: the
 * decoder settings given with the first one. Returns the parts of the file, for a Blob.
 */
export function writeMp4({ width, height, framesPerSecond, description, samples }) {
  const times = samples.map(({ time }) => time).sort((a, b) => a - b);
  const order = samples.map(({ time }) => times.indexOf(time));
  const film = { width, height, framesPerSecond, description, samples, order };
  const start = box('ftyp', text('isom'), u32(512), text('isomiso2avc1mp41'));
  // The size of the header does not depend on the position of the pictures.
  const dataStart = start.length + movie(film, 0).length + 8;
  const dataSize = samples.reduce((total, { data }) => total + data.byteLength, 0);
  const header = [...start, ...movie(film, dataStart), ...u32(dataSize + 8), ...text('mdat')];
  return [new Uint8Array(header), ...samples.map(({ data }) => data)];
}
