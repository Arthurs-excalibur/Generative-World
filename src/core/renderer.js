// src/core/renderer.js
// Renderer Manager – WebGLRenderer setup with shadow maps

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export class RendererManager {
  constructor(container) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type    = THREE.PCFShadowMap;

    // ReinhardToneMapping works well for outdoor bright scenes and is stable
    this.renderer.toneMapping         = THREE.ReinhardToneMapping;
    this.renderer.toneMappingExposure = 1.4;
    this.renderer.outputColorSpace    = THREE.SRGBColorSpace;

    container.appendChild(this.renderer.domElement);

    window.addEventListener('resize', () => this._onResize());
  }

  setupPostProcessing(scene, camera) {
    this.composer = new EffectComposer(this.renderer);
    
    // 1. Render Pass
    const renderPass = new RenderPass(scene, camera);
    this.composer.addPass(renderPass);

    // SSAO and Bloom disabled for performance triage
    /*
    const ssaoPass = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight);
    ssaoPass.kernelRadius = 16;
    ssaoPass.minDistance = 0.005;
    ssaoPass.maxDistance = 0.1;
    this.composer.addPass(ssaoPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.3,
      0.4,
      0.85
    );
    this.composer.addPass(bloomPass);
    */

    // 4. Final Output (SRGB Correction)
    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
    
    return this.composer;
  }

  _onResize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.composer) {
        this.composer.setSize(window.innerWidth, window.innerHeight);
    }
  }

  get() { return this.renderer; }

  get info() { return this.renderer.info; }
}
