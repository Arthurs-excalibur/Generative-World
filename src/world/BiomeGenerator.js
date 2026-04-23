import { createNoise2D } from 'simplex-noise';

export const BIOMES = {
    PLAINS: { name: 'plains', color: 0x6e9f45, heightMod: 0.1, treeDensity: 0.05, rockDensity: 0.02, buildingDensity: 0.001 },
    FOREST: { name: 'forest', color: 0x3d7336, heightMod: 0.3, treeDensity: 0.8, rockDensity: 0.05, buildingDensity: 0.005 },
    SPARSE: { name: 'sparse', color: 0x8b8b5a, heightMod: 0.6, treeDensity: 0.01, rockDensity: 0.1, buildingDensity: 0.0 }
};

export class BiomeGenerator {
    constructor(seed = Math.random()) {
        this.biomeNoise = createNoise2D(); // In a real system, seed this correctly
        this.scale = 0.002; // Very large scale for smooth sweeping biomes
    }

    getBiome(x, z) {
        // Returns a value between -1 and 1
        const n = this.biomeNoise(x * this.scale, z * this.scale);
        
        if (n < -0.3) {
            return BIOMES.SPARSE;
        } else if (n > 0.3) {
            return BIOMES.FOREST;
        } else {
            return BIOMES.PLAINS;
        }
    }
}
