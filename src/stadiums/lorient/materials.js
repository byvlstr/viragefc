import { DoubleSide } from 'three';
import { unlit } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  blueNeon: unlit({ color: 0x2f5cff, side: DoubleSide }),
});
