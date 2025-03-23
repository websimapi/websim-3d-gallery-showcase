import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { CONFIG } from './config.js';

export class PlayerController {
    constructor(app) {
        this.app = app;
        this.scene = app.scene;
        this.camera = app.camera;
        this.controls = null;
        this.raycaster = new THREE.Raycaster();
        this.moveForward = false;
        this.moveBackward = false;
        this.moveLeft = false;
        this.moveRight = false;
        this.running = false;
        this.jumping = false;
        this.velocity = new THREE.Vector3();
        this.direction = new THREE.Vector3();
        this.previousPosition = new THREE.Vector3();
        this.previousRotation = new THREE.Euler();
        this.playerHeight = CONFIG.PLAYER_HEIGHT;
        this.controlsEnabled = false;
        this.lastPresenceUpdate = 0;
        this.selectedObject = null;
        this.interactionDistance = CONFIG.PLAYER_INTERACTION_DISTANCE;
    }
    
    initialize() {
        // Set up camera
        this.camera.position.set(0, this.playerHeight, 0);
        
        // Create pointer lock controls
        this.controls = new PointerLockControls(this.camera, document.body);
        
        // Add event listeners
        document.addEventListener('keydown', this.onKeyDown.bind(this));
        document.addEventListener('keyup', this.onKeyUp.bind(this));
        document.addEventListener('click', this.onClick.bind(this));
        document.addEventListener('mousedown', this.onMouseDown.bind(this));
        
        // Initial pointer lock on click
        document.addEventListener('click', () => {
            if (!this.controlsEnabled) {
                this.controls.lock();
            }
        });
        
        // Lock/unlock events
        this.controls.addEventListener('lock', () => {
            this.controlsEnabled = true;
            document.getElementById('crosshair').style.display = 'block';
        });
        
        this.controls.addEventListener('unlock', () => {
            this.controlsEnabled = false;
            document.getElementById('crosshair').style.display = 'none';
        });
        
        // Start with controls locked
        setTimeout(() => {
            this.controls.lock();
        }, 1000);
        
        // Start position
        this.teleportTo(new THREE.Vector3(0, CONFIG.PLAYER_HEIGHT, -10));
    }
    
    onKeyDown(event) {
        if (!this.controlsEnabled) return;
        
        switch (event.code) {
            case 'KeyW':
            case 'ArrowUp':
                this.moveForward = true;
                break;
                
            case 'KeyS':
            case 'ArrowDown':
                this.moveBackward = true;
                break;
                
            case 'KeyA':
            case 'ArrowLeft':
                this.moveLeft = true;
                break;
                
            case 'KeyD':
            case 'ArrowRight':
                this.moveRight = true;
                break;
                
            case 'ShiftLeft':
            case 'ShiftRight':
                this.running = true;
                break;
                
            case 'Space':
                if (!this.jumping) {
                    this.velocity.y = CONFIG.JUMP_FORCE;
                    this.jumping = true;
                }
                break;
                
            case 'KeyE':
                this.interact();
                break;
        }
    }
    
    onKeyUp(event) {
        switch (event.code) {
            case 'KeyW':
            case 'ArrowUp':
                this.moveForward = false;
                break;
                
            case 'KeyS':
            case 'ArrowDown':
                this.moveBackward = false;
                break;
                
            case 'KeyA':
            case 'ArrowLeft':
                this.moveLeft = false;
                break;
                
            case 'KeyD':
            case 'ArrowRight':
                this.moveRight = false;
                break;
                
            case 'ShiftLeft':
            case 'ShiftRight':
                this.running = false;
                break;
        }
    }
    
    onClick(event) {
        if (!this.controlsEnabled) return;
        
        // Handle interaction with objects
        this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
        const intersects = this.raycaster.intersectObjects(this.scene.children, true);
        
        if (intersects.length > 0) {
            const object = intersects[0].object;
            const distance = intersects[0].distance;
            
            // Check if object is within interaction distance
            if (distance <= this.interactionDistance) {
                if (object.userData.isInteractable) {
                    // Interact with the object
                    this.app.uiManager.showMessage(`Interacting with ${object.userData.name || 'object'}`);
                }
            }
        }
    }
    
    onMouseDown(event) {
        if (!this.controlsEnabled) return;
        
        // Select objects on right click
        if (event.button === 2) {
            this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
            const intersects = this.raycaster.intersectObjects(this.scene.children, true);
            
            if (intersects.length > 0) {
                const object = intersects[0].object;
                const distance = intersects[0].distance;
                
                // Check if object is within interaction distance
                if (distance <= this.interactionDistance) {
                    this.app.selectObject(object);
                }
            } else {
                this.app.selectObject(null);
            }
        }
    }
    
    interact() {
        if (!this.controlsEnabled) return;
        
        this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
        const intersects = this.raycaster.intersectObjects(this.scene.children, true);
        
        if (intersects.length > 0) {
            const object = intersects[0].object;
            const distance = intersects[0].distance;
            
            // Check if object is within interaction distance
            if (distance <= this.interactionDistance) {
                if (object.userData.isInteractable) {
                    // Trigger the object's interaction function
                    if (typeof object.userData.onInteract === 'function') {
                        object.userData.onInteract();
                    }
                }
            }
        }
    }
    
    update(delta) {
        if (!this.controlsEnabled) return;
        
        // Calculate velocity
        this.velocity.x = 0;
        this.velocity.z = 0;
        
        this.direction.z = Number(this.moveForward) - Number(this.moveBackward);
        this.direction.x = Number(this.moveRight) - Number(this.moveLeft);
        this.direction.normalize();
        
        // Set speed based on running state
        const speed = CONFIG.PLAYER_SPEED * (this.running ? CONFIG.PLAYER_SPRINT_MULTIPLIER : 1);
        
        if (this.moveForward || this.moveBackward) this.velocity.z = -this.direction.z * speed;
        if (this.moveLeft || this.moveRight) this.velocity.x = -this.direction.x * speed;
        
        // Apply gravity
        this.velocity.y -= CONFIG.GRAVITY * delta;
        
        // Move the camera
        this.controls.moveRight(this.velocity.x * delta);
        this.controls.moveForward(this.velocity.z * delta);
        this.camera.position.y += this.velocity.y * delta;
        
        // Ground collision detection
        const position = this.getPosition();
        const terrainHeight = this.app.worldManager.getTerrainHeight(position.x, position.z);
        
        if (position.y < terrainHeight + this.playerHeight) {
            position.y = terrainHeight + this.playerHeight;
            this.camera.position.y = position.y;
            this.velocity.y = 0;
            this.jumping = false;
        }
        
        // Check for collisions with objects
        this.checkCollisions();
        
        // Object interaction distance check for prompts
        this.checkInteraction();
        
        // Update player presence if position or rotation changed significantly
        this.updatePlayerPresence();
        
        // Store previous position and rotation for next frame comparison
        this.previousPosition.copy(this.camera.position);
        this.previousRotation.copy(this.camera.rotation);
    }
    
    checkCollisions() {
        const position = this.getPosition();
        
        // Simple collision detection with spherical objects
        const radius = 0.5; // Player collision radius
        
        for (const objectId in this.app.objects) {
            const object = this.app.objects[objectId];
            
            // Skip objects without collision
            if (object.userData.noCollision) continue;
            
            const objectRadius = object.scale.x > object.scale.z ? 
                object.scale.x / 2 : object.scale.z / 2;
            
            const dx = position.x - object.position.x;
            const dz = position.z - object.position.z;
            const distance = Math.sqrt(dx * dx + dz * dz);
            
            if (distance < radius + objectRadius) {
                // Push player away from object
                const pushDirection = new THREE.Vector3(dx, 0, dz).normalize();
                const pushAmount = radius + objectRadius - distance;
                
                this.camera.position.x += pushDirection.x * pushAmount;
                this.camera.position.z += pushDirection.z * pushAmount;
            }
        }
    }
    
    checkInteraction() {
        if (!this.controlsEnabled) return;
        
        const interactionPrompt = document.getElementById('interaction-prompt');
        
        this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
        const intersects = this.raycaster.intersectObjects(this.scene.children, true);
        
        if (intersects.length > 0) {
            const object = intersects[0].object;
            const distance = intersects[0].distance;
            
            // Check if object is within interaction distance
            if (distance <= this.interactionDistance && object.userData.isInteractable) {
                interactionPrompt.classList.remove('hidden');
                return;
            }
        }
        
        interactionPrompt.classList.add('hidden');
    }
    
    updatePlayerPresence() {
        const now = Date.now();
        
        // Rate limit presence updates to reduce network traffic
        if (now - this.lastPresenceUpdate < CONFIG.PRESENCE_UPDATE_INTERVAL) {
            return;
        }
        
        const position = this.getPosition();
        const rotation = new THREE.Euler().copy(this.camera.rotation);
        
        // Only send update if position or rotation changed significantly
        if (position.distanceTo(this.previousPosition) > 0.01 ||
            Math.abs(rotation.y - this.previousRotation.y) > 0.01) {
            
            this.app.networkManager.updatePlayerPresence({
                position: [position.x, position.y, position.z],
                rotation: [rotation.x, rotation.y, rotation.z],
                running: this.running,
                jumping: this.jumping
            });
            
            this.lastPresenceUpdate = now;
        }
    }
    
    getPosition() {
        return this.camera.position;
    }
    
    getDirection() {
        const direction = new THREE.Vector3(0, 0, -1);
        return direction.applyQuaternion(this.camera.quaternion);
    }
    
    teleportTo(position) {
        this.camera.position.copy(position);
        this.velocity.set(0, 0, 0);
    }
    
    setControlsEnabled(enabled) {
        if (enabled) {
            this.controls.lock();
        } else {
            this.controls.unlock();
        }
        this.controlsEnabled = enabled;
    }
}

