import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as fflate from 'fflate';

if (typeof window !== 'undefined') {
    window.fflate = fflate;
}

export class AssetManager {
    constructor() {
        this.gltfLoader = new GLTFLoader();
        this.fbxLoader = new FBXLoader();
        this.textureLoader = new THREE.TextureLoader();
        this.assets = {
            trees: [],
            rocks: [],
            buildings: [],
            props: [],
            textures: {}
        };
    }

    async loadAll(onProgress) {
        const texturePacks = [
            { name: 'grass_diff', url: '/grass_02_4k/grass_02_4k/grass_02_base_4k.png' },
            { name: 'grass_norm', url: '/grass_02_4k/grass_02_4k/grass_02_normal_gl_4k.png' },
            { name: 'grass_rough', url: '/grass_02_4k/grass_02_4k/grass_02_roughness_4k.png' },
            { name: 'path_diff', url: '/ground_tiles_21_4k/ground_tiles_21_4k/ground_tiles_21_baseColor_4k.png' },
            { name: 'path_norm', url: '/ground_tiles_21_4k/ground_tiles_21_4k/ground_tiles_21_normal_gl_4k.png' },
            { name: 'path_ao', url: '/ground_tiles_21_4k/ground_tiles_21_4k/ground_tiles_21_ambientOcclusion_4k.png' }
        ];

        const naturePath = '/Stylized%20Nature%20MegaKit[Standard]/glTF/';
        const modularPath = '/Medieval%20Village%20MegaKit[Standard]/glTF/';
        const medievalPath = '/Medieval%20Village%20Megapack%20Low%20Poly%20RG/FBX/';

        const packs = [
            // Nature
            { url: naturePath + 'CommonTree_1.gltf', category: 'trees' },
            { url: naturePath + 'Pine_1.gltf', category: 'trees' },
            { url: naturePath + 'Rock_Medium_1.gltf', category: 'rocks' },
            { url: naturePath + 'Grass_Common_Short.gltf', category: 'props' },

            // New Test Assets (Spawn Village)
            { url: '/Houses/2nd-windmill_of_x.glb', category: 'buildings' },
            { url: '/Houses/-x-_medieval-building-south-.glb', category: 'buildings' },
            { url: '/Houses/cozy_-x-_cottage-two.glb', category: 'buildings' },
            { url: '/Houses/stylized_houses__made_with_1_material_only.glb', category: 'buildings' },
            
            { url: '/Houses/barrel_and_wood_box.glb', category: 'props' },
            { url: '/Houses/stylized_fence.glb', category: 'props' },
            { url: '/Houses/lowpoly_flower_bushes.glb', category: 'props' },
            { url: '/Houses/stylized_bush.glb', category: 'props' },
        ];

        let loaded = 0;
        const total = packs.length + texturePacks.length;

        // Load Textures
        for (const t of texturePacks) {
            onProgress((loaded / total) * 100, 100, `Loading Texture: ${t.name}...`);
            try {
                const tex = await this.textureLoader.loadAsync(t.url);
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                tex.anisotropy = 16;
                this.assets.textures[t.name] = tex;
            } catch(e) {
                console.error(`❌ Texture Failure: ${t.url}`, e);
            }
            loaded++;
        }

        for (const pack of packs) {
            onProgress((loaded / total) * 100, 100, `Loading ${pack.url.split('/').pop()}...`);
            try {
                let obj;
                if (pack.type === 'fbx') {
                    obj = await this.fbxLoader.loadAsync(pack.url);
                    obj.scale.setScalar(0.015); // Clouds usually cm
                } else {
                    const gltf = await this.gltfLoader.loadAsync(pack.url);
                    obj = gltf.scene;
                }
                this._extractMeshes(obj, pack.category);
            } catch(e) {
                console.error(`❌ Asset Failure: ${pack.url}`, e);
            }
            loaded++;
        }
    }

    _extractMeshes(scene, category) {
        scene.updateMatrixWorld(true);
        const clone = scene.clone();
        
        clone.traverse(m => {
            if(m.isMesh) {
                m.castShadow = true;
                m.receiveShadow = true;
                if (m.material) {
                    m.material.side = THREE.FrontSide; // DoubleSide is expensive
                    m.material.alphaTest = 0.5;
                }
            }
        });
        
        this.assets[category].push(clone);
    }
}
