// src/loaders/fbxLoader.js
// FBX Loader Wrapper – async load with progress, normalization, and animation setup

import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

export class FBXLoaderWrapper {
  constructor(loadingManager) {
    this._loader = new FBXLoader(loadingManager);
    this._mixer = null;
  }

  /**
   * @param {string|File} source – URL string or File object
   * @param {function} onProgress – (percent: number) => void
   * @returns {Promise<THREE.Group>}
   */
  async load(source, onProgress) {
    let url = source;
    let blobUrl = null;

    if (source instanceof File) {
      blobUrl = URL.createObjectURL(source);
      url = blobUrl;
    }

    return new Promise((resolve, reject) => {
      this._loader.load(
        url,
        (fbx) => {
          if (blobUrl) URL.revokeObjectURL(blobUrl);

          // Normalize scale so huge FBX models fit in scene
          const box = new THREE.Box3().setFromObject(fbx);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);
          const targetSize = 4; // meters
          if (maxDim > 0) fbx.scale.setScalar(targetSize / maxDim);

          // Center pivot
          const center = box.getCenter(new THREE.Vector3());
          fbx.position.sub(center.multiplyScalar(targetSize / maxDim));
          fbx.position.y = 0;

          // Enable shadows on all meshes
          fbx.traverse(child => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              // Ensure double-sided (many FBX models need this)
              if (child.material) {
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach(m => { m.side = THREE.DoubleSide; });
              }
            }
          });

          // Animation mixer
          if (fbx.animations && fbx.animations.length > 0) {
            this._mixer = new THREE.AnimationMixer(fbx);
            const action = this._mixer.clipAction(fbx.animations[0]);
            action.play();
          }

          fbx.name = source instanceof File ? source.name : 'FBX_Model';
          fbx.userData.type = 'fbx';

          resolve(fbx);
        },
        (progressEvent) => {
          if (progressEvent.lengthComputable && onProgress) {
            onProgress((progressEvent.loaded / progressEvent.total) * 100);
          }
        },
        (err) => {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          reject(err);
        }
      );
    });
  }

  /**
   * Call this every frame with delta time to advance animations.
   * @param {number} dt
   */
  updateMixer(dt) {
    if (this._mixer) this._mixer.update(dt);
  }

  get mixer() { return this._mixer; }
}
