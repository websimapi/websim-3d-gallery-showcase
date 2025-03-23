export const CONFIG = {
    // World & Terrain
    WORLD_SIZE: 2000,
    CHUNK_SIZE: 100,
    MAX_VISIBLE_CHUNKS: 9,
    TERRAIN_SEED: Math.random() * 1000,
    TERRAIN_AMPLITUDE: 10,
    TERRAIN_FREQUENCY: 0.02,
    
    // Player
    PLAYER_SPEED: 10,
    PLAYER_SPRINT_MULTIPLIER: 2,
    PLAYER_HEIGHT: 1.8,
    PLAYER_INTERACTION_DISTANCE: 5,
    
    // Graphics
    FOV: 75,
    DRAW_DISTANCE: 1000,
    SHADOW_DISTANCE: 100,
    SHADOW_RESOLUTION: 1024,
    
    // Audio
    AUDIO_FALLOFF_START: 5,
    AUDIO_MAX_DISTANCE: 50,
    
    // Multiplayer
    PRESENCE_UPDATE_INTERVAL: 50, // ms
    PLAYER_INTERPOLATION_SPEED: 0.1,
    
    // Gallery
    GALLERY_SIZE: 500,
    GALLERY_AMBIENT_LIGHT: 0.5,
    GALLERY_DIRECTIONAL_LIGHT: 0.8,
    SHOWCASE_ROTATION_SPEED: 0.005,
    
    // Physics
    GRAVITY: 9.81,
    JUMP_FORCE: 5,
    
    // UI
    CHAT_MESSAGE_LIMIT: 50,
    UI_FADE_TIME: 5000, // ms
    
    // Debug
    DEBUG_MODE: false,
    SHOW_FPS: true,
    SHOW_CHUNK_BOUNDARIES: false
};

