import * as THREE from 'three';

/** Slightly lumpy ball, so that the trees do not look identical. */
export function foliageGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const bump = 1 + (Math.sin(x * 9) + Math.sin(y * 11 + z * 7)) * 0.09;
    position.setXYZ(i, x * bump, y * bump, z * bump);
  }
  geometry.computeVertexNormals();
  return geometry;
}
