import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';

export class VegetationSpawner {
    constructor(assetManager, terrainGenerator, biomeGenerator) {
        this.assetManager = assetManager;
        this.terrainGenerator = terrainGenerator;
        this.biomeGenerator = biomeGenerator;
        
        // Use a fast seeded rng approximation for stable layouts without holding state
        this.scatterNoise = createNoise2D(); 
    }

    // Pseudorandom based on coordinates
    _seededRandom(x, z) {
        return (this.scatterNoise(x * 12.9898, z * 78.233) * 0.5) + 0.5;
    }

    generateForChunk(chunkX, chunkZ, chunkSize) {
        const chunkMeshes = [];
        
        const worldStartX = chunkX * chunkSize;
        const worldStartZ = chunkZ * chunkSize;
        
        const centerBiome = this.biomeGenerator.getBiome(worldStartX, worldStartZ);

        // Map items by category
        const spawnPlan = {
            trees: { density: centerBiome.treeDensity, count: 0, items: [] },
            rocks: { density: centerBiome.rockDensity, count: 0, items: [] },
            buildings: { density: centerBiome.buildingDensity, count: 0, items: [] },
            props: { density: centerBiome.buildingDensity * 12, count: 0, items: [] } // Scaled back from 45 for performance
        };

        // Pass 1: Determine positions
        const step = 4; // grid spacing to test for spawn
        for (let ix = -chunkSize/2; ix < chunkSize/2; ix += step) {
            for (let iz = -chunkSize/2; iz < chunkSize/2; iz += step) {
                const gx = worldStartX + ix;
                const gz = worldStartZ + iz;
                
                // Add jitter
                const jitterX = (this._seededRandom(gx, gz) - 0.5) * step;
                const jitterZ = (this._seededRandom(gz, gx) - 0.5) * step;
                const fx = gx + jitterX;
                const fz = gz + jitterZ;
                
                // Do not spawn vegetation in spawn village radius
                const distToCenter = Math.sqrt(fx * fx + fz * fz);
                if (distToCenter < 55) continue;

                const roll = this._seededRandom(fx, fz);
                
                let category = null;
                if (roll < spawnPlan.buildings.density) category = 'buildings';
                else if (roll < spawnPlan.buildings.density + spawnPlan.rocks.density) category = 'rocks';
                else if (roll < spawnPlan.buildings.density + spawnPlan.rocks.density + spawnPlan.trees.density) category = 'trees';
                else if (roll < spawnPlan.buildings.density + spawnPlan.rocks.density + spawnPlan.trees.density + spawnPlan.props.density) category = 'props';

                if (category && this.assetManager.assets[category].length > 0) {
                    const height = this.terrainGenerator.getHeight(fx, fz);
                    // Avoid spawning underwater etc if we had water
                    
                    const assetList = this.assetManager.assets[category];
                    // Pick a random asset from category
                    const typeIndex = Math.floor(this._seededRandom(fz, fx) * assetList.length);
                    
                    const rotationY = this._seededRandom(fx + 1, fz) * Math.PI * 2;
                    let scaleBase = 1.0;
                    if(category === 'trees') scaleBase = 0.8 + this._seededRandom(fx, fz)*0.7;
                    if(category === 'rocks') scaleBase = 0.5 + this._seededRandom(fx, fz)*2.0;

                    spawnPlan[category].items.push({
                        typeIndex,
                        x: fx,
                        y: height,
                        z: fz,
                        rotY: rotationY,
                        scale: scaleBase
                    });
                    spawnPlan[category].count++;
                }
            }
        }

        // Pass 2: Create InstancedMeshes per category/type
        // For simplicity, we create InstancedMesh for each unique model required in this chunk.
        Object.keys(spawnPlan).forEach(category => {
            const plan = spawnPlan[category];
            if (plan.count === 0) return;

            // Group by typeIndex
            const groups = {};
            plan.items.forEach(item => {
                if (!groups[item.typeIndex]) groups[item.typeIndex] = [];
                groups[item.typeIndex].push(item);
            });

            const assetList = this.assetManager.assets[category];
            for (const [typeStr, items] of Object.entries(groups)) {
                const model = assetList[parseInt(typeStr)];
                
                // An asset might be a Group with multiple meshes. 
                // InstancedMesh strictly requires a single Geometry + Material.
                // If model has multiple meshes, we extract them into separate InstancedMeshes.
                const meshes = [];
                model.traverse(c => {
                    if (c.isMesh) meshes.push(c);
                });

                const count = items.length;
                const dummy = new THREE.Object3D();

                meshes.forEach((srcMesh, mIdx) => {
                    const instMesh = new THREE.InstancedMesh(srcMesh.geometry, srcMesh.material, count);
                    instMesh.castShadow = true;
                    instMesh.receiveShadow = true;

                    items.forEach((item, iIdx) => {
                        dummy.position.set(item.x, item.y, item.z);
                        dummy.rotation.set(0, item.rotY, 0);
                        dummy.scale.setScalar(item.scale);
                        
                        // Apply the child mesh's local offset (relative to its parent group)
                        srcMesh.updateMatrixWorld(true);
                        // However, if the source is already extracted cleanly, this might not be needed.
                        
                        dummy.updateMatrix();
                        instMesh.setMatrixAt(iIdx, dummy.matrix);
                    });

                    instMesh.instanceMatrix.needsUpdate = true;
                    
                    // Wind Shader Injection
                    srcMesh.material.onBeforeCompile = (shader) => {
                        shader.uniforms.uTime = { value: 0 };
                        shader.vertexShader = `
                            uniform float uTime;
                            ${shader.vertexShader}
                        `.replace(
                            '#include <begin_vertex>',
                            `
                            #include <begin_vertex>
                            float wind = sin(uTime * 1.5 + position.y * 2.0 + position.x * 0.1) * (position.y * 0.05);
                            transformed.x += wind;
                            transformed.z += wind;
                            `
                        );
                        instMesh.onBeforeRender = () => {
                            shader.uniforms.uTime.value = performance.now() * 0.001;
                        };
                    };

                    chunkMeshes.push(instMesh);
                });
            }
        });

        return chunkMeshes;
    }
}
