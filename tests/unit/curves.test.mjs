import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  convexOutline,
  roundedRectangle,
  splitStands,
  superellipse,
} from '../../src/bowl/curves.js';

const landmarks = [
  [0, -60],
  [70, -45],
  [90, 0],
  [70, 45],
  [0, 60],
  [-70, 45],
  [-90, 0],
  [-70, -45],
];
const corners = [
  [-60, -45],
  [60, -45],
  [75, -30],
  [75, 30],
  [60, 45],
  [-60, 45],
  [-75, 30],
  [-75, -30],
];
const curves = {
  'rounded rectangle': roundedRectangle({ halfLength: 47, halfWidth: 26 }),
  superellipse: superellipse({ halfLength: 75, halfWidth: 45, exponent: 2.6, landmarks }),
  'convex outline': convexOutline({ points: corners, landmarks }),
  'split stands': splitStands({ halfLength: 59, halfWidth: 45 }),
};

for (const [name, curve] of Object.entries(curves)) {
  test(`${name}: distance and position convert both ways`, () => {
    for (const offset of [2, 15, 40]) {
      for (let t = 0.05; t < 8; t += 0.1) {
        const back = curve.fromArcLength(curve.arcLength(t, offset), offset);
        assert.ok(Math.abs(back - t) < 1e-3, `t = ${t}, offset = ${offset}, got ${back}`);
      }
    }
  });

  test(`${name}: going around once covers the perimeter`, () => {
    for (const offset of [2, 15, 40]) {
      const almostAround = curve.arcLength(7.9999, offset);
      assert.ok(Math.abs(almostAround - curve.perimeter(offset)) < 0.05);
    }
  });

  test(`${name}: normals have length 1 and point outwards`, () => {
    for (let t = 0; t < 8; t += 0.05) {
      if (curve.isSplit && Math.floor(t) % 2 === 1) continue;
      const [x, z, normalX, normalZ] = curve.pointAt(t, 10);
      assert.ok(Math.abs(Math.hypot(normalX, normalZ) - 1) < 1e-6);
      assert.ok(x * normalX + z * normalZ > 0);
    }
  });
}
