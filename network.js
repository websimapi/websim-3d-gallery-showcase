import { CONFIG } from './config.js';

export class NetworkManager {
    constructor(app) {
        this.app = app;
        this.room = null;
        this.playerEntities = {};
        this.lastPresenceUpdate = 0;
    }
    
    async initialize() {
        // Create WebsimSocket room
        this.room = new WebsimSocket();
        
        // Wait for connection to be established
        await this.room.initialize();
        
        console.log('Connected to network with client ID:', this.room.clientId);
        
        // Initialize multiplayer data structures
        this.initializeRoomState();
        
        // Set up event handlers
        this.setupEventHandlers();
        
        // Set up presence update request handler for player interactions
        this.setupPresenceUpdateRequestHandler();
        
        return this.room;
    }
    
    initializeRoomState() {
        // Initialize shared room state with defaults if it doesn't exist
        if (!this.room.roomState.initialized) {
            this.room.updateRoomState({
                initialized: true,
                objectPositions: {},
                currentMusic: null,
                galleryInfo: {
                    name: '3D Showcase Gallery',
                    createdAt: new Date().toISOString()
                }
            });
        }
    }
    
    setupEventHandlers() {
        // Subscribe to presence updates (other players)
        this.room.subscribePresence((presence) => {
            this.handlePresenceUpdate(presence);
        });
        
        // Subscribe to room state updates
        this.room.subscribeRoomState((roomState) => {
            this.handleRoomStateUpdate(roomState);
        });
        
        // Setup chat message handling
        this.room.onmessage = (event) => {
            const data = event.data;
            
            switch (data.type) {
                case 'chat':
                    this.app.uiManager.addChatMessage(data.username, data.message);
                    break;
                    
                case 'modelCreated':
                    this.app.uiManager.showMessage(`${data.username} created a new ${data.modelType} model`);
                    break;
                    
                case 'playMusic':
                    if (this.app.audioManager) {
                        this.app.audioManager.playNetworkMusic(data.musicUrl, data.musicName);
                    }
                    break;
                    
                case 'stopMusic':
                    if (this.app.audioManager) {
                        this.app.audioManager.stopMusic();
                    }
                    break;
            }
        };
    }
    
    setupPresenceUpdateRequestHandler() {
        this.room.subscribePresenceUpdateRequests((updateRequest, fromClientId) => {
            // Handle requests from other players to update our presence
            const clientPresence = this.room.presence[this.room.clientId] || {};
            
            if (updateRequest.type === 'interact') {
                // Handle interaction request from another player
                console.log(`Interaction request from ${fromClientId}:`, updateRequest);
                
                // Example: Updating your presence in response to interaction
                this.room.updatePresence({
                    ...clientPresence,
                    lastInteraction: {
                        type: updateRequest.interactionType,
                        fromClient: fromClientId,
                        timestamp: Date.now()
                    }
                });
            }
        });
    }
    
    handlePresenceUpdate(presence) {
        // Create or update player entities for each connected player
        for (const clientId in presence) {
            // Skip ourselves
            if (clientId === this.room.clientId) continue;
            
            const playerData = presence[clientId];
            if (!playerData) continue;
            
            // If player has position data, create or update their visual representation
            if (playerData.position) {
                if (!this.playerEntities[clientId]) {
                    this.createPlayerEntity(clientId, playerData);
                } else {
                    this.updatePlayerEntity(clientId, playerData);
                }
            }
        }
        
        // Remove entities for disconnected players
        for (const clientId in this.playerEntities) {
            if (!presence[clientId]) {
                this.removePlayerEntity(clientId);
            }
        }
    }
    
    handleRoomStateUpdate(roomState) {
        // Handle updates to object positions
        if (roomState.objectPositions) {
            for (const objectId in roomState.objectPositions) {
                const objectData = roomState.objectPositions[objectId];
                
                // Object was removed
                if (objectData === null && this.app.objects[objectId]) {
                    this.app.scene.remove(this.app.objects[objectId]);
                    delete this.app.objects[objectId];
                    continue;
                }
                
                // Object was added or updated
                if (objectData) {
                    const { position, rotation, scale, type, options } = objectData;
                    
                    // If object doesn't exist yet, create it
                    if (!this.app.objects[objectId]) {
                        if (type && position) {
                            const object = this.app.createObject(type, {
                                position: new THREE.Vector3(position[0], position[1], position[2]),
                                color: options?.color || '#ff0000'
                            });
                            object.userData.id = objectId;
                        }
                    } 
                    // If object exists, update its properties
                    else {
                        const object = this.app.objects[objectId];
                        
                        if (position) {
                            object.position.set(position[0], position[1], position[2]);
                        }
                        
                        if (rotation) {
                            object.rotation.set(rotation[0], rotation[1], rotation[2]);
                        }
                        
                        if (scale) {
                            object.scale.set(scale[0], scale[1], scale[2]);
                        }
                        
                        if (options && options.color) {
                            object.material.color.set(options.color);
                        }
                    }
                }
            }
        }
        
        // Handle current music updates
        if (roomState.currentMusic !== undefined && this.app.audioManager) {
            const currentMusic = roomState.currentMusic;
            
            if (currentMusic && currentMusic.url) {
                this.app.audioManager.setCurrentMusic(currentMusic.url, currentMusic.name);
            } else {
                this.app.audioManager.clearCurrentMusic();
            }
        }
    }
    
    createPlayerEntity(clientId, playerData) {
        const position = playerData.position;
        if (!position) return;
        
        // Create player representation
        const playerGeometry = new THREE.CapsuleGeometry(0.5, 1, 4, 8);
        const playerMaterial = new THREE.MeshStandardMaterial({ 
            color: this.getPlayerColor(clientId),
            roughness: 0.7,
            metalness: 0.3
        });
        
        const playerMesh = new THREE.Mesh(playerGeometry, playerMaterial);
        playerMesh.position.set(position[0], position[1], position[2]);
        playerMesh.castShadow = true;
        playerMesh.receiveShadow = true;
        
        // Add username label
        const username = this.room.peers[clientId]?.username || 'Player';
        const labelGeometry = new THREE.PlaneGeometry(2, 0.5);
        const labelTexture = this.createUsernameTexture(username);
        const labelMaterial = new THREE.MeshBasicMaterial({ 
            map: labelTexture,
            transparent: true,
            depthWrite: false
        });
        
        const label = new THREE.Mesh(labelGeometry, labelMaterial);
        label.position.y = 2; // Position above player
        label.rotation.copy(this.app.camera.rotation);
        
        // Create player group
        const playerGroup = new THREE.Group();
        playerGroup.add(playerMesh);
        playerGroup.add(label);
        
        this.app.scene.add(playerGroup);
        
        // Store reference to player entity
        this.playerEntities[clientId] = {
            group: playerGroup,
            mesh: playerMesh,
            label,
            data: { ...playerData }
        };
    }
    
    updatePlayerEntity(clientId, playerData) {
        const entity = this.playerEntities[clientId];
        if (!entity) return;
        
        const position = playerData.position;
        const rotation = playerData.rotation;
        
        if (position) {
            // Smoothly interpolate player position
            entity.group.position.lerp(
                new THREE.Vector3(position[0], position[1], position[2]),
                CONFIG.PLAYER_INTERPOLATION_SPEED
            );
        }
        
        if (rotation) {
            // Apply player rotation to the mesh
            entity.mesh.rotation.set(0, rotation[1], 0); // Only use Y rotation for body
        }
        
        // Always update the label to face the camera
        entity.label.quaternion.copy(this.app.camera.quaternion);
        
        // Update stored data
        entity.data = { ...playerData };
    }
    
    removePlayerEntity(clientId) {
        const entity = this.playerEntities[clientId];
        if (!entity) return;
        
        // Remove from scene
        this.app.scene.remove(entity.group);
        
        // Clean up resources
        entity.mesh.geometry.dispose();
        entity.mesh.material.dispose();
        entity.label.geometry.dispose();
        entity.label.material.dispose();
        
        // Remove reference
        delete this.playerEntities[clientId];
    }
    
    createUsernameTexture(username) {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = 256;
        canvas.height = 64;
        
        // Background with alpha
        context.fillStyle = 'rgba(0, 0, 0, 0.5)';
        context.fillRect(0, 0, canvas.width, canvas.height);
        
        // Text
        context.font = 'bold 32px Arial';
        context.fillStyle = 'white';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(username, canvas.width / 2, canvas.height / 2);
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }
    
    getPlayerColor(clientId) {
        // Generate a deterministic color based on client ID
        let hash = 0;
        for (let i = 0; i < clientId.length; i++) {
            hash = clientId.charCodeAt(i) + ((hash << 5) - hash);
        }
        
        const color = new THREE.Color();
        color.setHSL((hash % 360) / 360, 0.75, 0.6);
        
        return color;
    }
    
    getClientId() {
        return this.room.clientId;
    }
    
    getUsername() {
        return this.room.peers[this.room.clientId]?.username || 'Player';
    }
    
    updatePlayerPresence(data) {
        // Update our presence with new data
        const currentPresence = this.room.presence[this.room.clientId] || {};
        this.room.updatePresence({
            ...currentPresence,
            ...data
        });
    }
    
    sendChatMessage(message) {
        // Send a chat message to all players
        this.room.send({
            type: 'chat',
            username: this.getUsername(),
            message,
            timestamp: Date.now()
        });
    }
    
    async saveObject(objectData) {
        // Save the object data to room state
        const objectPositions = this.room.roomState.objectPositions || {};
        
        this.room.updateRoomState({
            objectPositions: {
                ...objectPositions,
                [objectData.id]: {
                    type: objectData.type,
                    position: objectData.position,
                    rotation: objectData.rotation,
                    scale: objectData.scale,
                    options: objectData.options,
                    createdBy: this.getClientId(),
                    createdAt: Date.now()
                }
            }
        });
        
        // Notify others that a new model was created
        this.room.send({
            type: 'modelCreated',
            username: this.getUsername(),
            modelType: objectData.type,
            modelId: objectData.id
        });
    }
    
    deleteObject(objectId) {
        // Remove object from room state
        this.room.updateRoomState({
            objectPositions: {
                [objectId]: null
            }
        });
    }
    
    async getObjectsInBounds(minX, maxX, minZ, maxZ) {
        // Filter objects in the specified bounds
        const objectPositions = this.room.roomState.objectPositions || {};
        const results = [];
        
        for (const objectId in objectPositions) {
            const objectData = objectPositions[objectId];
            if (!objectData || !objectData.position) continue;
            
            const [x, y, z] = objectData.position;
            
            if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
                results.push({
                    id: objectId,
                    ...objectData
                });
            }
        }
        
        return results;
    }
    
    async getAllObjects() {
        // Get all objects from room state
        const objectPositions = this.room.roomState.objectPositions || {};
        const results = [];
        
        for (const objectId in objectPositions) {
            const objectData = objectPositions[objectId];
            if (!objectData) continue;
            
            results.push({
                id: objectId,
                ...objectData
            });
        }
        
        return results;
    }
    
    broadcastMusicPlay(url, name) {
        // Update room state with current music
        this.room.updateRoomState({
            currentMusic: {
                url,
                name,
                startedBy: this.getClientId(),
                startedAt: Date.now()
            }
        });
        
        // Broadcast music play event
        this.room.send({
            type: 'playMusic',
            musicUrl: url,
            musicName: name,
            username: this.getUsername()
        });
    }
    
    broadcastMusicStop() {
        // Clear current music in room state
        this.room.updateRoomState({
            currentMusic: null
        });
        
        // Broadcast music stop event
        this.room.send({
            type: 'stopMusic',
            username: this.getUsername()
        });
    }
    
    update(delta) {
        // Handle any tick-based network updates here
    }
}

