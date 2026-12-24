import * as THREE from 'three';
import {
  Beams,
  geometryFrom,
  gridIndices,
  pointAbove,
  sweepAlongCurve,
} from '../engine/geometry.js';

/** Gathers the pieces of a roof: surfaces go straight to the scene, bars and lamps are batched. */
export class RoofKit {
  steel = new Beams();
  concrete = new Beams();
  /** Bars that glow at night in the colour of their material. */
  pylonBeams = new Beams();
  lamps = [];

  constructor({ curve, root, materials }) {
    this.curve = curve;
    this.root = root;
    this.materials = materials;
  }

  addSurface(geometry, material, { castShadow = true, receiveShadow = true } = {}) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    this.root.add(mesh);
    return mesh;
  }

  /** Sweeps a constant profile along the curve and adds it. */
  addSweep(positions, profile, material, { closed = true, ...options } = {}) {
    const geometry = sweepAlongCurve(this.curve, positions, () => profile, { closed });
    return this.addSurface(geometry, material, options);
  }

  /** Surface through a grid of points: `pointAt(u, v)` with u and v from 0 to 1. */
  addGrid(material, pointAt, { columns = 2, rows = 2, ...options } = {}) {
    const positions = [];
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        positions.push(...pointAt(i / (columns - 1), j / (rows - 1)));
      }
    }
    const geometry = geometryFrom({ positions, indices: gridIndices(columns, rows) });
    return this.addSurface(geometry, material, options);
  }

  addBox(material, size, position) {
    const box = this.addSurface(new THREE.BoxGeometry(...size), material);
    box.position.set(...position);
    return box;
  }

  addLamp(point) {
    this.lamps.push(point);
  }

  /** Point at `offset` metres behind the front line, `height` metres above the pitch. */
  at(t, offset, height) {
    return pointAbove(this.curve, t, offset, height);
  }

  /** Draws the batched bars and the floodlights, which all look at the pitch. */
  finish({ lampWidth = 2.4 } = {}) {
    const batches = [
      [this.steel, this.materials.beams],
      [this.concrete, this.materials.concreteBeams],
      [this.pylonBeams, this.materials.yellowSteel],
    ];
    for (const [beams, material] of batches) {
      if (!beams.list.length) continue;
      const mesh = beams.toMesh(material);
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }

    const box = new THREE.BoxGeometry(lampWidth, 0.35, 0.7);
    const mesh = new THREE.InstancedMesh(box, this.materials.lamp, this.lamps.length);
    const helper = new THREE.Object3D();
    this.lamps.forEach((point, index) => {
      helper.position.set(...point);
      helper.lookAt(0, point[1] - 26, 0);
      helper.updateMatrix();
      mesh.setMatrixAt(index, helper.matrix);
    });
    mesh.frustumCulled = false;
    this.root.add(mesh);
  }
}
