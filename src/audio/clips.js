import chant2 from './clips/chant-2.mp3';
import chant3 from './clips/chant-3.mp3';
import chant4 from './clips/chant-4.mp3';
import cheerLoop from './clips/cheer-loop.mp3';
import goal1 from './clips/goal-1.mp3';
import goal2 from './clips/goal-2.mp3';
import goal3 from './clips/goal-3.mp3';
import goal4 from './clips/goal-4.mp3';
import ooh from './clips/ooh-1.mp3';
import roar1 from './clips/roar-1.mp3';
import roar2 from './clips/roar-2.mp3';
import roar3 from './clips/roar-3.mp3';
import roar4 from './clips/roar-4.mp3';
import surge from './clips/surge.mp3';

/**
 * Crowd recordings: files next to the page on the website, embedded in the page that works on its
 * own (see scripts/build.mjs). Credits: docs/credits.md
 */
const CLIPS = {
  chant2,
  chant3,
  chant4,
  cheerLoop,
  goal1,
  goal2,
  goal3,
  goal4,
  ooh,
  roar1,
  roar2,
  roar3,
  roar4,
  surge,
};

const EMBEDDED = /^data:[^,]*;base64,/;

async function readClip(address) {
  if (!EMBEDDED.test(address)) {
    const response = await fetch(address);
    if (!response.ok) throw new Error(`Missing recording: ${address}`);
    return response.arrayBuffer();
  }
  const binary = atob(address.replace(EMBEDDED, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/** Gets every recording: [[name, ArrayBuffer], …]. */
export const fetchClips = () =>
  Promise.all(
    Object.entries(CLIPS).map(async ([name, address]) => [name, await readClip(address)]),
  );

/** Decodes the recordings, which can only be done once: { name: AudioBuffer }. */
export async function decodeClips(context, recordings) {
  const entries = recordings.map(async ([name, data]) => {
    // Callback form: older versions of Safari return no promise here.
    const buffer = await new Promise((resolve, reject) => {
      context.decodeAudioData(data, resolve, reject);
    });
    return [name, buffer];
  });
  return Object.fromEntries(await Promise.all(entries));
}
