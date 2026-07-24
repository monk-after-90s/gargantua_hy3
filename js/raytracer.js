// ============================================================================
//  js/raytracer.js
//  Builds the fullscreen-quad scene that runs the Schwarzschild integrator.
// ============================================================================
import * as THREE from '../vendor/three.module.js';
import { fullscreenVert, raytracerFrag } from './shaders.js';

export function createRaytracer(uniforms) {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: fullscreenVert,
    fragmentShader: raytracerFrag,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const camera = new THREE.Camera(); // vertex shader ignores camera matrices
  return { scene, camera, material };
}
