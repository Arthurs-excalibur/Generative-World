// src/core/camera.js
// Camera Manager – PerspectiveCamera with auto-resize aspect ratio correction

import * as THREE from 'three';

export class CameraManager {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.05,
      2000
    );
    // Initial position (will be overridden by physics/controls but good for initial view)
    this.camera.position.set(0, 1.75, 12);

    window.addEventListener('resize', () => this._onResize());
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  get() {
    return this.camera;
  }
}
