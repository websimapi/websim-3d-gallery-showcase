import { CONFIG } from './config.js';

export class UIManager {
    constructor(app) {
        this.app = app;
        this.chatMessages = [];
        this.uiVisible = true;
        this.uiTimeout = null;
        this.notificationTimeout = null;
        this.playerList = {};
    }
    
    initialize() {
        // Set up event listeners
        this.setupEventListeners();
        
        // Initialize UI panels
        this.initializeMinimap();
        this.initializeCreationControls();
        
        // Update player list initially
        this.updatePlayerList();
    }
    
    setupEventListeners() {
        // Chat input
        const chatInput = document.getElementById('chat-input');
        const sendButton = document.getElementById('send-message-btn');
        
        sendButton.addEventListener('click', () => {
            this.sendChatMessage();
        });
        
        chatInput.addEventListener('keypress', (event) => {
            if (event.key === 'Enter') {
                this.sendChatMessage();
            }
        });
        
        // Creation panel buttons
        document.getElementById('create-cube-btn').addEventListener('click', () => {
            this.app.createObject('cube');
        });
        
        document.getElementById('create-sphere-btn').addEventListener('click', () => {
            this.app.createObject('sphere');
        });
        
        document.getElementById('create-cylinder-btn').addEventListener('click', () => {
            this.app.createObject('cylinder');
        });
        
        document.getElementById('create-custom-btn').addEventListener('click', () => {
            this.app.createObject('custom');
        });
        
        document.getElementById('save-object-btn').addEventListener('click', () => {
            this.app.toggleCreationMode();
        });
        
        document.getElementById('cancel-creation-btn').addEventListener('click', () => {
            this.app.toggleCreationMode();
        });
    }
    
    initializeMinimap() {
        const canvas = document.getElementById('minimap-canvas');
        this.minimapContext = canvas.getContext('2d');
        canvas.width = 200;
        canvas.height = 200;
    }
    
    initializeCreationControls() {
        const colorPicker = document.getElementById('object-color');
        colorPicker.addEventListener('input', () => {
            if (this.app.selectedObject) {
                this.app.selectedObject.material.color.set(colorPicker.value);
            }
        });
    }
    
    sendChatMessage() {
        const chatInput = document.getElementById('chat-input');
        const message = chatInput.value.trim();
        
        if (message) {
            // Send message through network manager
            this.app.networkManager.sendChatMessage(message);
            
            // Clear input
            chatInput.value = '';
        }
    }
    
    addChatMessage(username, message) {
        const msgElement = document.createElement('div');
        msgElement.className = 'message';
        
        const usernameSpan = document.createElement('span');
        usernameSpan.className = 'username';
        usernameSpan.textContent = username + ':';
        msgElement.appendChild(usernameSpan);
        
        const messageText = document.createTextNode(' ' + message);
        msgElement.appendChild(messageText);
        
        const chatMessages = document.getElementById('chat-messages');
        chatMessages.appendChild(msgElement);
        
        // Auto-scroll to bottom
        chatMessages.scrollTop = chatMessages.scrollHeight;
        
        // Store message
        this.chatMessages.push({
            username,
            message,
            timestamp: Date.now()
        });
        
        // Limit message history
        if (this.chatMessages.length > CONFIG.CHAT_MESSAGE_LIMIT) {
            this.chatMessages.shift();
        }
    }
    
    showMessage(message, duration = 3000) {
        // Create floating message that disappears after a while
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.textContent = message;
        notification.style.position = 'absolute';
        notification.style.top = '20%';
        notification.style.left = '50%';
        notification.style.transform = 'translate(-50%, -50%)';
        notification.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
        notification.style.color = 'white';
        notification.style.padding = '10px 20px';
        notification.style.borderRadius = '5px';
        notification.style.zIndex = '1000';
        notification.style.pointerEvents = 'none';
        
        document.body.appendChild(notification);
        
        // Remove previous notification timeout
        if (this.notificationTimeout) {
            clearTimeout(this.notificationTimeout);
        }
        
        // Set timeout to remove notification
        this.notificationTimeout = setTimeout(() => {
            document.body.removeChild(notification);
            this.notificationTimeout = null;
        }, duration);
    }
    
    updateMinimap() {
        if (!this.minimapContext) return;
        
        const ctx = this.minimapContext;
        const canvas = ctx.canvas;
        const minimapSize = 200;
        const mapScale = minimapSize / CONFIG.WORLD_SIZE;
        
        // Clear minimap
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw gallery area
        ctx.fillStyle = 'rgba(150, 150, 150, 0.5)';
        ctx.beginPath();
        ctx.arc(canvas.width / 2, canvas.height / 2, (CONFIG.GALLERY_SIZE / 2) * mapScale, 0, Math.PI * 2);
        ctx.fill();
        
        // Get player position
        const playerPos = this.app.playerController.getPosition();
        
        // Draw objects
        for (const objectId in this.app.objects) {
            const object = this.app.objects[objectId];
            
            const objX = (object.position.x + CONFIG.WORLD_SIZE / 2) * mapScale;
            const objY = (object.position.z + CONFIG.WORLD_SIZE / 2) * mapScale;
            
            ctx.fillStyle = object.material.color.getStyle();
            ctx.fillRect(objX - 2, objY - 2, 4, 4);
        }
        
        // Draw other players
        for (const clientId in this.app.networkManager.playerEntities) {
            const player = this.app.networkManager.playerEntities[clientId];
            const pos = player.group.position;
            
            const playerMapX = (pos.x + CONFIG.WORLD_SIZE / 2) * mapScale;
            const playerMapY = (pos.z + CONFIG.WORLD_SIZE / 2) * mapScale;
            
            // Draw dot for player
            ctx.fillStyle = player.mesh.material.color.getStyle();
            ctx.beginPath();
            ctx.arc(playerMapX, playerMapY, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Draw current player
        const playerMapX = (playerPos.x + CONFIG.WORLD_SIZE / 2) * mapScale;
        const playerMapY = (playerPos.z + CONFIG.WORLD_SIZE / 2) * mapScale;
        
        // Draw direction indicator
        const direction = this.app.playerController.getDirection();
        const dirX = direction.x * 8;
        const dirZ = direction.z * 8;
        
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(playerMapX, playerMapY);
        ctx.lineTo(playerMapX + dirX, playerMapY + dirZ);
        ctx.stroke();
        
        // Draw dot for player
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(playerMapX, playerMapY, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    
    updatePlayerList() {
        const container = document.getElementById('players-container');
        container.innerHTML = ''; // Clear current list
        
        const peers = this.app.networkManager ? this.app.networkManager.room.peers : {};
        
        for (const clientId in peers) {
            const username = peers[clientId].username;
            
            // Create player item
            const playerItem = document.createElement('div');
            playerItem.className = 'player-item';
            
            // Avatar
            const avatarImg = document.createElement('img');
            avatarImg.className = 'player-avatar';
            avatarImg.src = `https://images.websim.ai/avatar/${username}`;
            avatarImg.alt = username;
            playerItem.appendChild(avatarImg);
            
            // Username
            const usernameSpan = document.createElement('span');
            usernameSpan.textContent = username;
            playerItem.appendChild(usernameSpan);
            
            container.appendChild(playerItem);
        }
    }
    
    focusChat() {
        document.getElementById('chat-input').focus();
    }
    
    toggleUI() {
        this.uiVisible = !this.uiVisible;
        const panels = document.querySelectorAll('.ui-panel');
        
        panels.forEach(panel => {
            if (panel.id !== 'creation-panel') { // Don't toggle creation panel
                panel.style.display = this.uiVisible ? 'block' : 'none';
            }
        });
    }
    
    autoHideUI() {
        if (this.uiTimeout) {
            clearTimeout(this.uiTimeout);
        }
        
        // Show UI
        if (!this.uiVisible) {
            this.toggleUI();
        }
        
        // Set timeout to hide UI
        this.uiTimeout = setTimeout(() => {
            if (this.uiVisible) {
                this.toggleUI();
            }
        }, CONFIG.UI_FADE_TIME);
    }
    
    update(delta) {
        // Update minimap
        this.updateMinimap();
        
        // Update player list periodically
        if (Math.random() < 0.01) { // Update approximately once every 100 frames
            this.updatePlayerList();
        }
    }
}

