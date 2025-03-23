import { CONFIG } from './config.js';

export class AudioManager {
    constructor(app) {
        this.app = app;
        this.sounds = {};
        this.music = null;
        this.currentMusicId = null;
        this.musicList = [];
        this.spatialSounds = {};
    }
    
    initialize() {
        // Set up global Howler settings
        // Howler is a global object, not an ES module import
        window.Howler.volume(0.8);
        
        // Load basic sound effects
        this.loadSounds();
        
        // Set up UI event listeners
        this.setupMusicUI();
    }
    
    loadSounds() {
        // Load basic sound effects using window.Howl instead of imported Howl
        this.sounds.footstep = new window.Howl({
            src: ['https://cdn.jsdelivr.net/gh/mrdoob/three.js@master/examples/sounds/footstep.mp3'],
            volume: 0.3,
            rate: 1.2
        });
        
        this.sounds.interact = new window.Howl({
            src: ['https://cdn.jsdelivr.net/gh/mrdoob/three.js@master/examples/sounds/click.mp3'],
            volume: 0.5
        });
        
        this.sounds.ambience = new window.Howl({
            src: ['https://cdn.jsdelivr.net/gh/mrdoob/three.js@master/examples/sounds/376737_Ambient_Noise.mp3'],
            volume: 0.2,
            loop: true
        });
        
        // Start ambient sound
        this.sounds.ambience.play();
    }
    
    setupMusicUI() {
        const uploadBtn = document.getElementById('music-upload');
        const playBtn = document.getElementById('play-music-btn');
        const pauseBtn = document.getElementById('pause-music-btn');
        const musicList = document.getElementById('music-list');
        
        // Handle music file upload
        uploadBtn.addEventListener('change', async (event) => {
            const file = event.target.files[0];
            if (!file) return;
            
            try {
                // Upload music file
                const url = await websim.upload(file);
                
                // Add to music list
                this.addMusicToLibrary(url, file.name);
                
                this.app.uiManager.showMessage(`Music "${file.name}" uploaded`);
            } catch (error) {
                console.error('Error uploading music:', error);
                this.app.uiManager.showMessage('Failed to upload music file');
            }
        });
        
        // Play button
        playBtn.addEventListener('click', () => {
            if (this.music && this.music.state() === 'loaded') {
                this.music.play();
                this.app.networkManager.broadcastMusicPlay(this.currentMusicUrl, this.currentMusicName);
                
                playBtn.disabled = true;
                pauseBtn.disabled = false;
            }
        });
        
        // Pause button
        pauseBtn.addEventListener('click', () => {
            if (this.music) {
                this.music.pause();
                this.app.networkManager.broadcastMusicStop();
                
                playBtn.disabled = false;
                pauseBtn.disabled = true;
            }
        });
    }
    
    addMusicToLibrary(url, name) {
        // Add to internal list
        this.musicList.push({
            url,
            name
        });
        
        // Update UI
        const musicList = document.getElementById('music-list');
        const listItem = document.createElement('li');
        listItem.textContent = name;
        listItem.dataset.url = url;
        listItem.addEventListener('click', () => {
            this.playMusic(url, name);
        });
        
        musicList.appendChild(listItem);
    }
    
    playMusic(url, name) {
        // Stop any current music
        if (this.music) {
            this.music.stop();
            this.music.unload();
        }
        
        // Create new Howl for music - using window.Howl
        this.music = new window.Howl({
            src: [url],
            html5: true,
            volume: 0.7,
            onload: () => {
                document.getElementById('current-track').textContent = name;
                document.getElementById('play-music-btn').disabled = false;
                document.getElementById('pause-music-btn').disabled = true;
            },
            onplay: () => {
                document.getElementById('play-music-btn').disabled = true;
                document.getElementById('pause-music-btn').disabled = false;
            },
            onpause: () => {
                document.getElementById('play-music-btn').disabled = false;
                document.getElementById('pause-music-btn').disabled = true;
            },
            onstop: () => {
                document.getElementById('play-music-btn').disabled = false;
                document.getElementById('pause-music-btn').disabled = true;
            },
            onend: () => {
                document.getElementById('play-music-btn').disabled = false;
                document.getElementById('pause-music-btn').disabled = true;
            }
        });
        
        this.currentMusicUrl = url;
        this.currentMusicName = name;
        
        // Store the music ID for later reference
        this.currentMusicId = this.music._src;
    }
    
    playNetworkMusic(url, name) {
        // Play music initiated by another player
        if (this.currentMusicUrl !== url) {
            this.playMusic(url, name);
            this.music.play();
        }
    }
    
    stopMusic() {
        if (this.music) {
            this.music.stop();
        }
    }
    
    setCurrentMusic(url, name) {
        document.getElementById('current-track').textContent = name;
    }
    
    clearCurrentMusic() {
        document.getElementById('current-track').textContent = 'No track playing';
    }
    
    playSound(soundName) {
        if (this.sounds[soundName]) {
            this.sounds[soundName].play();
        }
    }
    
    createSpatialSound(position, url, options = {}) {
        const id = `spatial_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        
        const sound = new window.Howl({
            src: [url],
            loop: options.loop || false,
            volume: options.volume || 1,
            autoplay: options.autoplay || false,
            html5: true,
            onend: () => {
                if (!options.loop) {
                    delete this.spatialSounds[id];
                }
            }
        });
        
        this.spatialSounds[id] = {
            sound,
            position: new THREE.Vector3().copy(position),
            maxDistance: options.maxDistance || CONFIG.AUDIO_MAX_DISTANCE,
            refDistance: options.refDistance || CONFIG.AUDIO_FALLOFF_START
        };
        
        return id;
    }
    
    updateSpatialSound(id, position) {
        if (this.spatialSounds[id]) {
            this.spatialSounds[id].position.copy(position);
        }
    }
    
    removeSpatialSound(id) {
        if (this.spatialSounds[id]) {
            this.spatialSounds[id].sound.stop();
            delete this.spatialSounds[id];
        }
    }
    
    update(delta) {
        // Update spatial sounds based on player position
        if (!this.app.playerController) return;
        
        const playerPosition = this.app.playerController.getPosition();
        
        for (const id in this.spatialSounds) {
            const spatialSound = this.spatialSounds[id];
            const distance = playerPosition.distanceTo(spatialSound.position);
            
            // Calculate volume based on distance
            let volume = 1 - Math.min(Math.max(0, distance - spatialSound.refDistance) / 
                (spatialSound.maxDistance - spatialSound.refDistance), 1);
            
            // Apply volume
            spatialSound.sound.volume(volume);
        }
    }
}