import * as THREE from 'three';
import { netTexture } from '../../engine/textures.js';

const NET = { width: 70, height: 15, mesh: 0.35 };

/** Safety nets in front of the two ends. */
export function buildExtras({ bowl, root }) {
  const { halfLength, cornerRadius } = bowl.stadium;
  const texture = netTexture();
  texture.repeat.set(NET.width / NET.mesh, NET.height / NET.mesh);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const end of [-1, 1]) {
    const net = new THREE.Mesh(new THREE.PlaneGeometry(62, NET.height), material);
    net.rotation.y = Math.PI / 2;
    net.position.set(end * (halfLength + cornerRadius - 0.7), 9, 0);
    root.add(net);
  }
}
