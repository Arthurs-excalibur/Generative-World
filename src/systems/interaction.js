// src/systems/interaction.js
// Interaction System – raycasting, selection, drag-to-move in XZ plane

import * as THREE from 'three';

export class InteractionSystem {
  constructor(scene, camera, renderer, physics) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.physics = physics; // Optional physics system
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 60;

    this.selected = null;
    this._dragging = false;
    this._dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
    this._dragOffset = new THREE.Vector3();
    this._pointer = new THREE.Vector2();
    this._mouse = new THREE.Vector2();

    this._onClickBound  = this._onClick.bind(this);
    this._onMouseMoveBound = this._onMouseMove.bind(this);
    this._onMouseDownBound = this._onMouseDown.bind(this);
    this._onMouseUpBound   = this._onMouseUp.bind(this);

    renderer.domElement.addEventListener('click', this._onClickBound);
    renderer.domElement.addEventListener('mousemove', this._onMouseMoveBound);
    renderer.domElement.addEventListener('mousedown', this._onMouseDownBound);
    renderer.domElement.addEventListener('mouseup',   this._onMouseUpBound);

    this.onSelect   = null; // callback(object | null)
    this.onDeselect = null;

    // Crosshair element for hit feedback
    this._crosshair = document.getElementById('crosshair');
  }

  /** Interactable objects excluding ground/grid */
  _getTargets() {
    return this.scene.children.filter(o =>
      o.isMesh && !o.userData.isGround && o.name !== 'Grid'
    );
  }

  _setPointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this._pointer.set(
      ((e.clientX - rect.left) / rect.width)  * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
  }

  _onClick(e) {
    if (document.pointerLockElement) return; // in FPS mode, use crosshair

    this._setPointer(e);
    this.raycaster.setFromCamera(this._pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this._getTargets(), true);
    if (hits.length) {
      this._select(hits[0].object);
    } else {
      this._deselect();
    }
  }

  _onMouseDown(e) {
    if (!this.selected || !e.altKey) return;
    this._dragging = true;

    // Set drag plane at selected object height
    this._dragPlane.constant = -this.selected.position.y;
    this._setPointer(e);
    this.raycaster.setFromCamera(this._pointer, this.camera);
    const hit = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(this._dragPlane, hit);
    this._dragOffset.subVectors(this.selected.position, hit);
  }

  _onMouseMove(e) {
    if (!this._dragging || !this.selected) return;
    this._setPointer(e);
    this.raycaster.setFromCamera(this._pointer, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this._dragPlane, hit)) {
      const newPos = hit.add(this._dragOffset);
      this.selected.position.x = newPos.x;
      this.selected.position.z = newPos.z;
    }
  }

  _onMouseUp() { this._dragging = false; }

  _select(obj) {
    // Climb to top-level if child mesh
    let target = obj;
    while (target.parent && target.parent.type !== 'Scene') {
      target = target.parent;
    }
    if (this.selected === target) return;
    this._deselect();
    this.selected = target;

    // Highlight via emissive
    this.selected.traverse(child => {
      if (child.isMesh && child.material) {
        child.userData._prevEmissive = child.material.emissive?.getHex() ?? 0;
        child.material.emissive?.setHex(0x3d1a80);
        child.material.emissiveIntensity = 0.4;
      }
    });
    this.onSelect && this.onSelect(this.selected);
  }

  _deselect() {
    if (!this.selected) return;
    this.selected.traverse(child => {
      if (child.isMesh && child.material) {
        child.material.emissive?.setHex(child.userData._prevEmissive ?? 0);
        child.material.emissiveIntensity = 0;
      }
    });
    const prev = this.selected;
    this.selected = null;
    this.onDeselect && this.onDeselect(prev);
  }

  deleteSelected() {
    if (!this.selected) return;
    const toRemove = this.selected;
    
    if (this.physics) {
      this.physics.removeBody(toRemove);
    }
    
    this._deselect();
    this.scene.remove(toRemove);
    // Dispose geometry + material
    toRemove.traverse(child => {
      child.geometry?.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
        else child.material.dispose();
      }
    });
  }

  /** Crosshair-mode selection (called from keyboard shortcut E or click in FPS) */
  selectAtCenter() {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(this._getTargets(), true);
    if (hits.length) {
      this._select(hits[0].object);
    } else {
      this._deselect();
    }
  }

  /** Hover check – used to illuminate crosshair */
  checkHover() {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(this._getTargets(), true);
    if (this._crosshair) {
      if (hits.length) this._crosshair.classList.add('hit');
      else             this._crosshair.classList.remove('hit');
    }
    return hits.length > 0 ? hits[0].object : null;
  }

  dispose() {
    this.renderer.domElement.removeEventListener('click',     this._onClickBound);
    this.renderer.domElement.removeEventListener('mousemove', this._onMouseMoveBound);
    this.renderer.domElement.removeEventListener('mousedown', this._onMouseDownBound);
    this.renderer.domElement.removeEventListener('mouseup',   this._onMouseUpBound);
  }
}
