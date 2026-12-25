import * as THREE from 'three';

/*
 * Kinds of materials. One that glows more or less with the time of day gives its intensities in
 * `userData.glow`, by time: { jour, soir, nuit }.
 */
export const solid = (options) => new THREE.MeshStandardMaterial(options);
export const doubleSided = (options) => solid({ side: THREE.DoubleSide, ...options });
export const translucent = (options) => doubleSided({ transparent: true, ...options });
export const unlit = (options) => new THREE.MeshBasicMaterial(options);
