import * as THREE from 'three';

export class VillageGenerator {
    constructor(assetManager, terrainGenerator) {
        this.assetManager = assetManager;
        this.terrainGenerator = terrainGenerator;

        this.villageRadius = 45;
        this.center = { x: 0, z: 0 };

        this.villageData = []; // { type, x, z, rot, variations }
        this.pathMeshesData = [];

        this._generateLayout();
        this._generatePaths();
    }

    _generateLayout() {
        // 1. Landmark at the end of the road
        this.villageData.push({ type: 'windmill', x: 0, z: -40, rot: 0 });

        // 2. Main Street (Residential)
        // Two rows of buildings facing a central path (z-axis)
        for (let i = 0; i < 6; i++) {
            const side = i % 2 === 0 ? 1 : -1;
            const z = i * -12 + 10;
            const x = 12 * side;

            // Alternating types
            const type = (i % 3 === 0) ? 'medieval' : (i % 3 === 1 ? 'cottage' : 'houses');
            const rot = (side === 1) ? -Math.PI / 2 : Math.PI / 2;

            this.villageData.push({ type, x, z, rot });

            // Scatter props near houses
            this.villageData.push({ type: 'fence', x: x + (side * -3), z: z + 5, rot: rot });
            this.villageData.push({ type: 'barrel', x: x + (side * -2), z: z - 2, rot: 0 });
            this.villageData.push({ type: 'bush', x: x + (side * -4), z: z + 2, rot: 0 });
        }

        // 3. Plaza Clutter
        const propTypes = ['flower', 'bush'];
        for (let i = 0; i < 15; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 5 + Math.random() * 20;
            const type = propTypes[i % propTypes.length];
            this.villageData.push({ type, x: Math.cos(angle) * dist, z: Math.sin(angle) * dist, rot: Math.random() * Math.PI * 2 });
        }
    }

    _generatePaths() {
        const step = 4;
        for (let i = -this.villageRadius; i <= this.villageRadius; i += step) {
            if (Math.abs(i) > 6) {
                this.pathMeshesData.push({ x: i, z: 0, w: step, h: 6 });
                this.pathMeshesData.push({ x: 0, z: i, w: 6, h: step });
            }
        }
        this.pathMeshesData.push({ x: 0, z: 0, w: 18, h: 18 });
    }

    // New Instancing-aware logic
    _collectBuildingInstances(type, transform, pieceMap) {
        const assets = this.assetManager.assets;
        if (assets.walls.length === 0) return;

        const wall = assets.walls[0];
        const wallWin = assets.walls[1] || wall;
        const wallDoor = assets.walls[2] || wall;
        const roof = assets.roofs[0];
        const door = assets.doors[0];
        const shutter = assets.windows[3];
        const chimney = assets.props[2];

        const add = (asset, x, y, z, rotY, scale = 1.0) => {
            if (!asset) return;
            const matrix = new THREE.Matrix4().compose(
                new THREE.Vector3(x, y, z),
                new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
                new THREE.Vector3(scale, scale, scale)
            );
            const worldMatrix = transform.clone().multiply(matrix);
            this._registerPiece(pieceMap, asset, worldMatrix);
        };

        if (type === 'house_small') {
            add(wallDoor, 0, 0, 2.3, 0);
            add(wall, 2.3, 0, 0, Math.PI / 2);
            add(wall, 0, 0, -2.3, Math.PI);
            add(wallWin, -2.3, 0, 0, -Math.PI / 2);
            if (door) add(door, 0, 0, 2.3, 0);
            if (shutter) add(shutter, -2.3, 1, 0, -Math.PI / 2);
            if (roof) add(roof, 0, 2.5, 0, 0, 1.2);
            if (chimney) add(chimney, 1.5, 2.5, -1, 0);
        }
        else if (type === 'house_large') {
            add(wallDoor, -1.2, 0, 2.3, 0);
            add(wallWin, 1.2, 0, 2.3, 0);
            add(wall, 2.4, 0, 0, Math.PI / 2);
            add(wall, -2.4, 0, 0, -Math.PI / 2);
            add(wall, -1.2, 0, -2.3, Math.PI);
            add(wall, 1.2, 0, -2.3, Math.PI);
            const roofLarge = assets.roofs[1] || roof;
            if (roofLarge) add(roofLarge, 0, 2.5, 0, 0, 1.3);
            if (door) add(door, -1.2, 0, 2.3, 0);
            if (shutter) add(shutter, 1.2, 1, 2.3, 0);
            if (chimney) add(chimney, 2, 2.5, 0, 0);
        }
        else if (type === 'tower') {
            const roofTower = assets.roofs[2] || roof;
            for (let i = 0; i < 4; i++) {
                const r = i * Math.PI / 2;
                add(wall, Math.cos(r) * 2, 0, Math.sin(r) * 2, -r + Math.PI / 2);
                add(wall, Math.cos(r) * 2, 2.5, Math.sin(r) * 2, -r + Math.PI / 2);
            }
            if (roofTower) add(roofTower, 0, 5, 0, 0, 1.5);
        }
    }

    _registerPiece(pieceMap, asset, matrix) {
        asset.traverse(child => {
            if (child.isMesh) {
                const key = child.geometry.uuid + '_' + child.material.uuid;
                if (!pieceMap[key]) {
                    pieceMap[key] = {
                        geometry: child.geometry,
                        material: child.material,
                        matrices: []
                    };
                }
                const m = matrix.clone().multiply(child.matrixWorld);
                pieceMap[key].matrices.push(m);
            }
        });
    }

    getCollisionData(type) {
        // Approximate physics boxes [halfWidth, halfHeight, halfDepth]
        switch (type) {
            case 'windmill': return { size: [4, 7, 4], scale: 10.0 };
            case 'medieval': return { size: [3, 2.5, 2.5], scale: 0.5 };
            case 'cottage': return { size: [2, 1.5, 3], scale: 0.5 };
            case 'houses': return { size: [5, 4, 5], scale: 1.0 };
            case 'fence': return { size: [0.5, 0.5, 0.1], scale: 0.15 };
            case 'barrel': return { size: [0.4, 0.4, 0.4], scale: 0.8 };
            default: return null;
        }
    }

    generateForChunk(chunkX, chunkZ, chunkSize) {
        const chunkMeshes = [];
        const worldStartX = chunkX * chunkSize;
        const worldStartZ = chunkZ * chunkSize;
        const worldEndX = worldStartX + chunkSize;
        const worldEndZ = worldStartZ + chunkSize;

        const inChunk = (it) => it.x >= worldStartX && it.x < worldEndX && it.z >= worldStartZ && it.z < worldEndZ;

        const pieceMap = {};
        const chunkItems = this.villageData.filter(inChunk);

        chunkItems.forEach(item => {
            const h = this.terrainGenerator.getHeight(item.x, item.z);
            let finalScale = 1;

            let asset = null;
            const b = this.assetManager.assets.buildings;
            const p = this.assetManager.assets.props;

            switch (item.type) {
                case 'windmill': asset = b[0]; finalScale = 10.0; break;
                case 'medieval': asset = b[1]; finalScale = 0.5; break;
                case 'cottage': asset = b[2]; finalScale = 8.0; break;
                case 'houses': asset = b[3]; finalScale = 1.0; break;

                case 'barrel': asset = p[1]; finalScale = 0.8; break;
                case 'fence': asset = p[2]; finalScale = 0.15; break;
                case 'flower': asset = p[3]; finalScale = 0.05; break;
                case 'bush': asset = p[4]; finalScale = 0.1; break;
            }

            if (asset) {
                const yOffset = (item.type === 'windmill') ? 10.0 : 0;
                const matrix = new THREE.Matrix4().compose(
                    new THREE.Vector3(item.x, h + yOffset, item.z),
                    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, item.rot, 0)),
                    new THREE.Vector3(finalScale, finalScale, finalScale)
                );
                this._registerPiece(pieceMap, asset, matrix);
                item.finalHeight = h + yOffset;
                item.finalScale = finalScale;
            }
        });

        for (const key in pieceMap) {
            const data = pieceMap[key];
            const instMesh = new THREE.InstancedMesh(data.geometry, data.material, data.matrices.length);
            instMesh.castShadow = true;
            instMesh.receiveShadow = true;
            data.matrices.forEach((m, i) => instMesh.setMatrixAt(i, m));
            instMesh.instanceMatrix.needsUpdate = true;
            chunkMeshes.push(instMesh);
        }

        return { meshes: chunkMeshes, villageItems: chunkItems };
    }
}
