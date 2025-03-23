import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { CONFIG } from './config.js';
import { WorldManager } from './world.js';
import { PlayerController } from './player.js';
import { UIManager } from './ui.js';
import { AudioManager } from './audio.js';
import { NetworkManager } from './network.js';

class Gallery3DApp {
    constructor() {
        this.initialized = false;
        this.clock = new THREE.Clock();
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(CONFIG.FOV, window.innerWidth / window.innerHeight, 0.1, CONFIG.DRAW_DISTANCE);
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.composer = null;
        this.worldManager = null;
        this.playerController = null;
        this.uiManager = null;
        this.audioManager = null;
        this.networkManager = null;
        this.objects = {};
        this.players = {};
        this.selectedObject = null;
        this.creationMode = false;
        
        this.loadingManager = new THREE.LoadingManager(
            // Loaded
            () => {
                console.log('All resources loaded');
                this.init();
            },
            // Progress
            (url, itemsLoaded, itemsTotal) => {
                const progress = (itemsLoaded / itemsTotal * 100).toFixed(0);
                console.log(`Loading: ${progress}% (${url})`);
            }
        );
    }

    async init() {
        try {
            // Setup renderer
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            this.renderer.setPixelRatio(window.devicePixelRatio);
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            document.body.appendChild(this.renderer.domElement);
            
            // Setup post-processing
            this.setupPostProcessing();
            
            // Initialize managers - ensure proper order and await each async operation
            this.networkManager = new NetworkManager(this);
            await this.networkManager.initialize();
            
            this.worldManager = new WorldManager(this);
            await this.worldManager.initialize();
            
            this.playerController = new PlayerController(this);
            this.playerController.initialize();
            
            this.uiManager = new UIManager(this);
            this.uiManager.initialize();
            
            this.audioManager = new AudioManager(this);
            this.audioManager.initialize();
            
            // Setup event listeners
            window.addEventListener('resize', this.onWindowResize.bind(this));
            document.addEventListener('keydown', this.onKeyDown.bind(this));
            
            // Hide loading screen
            document.getElementById('loading-screen').classList.add('hidden');
            
            // Start animation loop
            this.initialized = true;
            this.animate();
        } catch (error) {
            console.error("Error initializing app:", error);
            // Display error on loading screen
            const loadingText = document.querySelector('.loading-text');
            if (loadingText) {
                loadingText.textContent = "Error loading gallery: " + error.message;
                loadingText.style.color = "red";
            }
        }
    }
    
    setupPostProcessing() {
        this.composer = new EffectComposer(this.renderer);
        
        const renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(renderPass);
        
        // Bloom effect for glowing objects
        const bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            0.5,   // strength
            0.4,   // radius
            0.85   // threshold
        );
        this.composer.addPass(bloomPass);
        
        // Outline pass for selected objects
        this.outlinePass = new OutlinePass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            this.scene,
            this.camera
        );
        this.outlinePass.edgeStrength = 3;
        this.outlinePass.edgeGlow = 0;
        this.outlinePass.edgeThickness = 1;
        this.outlinePass.pulsePeriod = 0;
        this.outlinePass.visibleEdgeColor.set('#ffffff');
        this.outlinePass.hiddenEdgeColor.set('#190a05');
        this.composer.addPass(this.outlinePass);
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.composer.setSize(window.innerWidth, window.innerHeight);
    }
    
    onKeyDown(event) {
        // Toggle creation panel with 'B' key
        if (event.key === 'b' && !this.creationMode) {
            this.toggleCreationMode();
        }
        
        // Toggle UI with Tab key
        if (event.key === 'Tab') {
            event.preventDefault();
            this.uiManager.toggleUI();
        }
        
        // Toggle chat with 'T' key
        if (event.key === 't') {
            this.uiManager.focusChat();
        }
    }
    
    toggleCreationMode() {
        this.creationMode = !this.creationMode;
        document.getElementById('creation-panel').classList.toggle('hidden', !this.creationMode);
        this.playerController.setControlsEnabled(!this.creationMode);
    }
    
    selectObject(object) {
        this.selectedObject = object;
        if (object) {
            this.outlinePass.selectedObjects = [object];
        } else {
            this.outlinePass.selectedObjects = [];
        }
    }
    
    createObject(type, options = {}) {
        const objectId = `obj_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        let geometry, material, object;
        
        const position = options.position || this.playerController.getPosition().clone().add(
            new THREE.Vector3(0, 0, -3).applyQuaternion(this.camera.quaternion)
        );
        
        const color = options.color || document.getElementById('object-color').value;
        material = new THREE.MeshStandardMaterial({ 
            color: new THREE.Color(color),
            roughness: 0.7,
            metalness: 0.2
        });
        
        switch(type) {
            case 'cube':
                geometry = new THREE.BoxGeometry(1, 1, 1);
                break;
            case 'sphere':
                geometry = new THREE.SphereGeometry(0.5, 32, 32);
                break;
            case 'cylinder':
                geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
                break;
            case 'custom':
                // Create a simple custom polygon (pentagon)
                const points = [];
                for (let i = 0; i < 5; i++) {
                    const angle = (i / 5) * Math.PI * 2;
                    points.push(new THREE.Vector2(Math.cos(angle) * 0.5, Math.sin(angle) * 0.5));
                }
                geometry = new THREE.ExtrudeGeometry(
                    new THREE.Shape(points),
                    { depth: 0.5, bevelEnabled: false }
                );
                break;
            default:
                geometry = new THREE.BoxGeometry(1, 1, 1);
        }
        
        object = new THREE.Mesh(geometry, material);
        object.position.copy(position);
        object.castShadow = true;
        object.receiveShadow = true;
        object.userData.id = objectId;
        object.userData.type = type;
        object.userData.creator = this.networkManager.getClientId();
        object.userData.options = { color };
        
        this.scene.add(object);
        this.objects[objectId] = object;
        
        // Save object to persistent storage
        this.networkManager.saveObject({
            id: objectId,
            type: type,
            position: [position.x, position.y, position.z],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            options: { color }
        });
        
        return object;
    }
    
    animate() {
        if (!this.initialized) return;
        
        requestAnimationFrame(this.animate.bind(this));
        
        const delta = this.clock.getDelta();
        
        // Update managers
        if (this.playerController) this.playerController.update(delta);
        if (this.worldManager) this.worldManager.update(delta);
        if (this.networkManager) this.networkManager.update(delta);
        if (this.uiManager) this.uiManager.update(delta);
        if (this.audioManager) this.audioManager.update(delta);
        
        // Render scene
        this.composer.render();
    }
}

// Wait for DOM to load before initializing
document.addEventListener('DOMContentLoaded', () => {
    const app = new Gallery3DApp();
    window.app = app; // For debugging
});