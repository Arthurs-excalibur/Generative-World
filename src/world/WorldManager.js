import * as THREE from 'three';
import { AssetManager } from './AssetManager.js';
import { BiomeGenerator } from './BiomeGenerator.js';
import { TerrainGenerator } from './TerrainGenerator.js';
import { VegetationSpawner } from './VegetationSpawner.js';
import { VillageGenerator } from './VillageGenerator.js';
import { ChunkManager } from './ChunkManager.js';

export class WorldManager {
    constructor(scene, camera, physics, onProgress) {
        this.scene = scene;
        this.camera = camera;
        this.physics = physics;
        this.onProgress = onProgress || (() => {});
        
        // Environment details
        this.scene.fog = new THREE.FogExp2(0xa0c4ff, 0.015); // soft fog to hide chunk popping
        
        this.assetManager = new AssetManager();
        this.biomeGenerator = new BiomeGenerator();
        this.terrainGenerator = new TerrainGenerator(this.biomeGenerator, this.assetManager);
        this.vegetationSpawner = new VegetationSpawner(this.assetManager, this.terrainGenerator, this.biomeGenerator);
        this.villageGenerator = new VillageGenerator(this.assetManager, this.terrainGenerator);
        this.chunkManager = new ChunkManager(this.scene, this.physics, this.terrainGenerator, this.vegetationSpawner, this.villageGenerator);
    }

    async init() {
        this.onProgress(0, 100, 'Initializing World Generator...');
        
        // Ensure lighting is set up effectively
        const amLight = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(amLight);
        
        await this.assetManager.loadAll(this.onProgress);
        
        // CRITICAL: Clear any placeholder chunks that loaded before assets were ready
        this.chunkManager.reset();
        
        this.onProgress(95, 100, 'Spawning initial chunks...');
        // Pre-warm the chunks explicitly around player
        this.chunkManager.update(this.camera.position);

        this.onProgress(100, 100, 'World Ready');
    }

    update(dt) {
        // Continuous chunk loading check
        this.chunkManager.update(this.camera.position);
    }
}
