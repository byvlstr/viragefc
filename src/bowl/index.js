import { buildSectionBowl } from './section-bowl.js';
import { buildTracedBowl } from './traced-bowl.js';

/** Works out every seat of a stadium, whichever way its stands are described. */
export const buildBowl = (stadium) =>
  stadium.usesSections ? buildSectionBowl(stadium) : buildTracedBowl(stadium);
