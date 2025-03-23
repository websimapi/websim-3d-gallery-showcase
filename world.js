import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { CONFIG } from './config.js';

export class WorldManager {
    constructor(app) {
        this.app = app;
        this.scene = app.scene;
        this.camera = app.camera;
        this.chunks = {};
        this.noise = new SimplexNoise();
        this.loadedChunks = new Set();
        this.currentChunk = null;
    }
    
    async initialize() {
        // Set scene environment
        this.scene.background = new THREE.Color(0x87ceeb);
        this.scene.fog = new THREE.FogExp2(0x87ceeb, 0.002);
        
        // Add ambient light
        const ambientLight = new THREE.AmbientLight(0xffffff, CONFIG.GALLERY_AMBIENT_LIGHT);
        this.scene.add(ambientLight);
        
        // Add directional light (sun)
        const directionalLight = new THREE.DirectionalLight(0xffffff, CONFIG.GALLERY_DIRECTIONAL_LIGHT);
        directionalLight.position.set(100, 100, 50);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = CONFIG.SHADOW_RESOLUTION;
        directionalLight.shadow.mapSize.height = CONFIG.SHADOW_RESOLUTION;
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = CONFIG.SHADOW_DISTANCE;
        directionalLight.shadow.camera.left = -50;
        directionalLight.shadow.camera.right = 50;
        directionalLight.shadow.camera.top = 50;
        directionalLight.shadow.camera.bottom = -50;
        this.scene.add(directionalLight);
        
        // Add gallery area
        this.createGallery();
        
        // Load initial chunks
        await this.loadChunksAroundPosition(new THREE.Vector3(0, 0, 0));
        
        // Load saved objects from server
        await this.loadSavedObjects();
    }
    
    createGallery() {
        // Create gallery floor
        const floorGeometry = new THREE.PlaneGeometry(CONFIG.GALLERY_SIZE, CONFIG.GALLERY_SIZE);
        const floorMaterial = new THREE.MeshStandardMaterial({ 
            color: 0xeeeeee,
            roughness: 0.1,
            metalness: 0.1
        });
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = 0;
        floor.receiveShadow = true;
        this.scene.add(floor);
        
        // Create showcase pedestals in a circle
        const pedestalCount = 8;
        const radius = CONFIG.GALLERY_SIZE / 4;
        
        for (let i = 0; i < pedestalCount; i++) {
            const angle = (i / pedestalCount) * Math.PI * 2;
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;
            
            this.createPedestal(new THREE.Vector3(x, 0, z));
        }
        
        // Add center pedestal for main showcase
        this.createPedestal(new THREE.Vector3(0, 0, 0), 2);
        
        // Add gallery walls
        const wallHeight = 8;
        const wallMaterial = new THREE.MeshStandardMaterial({ 
            color: 0xdddddd,
            roughness: 0.5,
            metalness: 0.1
        });
        
        // Create four walls
        const size = CONFIG.GALLERY_SIZE / 2;
        const wallGeometry = new THREE.BoxGeometry(CONFIG.GALLERY_SIZE, wallHeight, 1);
        
        // North wall
        const northWall = new THREE.Mesh(wallGeometry, wallMaterial);
        northWall.position.set(0, wallHeight / 2, -size);
        northWall.receiveShadow = true;
        northWall.castShadow = true;
        this.scene.add(northWall);
        
        // South wall
        const southWall = new THREE.Mesh(wallGeometry, wallMaterial);
        southWall.position.set(0, wallHeight / 2, size);
        southWall.receiveShadow = true;
        southWall.castShadow = true;
        this.scene.add(southWall);
        
        // East wall
        const eastWallGeometry = new THREE.BoxGeometry(1, wallHeight, CONFIG.GALLERY_SIZE);
        const eastWall = new THREE.Mesh(eastWallGeometry, wallMaterial);
        eastWall.position.set(size, wallHeight / 2, 0);
        eastWall.receiveShadow = true;
        eastWall.castShadow = true;
        this.scene.add(eastWall);
        
        // West wall
        const westWall = new THREE.Mesh(eastWallGeometry, wallMaterial);
        westWall.position.set(-size, wallHeight / 2, 0);
        westWall.receiveShadow = true;
        westWall.castShadow = true;
        this.scene.add(westWall);
        
        // Add gallery name sign
        const textGeometry = new THREE.PlaneGeometry(20, 2);
        const textTexture = this.createTextTexture('3D Model Showcase Gallery', 128, 'white', 'black');
        const textMaterial = new THREE.MeshBasicMaterial({ 
            map: textTexture,
            transparent: true
        });
        const nameSign = new THREE.Mesh(textGeometry, textMaterial);
        nameSign.position.set(0, wallHeight - 2, -size + 0.6);
        nameSign.rotation.y = Math.PI;
        this.scene.add(nameSign);
    }
    
    createPedestal(position, scale = 1) {
        // Base
        const baseGeometry = new THREE.CylinderGeometry(1.2 * scale, 1.5 * scale, 0.3 * scale, 32);
        const baseMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x333333,
            roughness: 0.5,
            metalness: 0.5
        });
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.position.copy(position);
        base.position.y = 0.15 * scale;
        base.castShadow = true;
        base.receiveShadow = true;
        this.scene.add(base);
        
        // Column
        const columnGeometry = new THREE.CylinderGeometry(0.8 * scale, 1 * scale, 1 * scale, 32);
        const columnMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x666666,
            roughness: 0.3,
            metalness: 0.7
        });
        const column = new THREE.Mesh(columnGeometry, columnMaterial);
        column.position.copy(position);
        column.position.y = 0.8 * scale;
        column.castShadow = true;
        column.receiveShadow = true;
        this.scene.add(column);
        
        // Top
        const topGeometry = new THREE.CylinderGeometry(1 * scale, 0.8 * scale, 0.2 * scale, 32);
        const topMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x333333,
            roughness: 0.5,
            metalness: 0.5
        });
        const top = new THREE.Mesh(topGeometry, topMaterial);
        top.position.copy(position);
        top.position.y = 1.4 * scale;
        top.castShadow = true;
        top.receiveShadow = true;
        this.scene.add(top);
        
        // Showcase area (rotating platform)
        const showcaseGeometry = new THREE.CylinderGeometry(0.7 * scale, 0.7 * scale, 0.1 * scale, 32);
        const showcaseMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x222222,
            roughness: 0.1,
            metalness: 0.9,
            emissive: 0x111111
        });
        const showcase = new THREE.Mesh(showcaseGeometry, showcaseMaterial);
        showcase.position.copy(position);
        showcase.position.y = 1.55 * scale;
        showcase.castShadow = true;
        showcase.receiveShadow = true;
        showcase.userData.isShowcasePlatform = true;
        showcase.userData.rotationSpeed = CONFIG.SHOWCASE_ROTATION_SPEED;
        this.scene.add(showcase);
        
        return { base, column, top, showcase };
    }
    
    createTextTexture(text, size = 128, textColor = 'white', backgroundColor = 'rgba(0,0,0,0)') {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = size * 10;
        canvas.height = size;
        
        // Background
        context.fillStyle = backgroundColor;
        context.fillRect(0, 0, canvas.width, canvas.height);
        
        // Text
        context.font = `bold ${size/2}px Arial`;
        context.fillStyle = textColor;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(text, canvas.width / 2, canvas.height / 2);
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }
    
    async loadChunksAroundPosition(position) {
        const chunkX = Math.floor(position.x / CONFIG.CHUNK_SIZE);
        const chunkZ = Math.floor(position.z / CONFIG.CHUNK_SIZE);
        
        if (this.currentChunk && this.currentChunk.x === chunkX && this.currentChunk.z === chunkZ) {
            return; // Still in the same chunk, no need to load new chunks
        }
        
        this.currentChunk = { x: chunkX, z: chunkZ };
        
        const radius = Math.floor(Math.sqrt(CONFIG.MAX_VISIBLE_CHUNKS) / 2);
        const chunksToLoad = new Set();
        const promises = [];
        
        // Determine which chunks should be loaded
        for (let x = chunkX - radius; x <= chunkX + radius; x++) {
            for (let z = chunkZ - radius; z <= chunkZ + radius; z++) {
                const chunkId = `${x},${z}`;
                chunksToLoad.add(chunkId);
                
                if (!this.loadedChunks.has(chunkId)) {
                    promises.push(this.loadChunk(x, z));
                    this.loadedChunks.add(chunkId);
                }
            }
        }
        
        // Unload chunks that are too far away
        for (const chunkId of this.loadedChunks) {
            if (!chunksToLoad.has(chunkId)) {
                this.unloadChunk(chunkId);
                this.loadedChunks.delete(chunkId);
            }
        }
        
        await Promise.all(promises);
    }
    
    async loadChunk(x, z) {
        const chunkId = `${x},${z}`;
        
        // Check if chunk is already loaded
        if (this.chunks[chunkId]) return;
        
        // Generate chunk terrain
        const chunk = this.generateChunkTerrain(x, z);
        this.chunks[chunkId] = chunk;
        
        // Get objects in this chunk from server
        await this.loadChunkObjects(x, z);
        
        return chunk;
    }
    
    unloadChunk(chunkId) {
        if (!this.chunks[chunkId]) return;
        
        // Remove chunk geometry from scene
        const chunk = this.chunks[chunkId];
        this.scene.remove(chunk.mesh);
        
        // Clean up geometry and material
        chunk.geometry.dispose();
        chunk.material.dispose();
        
        // Remove chunk from chunks object
        delete this.chunks[chunkId];
    }
    
    generateChunkTerrain(chunkX, chunkZ) {
        // Create a flat terrain for the procedural world
        const size = CONFIG.CHUNK_SIZE;
        const geometry = new THREE.PlaneGeometry(size, size, 16, 16);
        
        // Apply noise to the vertices for natural terrain
        const vertices = geometry.attributes.position.array;
        for (let i = 0; i < vertices.length; i += 3) {
            const x = vertices[i] + chunkX * size;
            const z = vertices[i + 2] + chunkZ * size;
            
            // Skip terrain modification if we're in the gallery area
            const distanceFromGallery = Math.sqrt(x * x + z * z);
            if (distanceFromGallery < CONFIG.GALLERY_SIZE / 2) {
                vertices[i + 1] = 0; // Keep gallery area flat
                continue;
            }
            
            // Apply simplex noise for natural-looking terrain
            const frequency = CONFIG.TERRAIN_FREQUENCY;
            const amplitude = CONFIG.TERRAIN_AMPLITUDE;
            vertices[i + 1] = this.noise.noise(x * frequency, z * frequency) * amplitude;
        }
        
        // Update the geometry
        geometry.attributes.position.needsUpdate = true;
        geometry.computeVertexNormals();
        
        // Create materials for the terrain
        const material = new THREE.MeshStandardMaterial({
            color: 0x55aa55,
            roughness: 0.8,
            metalness: 0.1,
            flatShading: false
        });
        
        // Create the terrain mesh
        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(chunkX * size + size / 2, 0, chunkZ * size + size / 2);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        
        // Add some random vegetation and rocks if outside gallery area
        if (Math.sqrt(Math.pow(chunkX * size, 2) + Math.pow(chunkZ * size, 2)) > CONFIG.GALLERY_SIZE / 2) {
            this.addChunkDetails(chunkX, chunkZ);
        }
        
        return {
            x: chunkX,
            z: chunkZ,
            mesh,
            geometry,
            material
        };
    }
    
    addChunkDetails(chunkX, chunkZ) {
        const size = CONFIG.CHUNK_SIZE;
        const treesCount = Math.floor(Math.random() * 5) + 2;
        const rocksCount = Math.floor(Math.random() * 8) + 3;
        
        // Add trees
        for (let i = 0; i < treesCount; i++) {
            const x = chunkX * size + Math.random() * size;
            const z = chunkZ * size + Math.random() * size;
            const distanceFromGallery = Math.sqrt(x * x + z * z);
            
            if (distanceFromGallery > CONFIG.GALLERY_SIZE / 2) {
                const y = this.getTerrainHeight(x, z);
                this.createTree(new THREE.Vector3(x, y, z));
            }
        }
        
        // Add rocks
        for (let i = 0; i < rocksCount; i++) {
            const x = chunkX * size + Math.random() * size;
            const z = chunkZ * size + Math.random() * size;
            const distanceFromGallery = Math.sqrt(x * x + z * z);
            
            if (distanceFromGallery > CONFIG.GALLERY_SIZE / 2) {
                const y = this.getTerrainHeight(x, z);
                this.createRock(new THREE.Vector3(x, y, z));
            }
        }
    }
    
    createTree(position) {
        // Create simple tree (trunk + foliage)
        const trunkGeometry = new THREE.CylinderGeometry(0.2, 0.3, 1.5, 8);
        const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
        const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
        trunk.position.copy(position);
        trunk.position.y += 0.75;
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        this.scene.add(trunk);
        
        // Tree foliage
        const foliageGeometry = new THREE.ConeGeometry(1, 2, 8);
        const foliageMaterial = new THREE.MeshStandardMaterial({ color: 0x2e8b57 });
        const foliage = new THREE.Mesh(foliageGeometry, foliageMaterial);
        foliage.position.copy(position);
        foliage.position.y += 2.5;
        foliage.castShadow = true;
        this.scene.add(foliage);
        
        return { trunk, foliage };
    }
    
    createRock(position) {
        // Create a random rock shape
        const rockSize = Math.random() * 0.5 + 0.2;
        const rockGeometry = new THREE.DodecahedronGeometry(rockSize, 0);
        
        // Randomize the vertices a bit for more natural shape
        const vertices = rockGeometry.attributes.position.array;
        for (let i = 0; i < vertices.length; i += 3) {
            vertices[i] += (Math.random() - 0.5) * 0.1;
            vertices[i + 1] += (Math.random() - 0.5) * 0.1;
            vertices[i + 2] += (Math.random() - 0.5) * 0.1;
        }
        rockGeometry.attributes.position.needsUpdate = true;
        rockGeometry.computeVertexNormals();
        
        const rockMaterial = new THREE.MeshStandardMaterial({
            color: 0x888888,
            roughness: 0.9,
            metalness: 0.1
        });
        
        const rock = new THREE.Mesh(rockGeometry, rockMaterial);
        rock.position.copy(position);
        rock.position.y += rockSize / 2;
        rock.castShadow = true;
        rock.receiveShadow = true;
        
        // Random rotation
        rock.rotation.set(
            Math.random() * Math.PI,
            Math.random() * Math.PI,
            Math.random() * Math.PI
        );
        
        this.scene.add(rock);
        return rock;
    }
    
    getTerrainHeight(x, z) {
        // Calculate height at any point using the same noise function used for terrain generation
        const distanceFromGallery = Math.sqrt(x * x + z * z);
        if (distanceFromGallery < CONFIG.GALLERY_SIZE / 2) {
            return 0; // Return zero for gallery area
        }
        
        const frequency = CONFIG.TERRAIN_FREQUENCY;
        const amplitude = CONFIG.TERRAIN_AMPLITUDE;
        return this.noise.noise(x * frequency, z * frequency) * amplitude;
    }
    
    async loadChunkObjects(chunkX, chunkZ) {
        // Load objects that belong to this chunk from server
        const chunkMinX = chunkX * CONFIG.CHUNK_SIZE;
        const chunkMaxX = (chunkX + 1) * CONFIG.CHUNK_SIZE;
        const chunkMinZ = chunkZ * CONFIG.CHUNK_SIZE;
        const chunkMaxZ = (chunkZ + 1) * CONFIG.CHUNK_SIZE;
        
        try {
            // Use network manager to fetch objects in this chunk's bounds
            const objects = await this.app.networkManager.getObjectsInBounds(
                chunkMinX, chunkMaxX, chunkMinZ, chunkMaxZ
            );
            
            // Instantiate the objects in the scene
            for (const objectData of objects) {
                this.instantiateObject(objectData);
            }
        } catch (error) {
            console.error('Error loading chunk objects:', error);
        }
    }
    
    async loadSavedObjects() {
        try {
            // Load all objects from server
            const objects = await this.app.networkManager.getAllObjects();
            
            // Instantiate the objects in the scene
            for (const objectData of objects) {
                this.instantiateObject(objectData);
            }
        } catch (error) {
            console.error('Error loading saved objects:', error);
        }
    }
    
    instantiateObject(objectData) {
        // Skip if object already exists
        if (this.app.objects[objectData.id]) return;
        
        const { id, type, position, rotation, scale, options } = objectData;
        
        // Create object based on type
        let object;
        
        switch (type) {
            case 'cube':
            case 'sphere':
            case 'cylinder':
            case 'custom':
                // Create basic shapes using the app's createObject function
                object = this.app.createObject(type, {
                    position: new THREE.Vector3(position[0], position[1], position[2]),
                    color: options?.color || '#ff0000'
                });
                break;
                
            default:
                console.warn(`Unknown object type: ${type}`);
                return;
        }
        
        // Apply rotation and scale if they exist
        if (rotation) {
            object.rotation.set(rotation[0], rotation[1], rotation[2]);
        }
        
        if (scale) {
            object.scale.set(scale[0], scale[1], scale[2]);
        }
        
        // Store for reference
        this.app.objects[id] = object;
    }
    
    update(delta) {
        // Update chunk loading based on player position
        if (this.app.playerController && this.app.playerController.controls) {
            const playerPosition = this.app.playerController.getPosition();
            this.loadChunksAroundPosition(playerPosition);
        }
        
        // Rotate showcase platforms
        this.scene.traverse((object) => {
            if (object.userData.isShowcasePlatform) {
                object.rotation.y += object.userData.rotationSpeed;
            }
        });
    }
}

