// src/objects/primitives.js
// Primitive spawner – cubes, spheres, and cones with bright, vivid materials

import * as THREE from 'three';

const PALETTE = [
  0x7C3AED, // violet
  0x06B6D4, // cyan
  0xF59E0B, // amber
  0xEF4444, // red
  0x10B981, // emerald
  0xEC4899, // pink
  0x3B82F6, // blue
  0xF97316, // orange
];

function randomColor() {
  return PALETTE[Math.floor(Math.random() * PALETTE.length)];
}

function makeMaterial(color) {
  const c = new THREE.Color(color);
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    // Low metalness so ambient/diffuse light hits properly and objects are bright
    metalness: 0.1,
    // Strong emissive so objects glow even without direct light hitting them
    emissive: c,
    emissiveIntensity: 0.25,
  });
}

let _idCounter = 0;

export class Primitives {
  static spawnCube(camera, scene) {
    const color = randomColor();
    const geo   = new THREE.BoxGeometry(1, 1, 1);
    const mat   = makeMaterial(color);
    const mesh  = new THREE.Mesh(geo, mat);
    mesh.castShadow    = true;
    mesh.receiveShadow = true;
    mesh.name = `Cube_${++_idCounter}`;
    mesh.userData.type = 'cube';
    Primitives._placeInFront(camera, mesh, 6);
    scene.add(mesh);
    return mesh;
  }

  static spawnSphere(camera, scene) {
    const color = randomColor();
    const geo   = new THREE.SphereGeometry(0.6, 24, 16);
    const mat   = makeMaterial(color);
    const mesh  = new THREE.Mesh(geo, mat);
    mesh.castShadow    = true;
    mesh.receiveShadow = true;
    mesh.name = `Sphere_${++_idCounter}`;
    mesh.userData.type = 'sphere';
    Primitives._placeInFront(camera, mesh, 6);
    scene.add(mesh);
    return mesh;
  }

  static spawnCone(camera, scene) {
    const color = randomColor();
    const geo   = new THREE.ConeGeometry(0.6, 1.4, 16);
    const mat   = makeMaterial(color);
    const mesh  = new THREE.Mesh(geo, mat);
    mesh.castShadow    = true;
    mesh.receiveShadow = true;
    mesh.name = `Cone_${++_idCounter}`;
    mesh.userData.type = 'cone';
    Primitives._placeInFront(camera, mesh, 6);
    scene.add(mesh);
    return mesh;
  }

  /**
   * Place mesh 'dist' units in front of camera, sitting on the ground.
   */
  static _placeInFront(camera, mesh, dist = 6) {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();

    const pos = camera.position.clone().add(dir.multiplyScalar(dist));
    // Compute half-height of bounding box to sit correctly on ground
    const box  = new THREE.Box3().setFromObject(mesh);
    const halfH = (box.max.y - box.min.y) / 2;
    pos.y = halfH;
    mesh.position.copy(pos);
    mesh.rotation.y = Math.random() * Math.PI * 2;
  }

  static countInScene(scene) {
    return scene.children.filter(o =>
      o.isMesh && !o.userData.isGround && o.name !== 'Grid'
    ).length;
  }
}
