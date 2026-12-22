import * as THREE from 'three';
import { sweepAlongCurve } from '../engine/geometry.js';

const LINE_HEIGHT = 0.45;
const STEPS = 60;

/** Yellow lines around the zone being composed. */
export class ZoneMarker {
  material = new THREE.MeshBasicMaterial({
    color: 0xffc21a,
    side: THREE.DoubleSide,
    fog: false,
  });
  group = null;

  hide() {
    this.group?.removeFromParent();
    this.group?.traverse((object) => object.geometry?.dispose());
    this.group = null;
  }

  show(world, sides, tier) {
    this.hide();
    this.group = new THREE.Group();
    const { curve } = world.bowl;
    for (const side of sides) {
      const profile = world.bannerCloths.standProfile(side, tier);
      if (!profile.length) continue;
      const positions = Array.from({ length: STEPS + 1 }, (_, i) =>
        curve.isSplit
          ? side * 2 + (i / STEPS) * 0.9999
          : (((side * 2 - 0.5 + (2 * i) / STEPS) % 8) + 8) % 8,
      );
      const [frontOffset, frontHeight] = profile[0];
      const [backOffset, backHeight] = profile[profile.length - 1];
      this.addLine(curve, positions, frontOffset - 0.75, frontHeight + 0.55);
      this.addLine(curve, positions, backOffset + 0.9, backHeight + 2.5);
    }
    world.root.add(this.group);
  }

  addLine(curve, positions, offset, height) {
    const profile = [
      [offset, height],
      [offset, height + LINE_HEIGHT],
    ];
    const geometry = sweepAlongCurve(curve, positions, () => profile, { closed: false });
    this.group.add(new THREE.Mesh(geometry, this.material));
  }

  /** Runs `draw` without the lines, for the photo. */
  whileHidden(draw) {
    if (this.group) this.group.visible = false;
    draw();
    if (this.group) this.group.visible = true;
  }
}
