import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';

export class TerrainGenerator {
    constructor(biomeGenerator, assetManager) {
        this.biomeGenerator = biomeGenerator;
        this.assetManager = assetManager;
        this.heightNoise = createNoise2D(); 
        this.detailNoise = createNoise2D(); 
        this.chunkSize = 32;
        this.resolution = 32; // Higher resolution for textures
        
        this.spawnRadius = 40;
        this.spawnBlend = 25; 
    }

    // Calculates the exact height at global (x, z)
    getHeight(x, z) {
        const dist = Math.sqrt(x*x + z*z);
        
        // Pure flat area for spawn village
        if (dist < this.spawnRadius) return 0;

        const biome = this.biomeGenerator.getBiome(x, z);
        
        let height = this.heightNoise(x * 0.015, z * 0.015) * 8;
        height += this.heightNoise(x * 0.005, z * 0.005) * 30 * biome.heightMod;
        height += this.detailNoise(x * 0.1, z * 0.1) * 1.5;
        
        // Blend spawn zone into procedural terrain
        if (dist < this.spawnRadius + this.spawnBlend) {
            const t = (dist - this.spawnRadius) / this.spawnBlend;
            // Smoothstep curve for seamless blending
            const smooth = t * t * (3 - 2 * t);
            return height * smooth;
        }

        return height;
    }

    generateChunkMesh(chunkX, chunkZ) {
        const size = this.chunkSize;
        const res = this.resolution;
        
        const geometry = new THREE.PlaneGeometry(size, size, res, res);
        geometry.rotateX(-Math.PI / 2);
        
        const pos = geometry.attributes.position;
        const worldStartX = chunkX * size;
        const worldStartZ = chunkZ * size;

        for (let i = 0; i < pos.count; i++) {
            const gx = pos.getX(i) + worldStartX;
            const gz = pos.getZ(i) + worldStartZ;
            pos.setY(i, this.getHeight(gx, gz));
        }
        
        geometry.computeVertexNormals();

        const tex = this.assetManager.assets.textures;
        const mat = new THREE.MeshStandardMaterial({
            map: tex.grass_diff || null,
            normalMap: tex.grass_norm || null,
            roughnessMap: tex.grass_rough || null,
            metalness: 0.1,
            roughness: 0.8
        });

        // Tiling logic is now shifted to the shader to avoid texture property fighting
        mat.onBeforeCompile = (shader) => {
            shader.uniforms.pathMap = { value: tex.path_diff || null };
            shader.uniforms.pathNorm = { value: tex.path_norm || null };
            shader.uniforms.spawnRad = { value: this.spawnRadius };

            shader.vertexShader = `
                varying vec2 vWorldPos;
                ${shader.vertexShader}
            `.replace(
                '#include <worldpos_vertex>',
                `
                #include <worldpos_vertex>
                vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xz;
                `
            );

            shader.fragmentShader = `
                uniform sampler2D pathMap;
                uniform sampler2D pathNorm;
                uniform float spawnRad;
                varying vec2 vWorldPos;
                ${shader.fragmentShader}
            `.replace(
                '#include <map_fragment>',
                `
                // Custom World-Space Tiling Logic
                float grassTile = 0.1; // 10 units per tile
                float pathTile = 0.2;  // 5 units per tile
                
                vec4 grassColor = texture2D(map, vWorldPos * grassTile);
                vec4 pathColor  = texture2D(pathMap, vWorldPos * pathTile);
                
                float dist = length(vWorldPos);
                float blend = smoothstep(spawnRad, spawnRad * 0.7, dist);
                
                diffuseColor = mix(grassColor, pathColor, blend);
                `
            );
        };
        
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.position.set(worldStartX, 0, worldStartZ);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        
        return mesh;
    }
}
