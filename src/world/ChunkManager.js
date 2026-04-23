import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class ChunkManager {
    constructor(scene, physics, terrainGenerator, vegetationSpawner, villageGenerator) {
        this.scene = scene;
        this.physics = physics;
        this.terrainGenerator = terrainGenerator;
        this.vegetationSpawner = vegetationSpawner;
        this.villageGenerator = villageGenerator;

        this.chunkSize = this.terrainGenerator.chunkSize;
        this.renderDistance = 3; // Reduced from 4 (81 chunks) to 3 (49 chunks) for FPS

        this.activeChunks = new Map(); // key `${cx},${cz}` -> { props[] }
    }

    _getChunkKey(cx, cz) {
        return `${Math.floor(cx)},${Math.floor(cz)}`;
    }

    reset() {
        for (const [key, chunkData] of this.activeChunks.entries()) {
            this.unloadChunk(key, chunkData);
        }
        this.activeChunks.clear();
    }

    update(playerPosition) {
        const currentChunkX = Math.floor(playerPosition.x / this.chunkSize);
        const currentChunkZ = Math.floor(playerPosition.z / this.chunkSize);

        const chunksToRender = new Set();
        
        // Find chunks that should exist
        for (let ix = -this.renderDistance; ix <= this.renderDistance; ix++) {
            for (let iz = -this.renderDistance; iz <= this.renderDistance; iz++) {
                // Spherical distance check for smooth radius
                if (ix*ix + iz*iz <= this.renderDistance*this.renderDistance) {
                    chunksToRender.add(this._getChunkKey(currentChunkX + ix, currentChunkZ + iz));
                }
            }
        }

        // Unload chunks out of range
        for (const [key, chunkData] of this.activeChunks.entries()) {
            if (!chunksToRender.has(key)) {
                this.unloadChunk(key, chunkData);
                this.activeChunks.delete(key);
            }
        }

        // Load new chunks incrementally
        // We will load a fixed number per frame to avoid freezing
        let loadedThisFrame = 0;
        const maxLoadsPerFrame = 2; // Throttle chunk creation to prevent stutter

        for (let ix = -this.renderDistance; ix <= this.renderDistance; ix++) {
            for (let iz = -this.renderDistance; iz <= this.renderDistance; iz++) {
                if (ix*ix + iz*iz <= this.renderDistance*this.renderDistance) {
                    const cx = currentChunkX + ix;
                    const cz = currentChunkZ + iz;
                    const key = this._getChunkKey(cx, cz);

                    if (!this.activeChunks.has(key) && loadedThisFrame < maxLoadsPerFrame) {
                        this.loadChunk(cx, cz, key);
                        loadedThisFrame++;
                    }
                }
            }
        }
    }

    loadChunk(cx, cz, key) {
        const items = [];

        // Generate Terrain Mesh
        const terrainMesh = this.terrainGenerator.generateChunkMesh(cx, cz);
        this.scene.add(terrainMesh);
        items.push(terrainMesh);

        if (this.physics) {
            // physics system takes the raw mesh. 
            const floorBox = new THREE.Mesh(new THREE.BoxGeometry(this.chunkSize, 2, this.chunkSize));
            floorBox.position.set(cx * this.chunkSize, -1, cz * this.chunkSize);
            // items.push(floorBox); // Logic to cleanup physics if it was in scene
        }

        // Generate Vegetation InstancedMeshes
        const vegetationMeshes = this.vegetationSpawner.generateForChunk(cx, cz, this.chunkSize);
        vegetationMeshes.forEach(m => {
            this.scene.add(m);
            items.push(m);
            // Disable shadows for grass/small items to save draw calls
            m.castShadow = false; 
            m.receiveShadow = true;
        });

        // Village generation
        if (this.villageGenerator) {
            const { meshes, villageItems } = this.villageGenerator.generateForChunk(cx, cz, this.chunkSize);
            meshes.forEach(m => {
                this.scene.add(m);
                items.push(m);
            });

            // Add physics collision for buildings
            if (this.physics) {
                villageItems.forEach(item => {
                    const coll = this.villageGenerator.getCollisionData(item.type);
                    if (coll) {
                        // Create a dummy mesh for the physics system to extract transform
                        const dummy = new THREE.Object3D();
                        dummy.position.set(item.x, item.finalHeight + coll.size[1], item.z);
                        dummy.rotation.y = item.rot;
                        
                        // Create physics body
                        const shape = new CANNON.Box(new CANNON.Vec3(coll.size[0], coll.size[1], coll.size[2]));
                        const body = new CANNON.Body({ mass: 0, shape });
                        body.position.set(dummy.position.x, dummy.position.y, dummy.position.z);
                        body.quaternion.setFromEuler(0, dummy.rotation.y, 0);
                        
                        this.physics.world.addBody(body);
                        // Store reference to body for manual cleanup since it's not a mesh body
                        if (!this.chunkPhysics) this.chunkPhysics = new Map();
                        if (!this.chunkPhysics.has(key)) this.chunkPhysics.set(key, []);
                        this.chunkPhysics.get(key).push(body);
                    }
                });
            }
        }

        this.activeChunks.set(key, { items });
    }

    unloadChunk(key, chunkData) {
        // Cleanup physics bodies
        if (this.chunkPhysics && this.chunkPhysics.has(key)) {
            const bodies = this.chunkPhysics.get(key);
            bodies.forEach(body => this.physics.world.removeBody(body));
            this.chunkPhysics.delete(key);
        }

        chunkData.items.forEach(item => {
            this.scene.remove(item);
            
            // CRITICAL: We only dispose of UNIQUE geometry (like the terrain mesh).
            // Do NOT dispose of shared geometries from the AssetManager!
            const isShared = item.isInstancedMesh || (item.userData && item.userData.isShared);
            
            if (!isShared) {
                if (item.geometry) item.geometry.dispose();
                if (item.material) {
                    if (Array.isArray(item.material)) {
                        item.material.forEach(m => m.dispose());
                    } else {
                        item.material.dispose();
                    }
                }
            }
        });
    }
}
