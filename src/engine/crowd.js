import * as THREE from 'three';
import { personGeometry, seatGeometry, sheetGeometry } from './people-geometry.js';

/** Distance below which a group of seats is drawn in full detail, in metres. */
const DETAIL_DISTANCE = { high: 26, medium: 12, low: 12 };

/**
 * Seats, spectators and tifo sheets.
 *
 * Seats are grouped by tier and slice of the ring; each group is one instanced mesh per layer, so
 * that hidden parts of the stadium are skipped. `groupOf[i]` and `slotOf[i]` locate seat `i`.
 */
export class Crowd {
  seatMeshes = [];
  personMeshes = [];
  sheetMeshes = [];
  /** Set on slow devices: every spectator is drawn with the simplest shape. */
  isSimplified = false;

  constructor({ bowl, root, materials, quality, isVisible }) {
    this.quality = quality;
    const { seats, stadium } = bowl;
    this.groupOf = new Int32Array(seats.length);
    this.slotOf = new Int32Array(seats.length);
    prepareSeats(bowl);

    const groups = new Map();
    seats.forEach((seat, index) => {
      const key = `${seat.tier}_${Math.floor(seat.t * 4)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(index);
    });
    for (const indices of groups.values()) {
      this.addGroup({ indices, seats, stadium, root, materials });
    }
    this.setVisible(isVisible);
  }

  addGroup({ indices, seats, stadium, root, materials }) {
    const count = indices.length;
    const sheets = sheetGeometry.clone();
    sheets.setAttribute(
      'sheetState',
      new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2),
    );
    const seatMesh = new THREE.InstancedMesh(seatGeometry.near, materials.seat, count);
    const sheetMesh = new THREE.InstancedMesh(sheets, materials.sheet, count);
    const personMesh = new THREE.InstancedMesh(
      personGeometry.near[this.quality],
      materials.person,
      count,
    );

    const helper = new THREE.Object3D();
    const color = new THREE.Color();
    const seatColor = stadium.seatColorAt ?? (() => stadium.seatColor);
    const groupIndex = this.seatMeshes.length;
    indices.forEach((seatIndex, slot) => {
      const seat = seats[seatIndex];
      const heading = Math.atan2(-seat.nx, -seat.nz);
      this.groupOf[seatIndex] = groupIndex;
      this.slotOf[seatIndex] = slot;

      helper.position.set(seat.x, seat.y, seat.z);
      helper.rotation.set(0, heading, 0);
      helper.updateMatrix();
      seatMesh.setMatrixAt(slot, helper.matrix);
      const wear = seat.shade * (0.94 + seat.variation * 0.1);
      seatMesh.setColorAt(slot, color.set(seatColor(seat)).multiplyScalar(wear));
      sheetMesh.setMatrixAt(slot, helper.matrix);
      sheetMesh.setColorAt(slot, color.set(0));

      helper.position.set(seat.x + seat.nx * 0.02, seat.y, seat.z + seat.nz * 0.02);
      helper.rotation.set(0, heading + (seat.variation - 0.5) * 0.5, 0);
      helper.updateMatrix();
      personMesh.setMatrixAt(slot, helper.matrix);
      const outfits = stadium.crowdColors;
      const outfit = outfits[Math.floor((seat.variation * 977) % outfits.length)];
      personMesh.setColorAt(slot, color.set(outfit).multiplyScalar(seat.shade * 0.85));
    });

    for (const mesh of [seatMesh, sheetMesh, personMesh]) {
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 1.5;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
    // These geometries are shared between stadiums and must survive a change of stadium.
    seatMesh.userData.isGeometryShared = true;
    personMesh.userData.isGeometryShared = true;
    this.seatMeshes.push(seatMesh);
    this.sheetMeshes.push(sheetMesh);
    this.personMeshes.push(personMesh);
  }

  setVisible(isVisible) {
    for (const mesh of this.personMeshes) mesh.visible = isVisible;
  }

  /** Full detail near the camera, light shapes elsewhere. */
  updateDetail(cameraPosition) {
    const reach = DETAIL_DISTANCE[this.quality];
    const useMinimal = this.isSimplified || this.quality === 'low';
    const distantPerson = useMinimal ? personGeometry.minimal : personGeometry.far;
    this.seatMeshes.forEach((seatMesh, group) => {
      const { center, radius } = seatMesh.boundingSphere;
      const isNear = cameraPosition.distanceTo(center) - radius < reach;
      seatMesh.geometry = isNear ? seatGeometry.near : seatGeometry.far;
      this.personMeshes[group].geometry =
        isNear && !this.isSimplified ? personGeometry.near[this.quality] : distantPerson;
    });
  }
}

/** Adds to each seat its side, a stable random variation and how much light it receives. */
function prepareSeats({ seats, tiers, stadium }) {
  seats.forEach((seat, index) => {
    const depth = seat.row / (seat.tierRows ?? tiers[seat.tier].rowCount);
    const isUnderAnotherTier = seat.tier < 2 && !(stadium.lowerTierShadeOnly && seat.tier === 1);
    seat.shade = isUnderAnotherTier
      ? 1 - 0.5 * Math.pow(depth, 2.2)
      : 1 - 0.16 * Math.pow(depth, 3);
    seat.side ??= Math.floor(((seat.t + 0.5) % 8) / 2);
    seat.variation = Math.abs((Math.sin(index * 12.9898) * 43758.5453) % 1);
  });
}
