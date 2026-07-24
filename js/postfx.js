// ============================================================================
//  js/postfx.js
//  HDR bloom (threshold -> separable blur -> combine) + final ACES composite.
//  Self-contained: no Three.js addons required.
// ============================================================================
import * as THREE from '../vendor/three.module.js';
import { fullscreenVert, brightFrag, blurFrag, finalFrag } from './shaders.js';

export class PostFX {
  constructor(renderer, U) {
    this.renderer = renderer;
    this.U = U;

    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.Camera();
    this.quad = new THREE.Mesh(this.quadGeo, null);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    const rtOpts = {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.rtA = new THREE.WebGLRenderTarget(2, 2, rtOpts);
    this.rtB = new THREE.WebGLRenderTarget(2, 2, rtOpts);
    this.rtBright = new THREE.WebGLRenderTarget(2, 2, rtOpts);

    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: fullscreenVert,
      fragmentShader: brightFrag,
      uniforms: {
        uTex: { value: null },
        uThreshold: U.uBloomThreshold,
        uKnee: { value: 0.4 },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: fullscreenVert,
      fragmentShader: blurFrag,
      uniforms: {
        uTex: { value: null },
        uDir: { value: new THREE.Vector2() },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.finalMat = new THREE.ShaderMaterial({
      vertexShader: fullscreenVert,
      fragmentShader: finalFrag,
      uniforms: {
        uTex: { value: null },
        uBloom: { value: null },
        uExposure: U.uExposure,
        uBloomStrength: U.uBloomStrength,
        uChromatic: U.uChromatic,
        uVignette: U.uVignette,
        uGrain: U.uGrain,
        uTime: U.uTime,
        uResolution: U.uResolution,
        uDebug: U.uDebug,
      },
      depthTest: false,
      depthWrite: false,
    });
  }

  setSize(w, h) {
    this.w = Math.max(2, w | 0);
    this.h = Math.max(2, h | 0);
    const bw = Math.max(2, this.w >> 1);
    const bh = Math.max(2, this.h >> 1);
    this.rtA.setSize(bw, bh);
    this.rtB.setSize(bw, bh);
    this.rtBright.setSize(bw, bh);
  }

  _blit(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target || null);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  render(rtHDR) {
    const r = this.renderer;

    this.brightMat.uniforms.uTex.value = rtHDR.texture;
    this._blit(this.brightMat, this.rtBright);

    const bw = this.rtA.width;
    const bh = this.rtA.height;
    const radius = this.U.uBloomRadius ? this.U.uBloomRadius.value : 1.0;
    let src = this.rtBright;
    const iters = 2;
    for (let i = 0; i < iters; i++) {
      this.blurMat.uniforms.uTex.value = src.texture;
      this.blurMat.uniforms.uDir.value.set(radius / bw, 0);
      this._blit(this.blurMat, this.rtA);

      this.blurMat.uniforms.uTex.value = this.rtA.texture;
      this.blurMat.uniforms.uDir.value.set(0, radius / bh);
      this._blit(this.blurMat, this.rtB);

      src = this.rtB;
    }

    this.finalMat.uniforms.uTex.value = rtHDR.texture;
    this.finalMat.uniforms.uBloom.value = this.rtB.texture;
    this._blit(this.finalMat, null);
    r.setRenderTarget(null);
  }

  dispose() {
    this.rtA.dispose();
    this.rtB.dispose();
    this.rtBright.dispose();
    this.quadGeo.dispose();
  }
}
