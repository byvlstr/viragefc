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

/** Crowd recordings, embedded in the page as base64. Credits: docs/credits.md */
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

function decodeBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/** Decodes every clip: { name: AudioBuffer }. */
export async function loadClips(context) {
  const entries = Object.entries(CLIPS).map(async ([name, base64]) => {
    // Callback form: older versions of Safari return no promise here.
    const buffer = await new Promise((resolve, reject) => {
      context.decodeAudioData(decodeBase64(base64), resolve, reject);
    });
    return [name, buffer];
  });
  return Object.fromEntries(await Promise.all(entries));
}
