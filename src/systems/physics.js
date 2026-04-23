// src/systems/physics.js
import * as CANNON from 'cannon-es';
import * as THREE from 'three';

export class PhysicsSystem {
  constructor(scene) {
    this.world = new CANNON.World();
    this.world.gravity.set(0, -18, 0); // Match core gravity
    this.scene = scene;
    
    // Bodies to update (ThreeMesh <-> CannonBody)
    this.bodies = [];
    
    // Default ground
    const groundBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
    });
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);
  }

  addBox(mesh, mass = 0) {
    const box = new THREE.Box3().setFromObject(mesh);
    const size = new THREE.Vector3();
    box.getSize(size);
    
    const shape = new CANNON.Box(new CANNON.Vec3(size.x / 2, size.y / 2, size.z / 2));
    const body = new CANNON.Body({ mass, shape });
    
    body.position.copy(mesh.position);
    body.quaternion.copy(mesh.quaternion);
    
    this.world.addBody(body);
    this.bodies.push({ mesh, body });
    return body;
  }

  addCylinder(mesh, mass = 0) {
    const box = new THREE.Box3().setFromObject(mesh);
    const size = new THREE.Vector3();
    box.getSize(size);
    
    const radius = Math.max(size.x, size.z) / 2;
    const height = size.y;
    
    const shape = new CANNON.Cylinder(radius, radius, height, 8);
    const body = new CANNON.Body({ mass, shape });
    
    body.position.copy(mesh.position);
    // Adjust for Cannon cylinder orientation if needed
    body.quaternion.copy(mesh.quaternion);
    
    this.world.addBody(body);
    this.bodies.push({ mesh, body });
    return body;
  }

  update(dt) {
    // Robust stepping: 60Hz internal step, with sub-stepping for delta times
    this.world.step(1 / 60, dt, 10);
    
    for (const { mesh, body } of this.bodies) {
      if (body.type !== CANNON.Body.STATIC) {
        mesh.position.copy(body.position);
        mesh.quaternion.copy(body.quaternion);
      }
    }
  }

  removeBody(mesh) {
    const index = this.bodies.findIndex(b => b.mesh === mesh);
    if (index !== -1) {
      this.world.removeBody(this.bodies[index].body);
      this.bodies.splice(index, 1);
    }
  }
}
