// src/systems/controls.js
// First-Person Controls – custom PointerLock + WASD + Jump + Sprint

import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const WALK_SPEED  = 8;
const SPRINT_MULT = 2.2;
const JUMP_VEL    = 7;
const GRAVITY     = -18;
const EYE_HEIGHT  = 1.75;

export class ControlsSystem {
  constructor(camera, domElement, onLock, onUnlock, physics) {
    this.camera = camera;
    this.physics = physics; // Optional physics engine
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.keys = {};
    this.isLocked = false;
    this.onGround = true;
    this._jumpVy = 0;
    this._yPos = EYE_HEIGHT;

    // PointerLock – domElement should be document.body for Edge compatibility.
    // When PointerLockControls is given the <canvas> directly, Edge can blank
    // the canvas on lock because it shifts rendering focus away from the element.
    this.controls = new PointerLockControls(camera, domElement);
    
    // We optionally take a world manager to clamp height to terrain
    this.worldManager = null;

    this.controls.addEventListener('lock', () => {
      this.isLocked = true;
      this.velocity.set(0, 0, 0);
      onLock && onLock();
    });
    this.controls.addEventListener('unlock', () => {
      this.isLocked = false;
      onUnlock && onUnlock();
    });

    // Fallback: native pointerlockchange on document (Edge fires here too)
    document.addEventListener('pointerlockchange', () => {
      const locked = !!document.pointerLockElement;
      if (locked && !this.isLocked) {
        this.isLocked = true;
        onLock && onLock();
      } else if (!locked && this.isLocked) {
        this.isLocked = false;
        onUnlock && onUnlock();
      }
    });
    document.addEventListener('pointerlockerror', (e) => {
      console.warn('PointerLock error:', e);
      // Don't crash – user just stays unlocked
    });

    // Keyboard
    document.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      this.keys[e.key.toLowerCase()] = true; // Support both code and literal key
      
      // Prevent default for game keys so the page doesn't scroll
      const gameKeys = ['Space','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d',' '];
      if (gameKeys.includes(e.code) || gameKeys.includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    });
    document.addEventListener('keyup', (e) => { 
      this.keys[e.code] = false;
      this.keys[e.key.toLowerCase()] = false;
    });
  }

  lock() {
    try {
      this.controls.lock();
    } catch (err) {
      // Edge may throw SecurityError if called outside a user gesture context
      console.warn('PointerLock.lock() failed:', err.message);
    }
  }

  unlock() {
    try {
      this.controls.unlock();
    } catch (_) { /* ignore */ }
  }

  /**
   * @param {number} dt – delta time in seconds
   */
  update(dt) {
    if (!this.isLocked) return;

    // Movement fallback / raw walking
    const speed = WALK_SPEED * (this.keys['ShiftLeft'] || this.keys['ShiftRight'] ? SPRINT_MULT : 1);
    
    // Safely convert boolean keys to 0 or 1
    const w = (this.keys['KeyW'] || this.keys['ArrowUp'] || this.keys['w']) ? 1 : 0;
    const s = (this.keys['KeyS'] || this.keys['ArrowDown'] || this.keys['s']) ? 1 : 0;
    const d = (this.keys['KeyD'] || this.keys['ArrowRight'] || this.keys['d']) ? 1 : 0;
    const a = (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.keys['a']) ? 1 : 0;
    
    const fwd = w - s;
    const right = d - a;
    
    this.direction.set(right, 0, -fwd).normalize();

    if (fwd !== 0 || right !== 0) {
      this.controls.moveRight(this.direction.x * speed * dt);
      this.controls.moveForward(-this.direction.z * speed * dt);
    }

    // Dynamic height calculation
    let groundY = 0;
    if (this.worldManager) {
        groundY = this.worldManager.terrainGenerator.getHeight(this.camera.position.x, this.camera.position.z);
    }

    if ((this.keys['Space'] || this.keys[' ']) && this.onGround) {
      this._jumpVy = JUMP_VEL;
      this.onGround = false;
    }

    if (!this.onGround) {
      this._jumpVy += GRAVITY * dt;
      this.camera.position.y += this._jumpVy * dt;
    }

    // Ground Check
    if (this.camera.position.y <= groundY + EYE_HEIGHT) {
      this.camera.position.y = groundY + EYE_HEIGHT;
      this._jumpVy = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }
  }

  get isSprinting() {
    return (this.keys['ShiftLeft'] || this.keys['ShiftRight']) && this.isLocked;
  }
}
