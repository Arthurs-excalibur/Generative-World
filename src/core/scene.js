// src/core/scene.js
// Scene Manager – nature-environment version with proper outdoor lighting

import * as THREE from 'three';

export class SceneManager {
  constructor() {
    this.scene = new THREE.Scene();
    this._setupSky();
    this._setupFog();
    this._setupLights();
    this._setupGround();
    this._setupGrid();
    this._setupLife();
  }

  _setupLife() {
    // ─── Subtle Dust Motes / Pollen ───
    const count = 1500;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        pos[i*3] = (Math.random() - 0.5) * 200;
        pos[i*3+1] = Math.random() * 20;
        pos[i*3+2] = (Math.random() - 0.5) * 200;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.1,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending
    });
    const particles = new THREE.Points(geo, mat);
    this.scene.add(particles);
    this.particles = particles;
  }

  _setupSky() {
    const loader = new THREE.CubeTextureLoader();
    loader.setPath('sky_75_2k/sky_75_cubemap_2k/');
    const texture = loader.load([
      'px.png', 'nx.png',
      'py.png', 'ny.png',
      'pz.png', 'nz.png'
    ]);
    this.scene.background = texture;
    this.scene.environment = texture;
  }

  _setupFog() {
    this.scene.fog = new THREE.Fog(0x88aabb, 30, 400); // Neutral blue-ish fog
  }

  _setupLights() {
    const ambient = new THREE.AmbientLight(0xfff0dd, 1.8);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffaa00, 4.0);
    sun.position.set(60, 100, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.width  = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near   = 1;
    sun.shadow.camera.far    = 500;
    sun.shadow.camera.left   = -150;
    sun.shadow.camera.right  = 150;
    sun.shadow.camera.top    = 150;
    sun.shadow.camera.bottom = -150;
    sun.shadow.bias          = -0.001;
    sun.shadow.normalBias    = 0.05; // Prevents shadow acne on complex geometry
    this.scene.add(sun);
    this.sun = sun;

    // Sky hemisphere – peach top, grassy bottom
    const hemi = new THREE.HemisphereLight(0xffccaa, 0x4a7c10, 1.5);
    this.scene.add(hemi);

    // Soft fill from opposite of sun
    const fill = new THREE.DirectionalLight(0xaaccff, 0.8);
    fill.position.set(-40, 30, -30);
    this.scene.add(fill);
  }

  _setupGround() {
    // Return to solid grassy terrain for the village outpost
    const geo = new THREE.PlaneGeometry(1000, 1000);
    const mat = new THREE.MeshStandardMaterial({ 
      color: 0x4a7c10, 
      roughness: 0.9, 
      metalness: 0.0 
    });
    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    ground.name = 'Ground';
    ground.userData.isGround = true;
    this.scene.add(ground);
    this.ground = ground;
  }

  _setupGrid() {
    const grid = new THREE.GridHelper(500, 100, 0x3a600d, 0x4a7c10);
    grid.position.y = 0.02;
    grid.material.opacity = 0.15;
    grid.material.transparent = true;
    this.scene.add(grid);
  }

  get() {
    return this.scene;
  }
}
