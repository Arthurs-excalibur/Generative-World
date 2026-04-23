// src/loaders/mapBuilder.js
// Master Village Builder – creates a full, structured town using modular assets.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class MapBuilder {
  constructor(scene, onProgress, physics) {
    this.scene      = scene;
    this.onProgress = onProgress || (() => {});
    this.physics    = physics;
    this._gltfLoader = new GLTFLoader();
    this._instances = [];
  }

  async build() {
    this.onProgress(0, 100, 'Loading Asian Pack...');

    let model;
    try {
        const gltf = await this._gltfLoader.loadAsync('/Asian_Pack/AsianPack.glb', (xhr) => {
            if (xhr.total) {
                this.onProgress((xhr.loaded / xhr.total) * 100, 100, 'Downloading...');
            }
        });
        model = gltf.scene;
    } catch (e) {
        console.error("Failed to load AsianPack.glb", e);
        this.onProgress(100, 100, 'Failed to load');
        return 0;
    }
    
    this.onProgress(90, 100, 'Processing Geometry...');

    model.traverse(c => {
        if (c.isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
            if (c.material) {
                // Keep the original material colors/textures, but ensure double sided rendering just in case
                c.material.side = THREE.DoubleSide;
            }
        }
    });

    // We don't know the exact scale needed, but 1.0 is a good start.
    model.scale.setScalar(1);
    model.position.set(0, 0, 0);

    this.scene.add(model);
    this._instances.push(model);

    if (this.physics) {
       // We can recursively add bounding boxes for all meshes inside the pack so players can walk on/around them
       model.updateMatrixWorld(true);
       model.traverse(c => {
           if (c.isMesh) {
               // Clone the mesh so we don't interfere with the rendering hierarchy when passing to physics
               const physicsMesh = new THREE.Mesh(c.geometry.clone(), c.material);
               physicsMesh.position.copy(c.getWorldPosition(new THREE.Vector3()));
               physicsMesh.quaternion.copy(c.getWorldQuaternion(new THREE.Quaternion()));
               physicsMesh.scale.copy(c.getWorldScale(new THREE.Vector3()));
               
               this.physics.addBox(physicsMesh);
           }
       });
    }

    this.onProgress(100, 100, 'Village Complete');
    return this._instances.length;
  }

  dispose() {
    this._instances.forEach(obj => { 
        this.scene.remove(obj); 
        obj.traverse(c => { 
            c.geometry?.dispose(); 
            if (c.material) { 
                const mats = Array.isArray(c.material) ? c.material : [c.material]; 
                mats.forEach(m => m.dispose()); 
            } 
        }); 
    });
    this._instances = [];
  }
}
