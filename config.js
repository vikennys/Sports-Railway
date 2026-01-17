// ============================================
// APP CONFIGURATION - Real Sport Web App
// ============================================

const APP_CONFIG = {
    // --- Sports Coins Economy ---
    PACK_COST: 500,                    // Cost to open a sticker pack
    STARTING_COINS: 1000,              // Coins for new players

    // --- Attendance System ---
    ATTENDANCE_DAYS: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'],

    // --- Sticker Rarities ---
    RARITIES: {
        bronze: { chance: 0.45, name: 'Bronce' },
        silver: { chance: 0.30, name: 'Plata' },
        gold: { chance: 0.20, name: 'Oro' },
        holographic: { chance: 0.05, name: 'Holográfico' }
    },

    // --- Pack Settings ---
    STICKERS_PER_PACK: 3,

    // --- Timeouts (ms) ---
    API_TIMEOUT: 10000,                // 10 seconds
    SAVE_DEBOUNCE: 1000,               // 1 second

    // --- UI Colors (overridden by team branding) ---
    DEFAULT_PRIMARY_COLOR: '#00ff88',
    DEFAULT_SECONDARY_COLOR: '#1a1a2e',

    // --- Limits ---
    MAX_NEWS_ITEMS: 10,
    MAX_MATCHES_DISPLAY: 5,

    // --- API Endpoints ---
    API: {
        INIT: (slug) => `/api/init/${slug}`,
        CLUB: (id) => `/api/club/${id}`,
        STICKER: (id) => `/api/club/${id}/sticker`,
        ATTENDANCE: (id) => `/api/club/${id}/attendance`,
        AUTH_LOGIN: '/api/auth/login',
        AUTH_SIGNUP: '/api/auth/signup'
    }
};

// Expose globally
if (typeof window !== 'undefined') {
    window.APP_CONFIG = APP_CONFIG;
}

// For ES modules
if (typeof module !== 'undefined') {
    module.exports = APP_CONFIG;
}
