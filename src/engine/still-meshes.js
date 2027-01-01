import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Larger meshes stay apart, so that those out of the picture are still skipped. */
const MAX_TRIANGLES = 5000;

const countTriangles = ({ index, attributes }) => (index ?? attributes.position).count / 3;

function canBeMerged(mesh) {
  const { geometry, material } = mesh;
  return (
    mesh.isMesh &&
    !mesh.isInstancedMesh &&
    mesh.visible &&
    mesh.frustumCulled &&
    mesh.renderOrder === 0 &&
    mesh.children.length === 0 &&
    !Array.isArray(material) &&
    !material.isShaderMaterial &&
    // Those are drawn from the farthest to the closest.
    !material.transparent &&
    !geometry.isInstancedBufferGeometry &&
    countTriangles(geometry) <= MAX_TRIANGLES
  );
}

/** Meshes with the same key can be drawn together. */
function kindOf({ geometry, material, castShadow, receiveShadow }) {
  const attributes = Object.entries(geometry.attributes)
    .map(([name, { itemSize, array }]) => `${name} ${itemSize} ${array.constructor.name}`)
    .sort();
  return [material.uuid, castShadow, receiveShadow, Boolean(geometry.index), ...attributes].join();
}

/** Draws together the still objects that share a material. `kept`: meshes to leave alone. */
export function mergeStillMeshes(root, kept) {
  const kinds = new Map();
  for (const mesh of root.children) {
    if (kept.includes(mesh) || !mesh.isMesh || !canBeMerged(mesh)) continue;
    const kind = kindOf(mesh);
    if (!kinds.has(kind)) kinds.set(kind, []);
    kinds.get(kind).push(mesh);
  }
  for (const meshes of kinds.values()) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map((mesh) => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    });
    const [{ material, castShadow, receiveShadow }] = meshes;
    const merged = new THREE.Mesh(mergeGeometries(geometries), material);
    Object.assign(merged, { castShadow, receiveShadow });
    for (const mesh of meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    root.add(merged);
  }
}
