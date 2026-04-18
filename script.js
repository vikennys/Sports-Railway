// --- MULTI-TENANT SaaS ---
const urlParams = new URLSearchParams(window.location.search);

// Default to NULL if no team parameter is specified (Show Hub)
const TEAM_SLUG = urlParams.get('equipo');
window.TEAM_SLUG = TEAM_SLUG; // Expose globally for all modules
const API_URL = `/api/data/${TEAM_SLUG}`;

window.getEl = id => document.getElementById(id);
const getEl = window.getEl;

// --- GLOBAL ERROR HANDLER ---
window.onerror = (message, source, lineno, colno, error) => {
    console.error('Unhandled error:', { message, source, lineno, error: error?.message });
    return false;
};

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason?.message || event.reason);
});

// --- SECURITY INTERCEPTOR WITH TIMEOUT ---
const _origFetch = window.fetch;
const FETCH_TIMEOUT = 15000; // 15 seconds

window.fetch = async (...args) => {
    let [resource, config] = args;
    if (!config) config = {};

    // Ensure config.headers is at least an empty object
    if (!config.headers) {
        config.headers = {};
    }

    // Team and Security Headers (only add if not already present)
    // Use TEAM_SLUG if available, otherwise parse from URL, with final fallback
    const teamSlug = TEAM_SLUG || new URLSearchParams(window.location.search).get('equipo');

    // Skip team-related headers if on Welcome Hub (no team selected)
    const adminPass = teamSlug ? localStorage.getItem(`adminPass_${teamSlug}`) : null;
    const saToken = localStorage.getItem('saToken') || sessionStorage.getItem('saToken');

    if (typeof Headers !== 'undefined' && config.headers instanceof Headers) {
        if (teamSlug && !config.headers.has('X-Team-Slug')) config.headers.set('X-Team-Slug', teamSlug);
        if (adminPass && !config.headers.has('X-Admin-Password')) config.headers.set('X-Admin-Password', adminPass);
        if (saToken && !config.headers.has('X-SA-Token')) config.headers.set('X-SA-Token', saToken);
    } else {
        if (teamSlug && !config.headers['X-Team-Slug'] && !config.headers['x-team-slug']) {
            config.headers['X-Team-Slug'] = teamSlug;
        }
        if (adminPass && !config.headers['X-Admin-Password'] && !config.headers['x-admin-password']) {
            config.headers['X-Admin-Password'] = adminPass;
        }
        if (saToken && !config.headers['X-SA-Token'] && !config.headers['x-sa-token']) {
            config.headers['X-SA-Token'] = saToken;
        }
    }

    // Add timeout using AbortController
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
    config.signal = config.signal || controller.signal;

    try {
        const response = await _origFetch(resource, config);
        clearTimeout(timeoutId);
        return response;
    } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
            throw new Error('Request timeout - please try again');
        }
        throw error;
    }
};

// --- UI HELPERS ---
// Loaded from utils/ux.js: showToast, setButtonLoading, debounce

document.addEventListener('DOMContentLoaded', async () => {
    // console.log("Script initializing..."); 
    // const getEl = id => document.getElementById(id); // Removed local

    // --- Elements ---
    const matchesList = getEl('matchesList');
    const addMatchBtn = getEl('addMatchBtn');
    const backToHomeBtn = getEl('backToHomeBtn'); // Restored
    const matchModal = getEl('matchModal');
    const closeModalBtn = getEl('closeModalBtn'); // Restored
    const matchForm = getEl('matchForm');
    const formationSelect = getEl('formationSelect');
    const pitchContainer = getEl('pitchContainer');
    const tabBtns = document.querySelectorAll('.tab-btn');
    const subNavBtns = document.querySelectorAll('.sub-nav-btn');
    const views = document.querySelectorAll('.view-container');
    const savedPlayersList = getEl('savedPlayers'); // Restored

    // Auth
    const authBox = getEl('authBox'); // New in snippet
    const loginBtn = getEl('loginBtn');
    const loginModal = getEl('loginModal');
    const closeLoginBtn = getEl('closeLoginBtn'); // Restored
    const signupBtn = getEl('signupBtn'); // Restored
    const signupModal = getEl('signupModal'); // Restored
    const closeSignupBtn = getEl('closeSignupBtn'); // Restored
    const loginForm = getEl('loginForm');
    const userSelect = getEl('userSelect'); // Restored
    const loginUserInput = getEl('loginUserInput'); // Restored
    const passwordInput = getEl('passwordInput'); // Restored
    const loginError = getEl('loginError'); // Restored
    const userProfile = getEl('userProfile');
    const userNameDisplay = getEl('userNameDisplay'); // Restored
    const logoutBtn = getEl('logoutBtn');

    // Share / Stats / Inputs
    const recordDisplay = getEl('recordDisplay');
    const winsDisplay = getEl('winsDisplay');
    const drawsDisplay = getEl('drawsDisplay');
    const lossesDisplay = getEl('lossesDisplay');
    const gfDisplay = getEl('gfDisplay');
    const gcDisplay = getEl('gcDisplay');
    const opponentInput = getEl('opponentInput');
    const myScoreInput = getEl('myScoreInput');
    const opponentScoreInput = getEl('opponentScoreInput');
    const dateInput = getEl('dateInput');

    const playerStatsList = getEl('playerStatsList'); // Restored
    const leaderCards = getEl('leaderCards'); // Restored
    const attendanceList = getEl('attendanceList'); // Restored
    const saveAttendanceBtn = getEl('saveAttendanceBtn'); // Restored
    const resetAttendanceBtn = getEl('resetAttendanceBtn'); // Restored
    const squadList = getEl('squadList'); // Restored
    const addSquadPlayerBtn = getEl('addSquadPlayerBtn'); // Restored
    const playerModal = getEl('playerModal'); // Restored
    const playerForm = getEl('playerForm'); // Restored
    const trainingCountList = getEl('trainingCountList'); // Restored

    const addMediaBtn = getEl('addMediaBtn'); // Restored
    const mediaModal = getEl('mediaModal'); // Restored
    const mediaForm = getEl('mediaForm'); // Restored
    const mediaGrid = getEl('mediaGrid'); // Restored
    const vTabs = document.querySelectorAll('.v-tab'); // Restored
    const vSubViews = document.querySelectorAll('.sub-view'); // Restored
    const showMoreMatchesBtn = getEl('showMoreMatchesBtn'); // Restored

    const addCalendarEventBtn = getEl('addCalendarEventBtn'); // Restored
    const calendarModal = getEl('calendarModal'); // Restored
    const calendarForm = getEl('calendarForm'); // Restored
    const closeCalendarModalBtn = getEl('closeCalendarModalBtn'); // Restored
    const calDateInput = getEl('calDateInput'); // Restored
    const calTimeInput = getEl('calTimeInput'); // New
    const calOpponentInput = getEl('calOpponentInput'); // Restored
    const calPhoneInput = getEl('calPhoneInput');

    const mobileModeBtn = getEl('mobileModeBtn'); // Restored

    // --- State ---
    let matches = [];
    let savedSquadData = { main: [], CDSports: [] };
    let playerStatsManual = {};
    let attendance = {};
    let setPieces = { main: [], CDSports: [] };
    let photocallData = { main: [], CDSports: [] };
    let onlineUsersMap = {}; // New: { "user": timestamp }
    let tacticsData = { main: [], CDSports: [] };
    let rivalsData = { main: [], CDSports: [] }; // Scouting Data
    let userProfiles = {}; // New: { "user": { photo, goalG, goalA, color } }
    let calendarData = { main: [], CDSports: [] };
    let registeredUsers = [];
    let currentProfileUser = null; // New: Track which profile is being viewed

    // --- Team Branding Configuration ---
    // Transparent placeholder - real logo will fade in smoothly
    const DEFAULT_LOGO = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

    let teamBranding = {
        main: {
            name: 'CD Real Sport',
            logo: DEFAULT_LOGO,
            slogan: 'Ningún jugador es tan bueno como todos juntos'
        },
        CDSports: {
            name: 'Real Sport Academy',
            logo: DEFAULT_LOGO,
            slogan: 'Formando campeones del futuro'
        }
    };

    // Update header branding when team changes
    function updateTeamBranding() {
        const branding = teamBranding[currentTeam] || teamBranding.main;
        const logoEl = getEl('teamLogoImg');
        const nameEl = getEl('teamNameDisplay');
        const sloganEl = getEl('teamSloganDisplay');

        // LOGO: Smooth fade transition
        if (logoEl && logoEl.src !== branding.logo) {
            // Add transition style if not present
            logoEl.style.transition = 'opacity 0.3s ease';
            // Fade out
            logoEl.style.opacity = '0';
            // After fade out, change src and fade in
            setTimeout(() => {
                logoEl.src = branding.logo;
                logoEl.onload = () => {
                    logoEl.style.opacity = '1';
                };
                // Fallback if onload doesn't fire (e.g., same image or SVG)
                setTimeout(() => { logoEl.style.opacity = '1'; }, 100);
            }, 300);
        }

        // Text updates (instant, no need for fade)
        if (nameEl && nameEl.textContent !== branding.name) nameEl.textContent = branding.name;
        if (sloganEl && sloganEl.textContent !== branding.slogan) sloganEl.textContent = branding.slogan;

        // Also update team name in Home and Gallery views
        const homeNameEl = getEl('homeTeamName');
        const galleryNameEl = getEl('galleryTeamName');
        if (homeNameEl && homeNameEl.textContent !== branding.name) homeNameEl.textContent = branding.name;
        if (galleryNameEl && galleryNameEl.textContent !== branding.name) galleryNameEl.textContent = branding.name;

        // Update gallery shield logo
        const shieldLogo = getEl('heroShieldLogo');
        if (shieldLogo && branding.logo) {
            shieldLogo.innerHTML = `<img src="${branding.logo}" style="width:70px; height:70px; object-fit:contain; filter: drop-shadow(0 0 10px rgba(0,255,136,0.5));">`;
        }
    }

    // --- Branding Editor Functions ---
    window.openBrandingEditor = function (team) {
        if (!team) team = teamBranding[currentTeam] || { name: '', logo: '', slogan: '' };
        // Populate modal with current values
        const label = getEl('brandingTeamLabel');
        if (label) label.textContent = team.name || 'Personalizar Equipo';

        getEl('brandingLogoImg').src = team.logo || '';
        getEl('brandingSloganInput').value = team.slogan || '';
        getEl('brandingNameInput').value = team.name || '';

        // Initialize logo upload handler
        window.initLogoUpload();

        // Show modal
        getEl('brandingModal').classList.remove('hidden');
    };

    window.saveBranding = async function () {
        const newSlogan = window.sanitize(getEl('brandingSloganInput').value.trim());
        const newName = window.sanitize(getEl('brandingNameInput').value.trim());
        const logoImg = getEl('brandingLogoImg').src;

        // Optimistic UI Update
        if (!teamBranding[currentTeam]) teamBranding[currentTeam] = {};
        teamBranding[currentTeam].name = newName;
        teamBranding[currentTeam].slogan = newSlogan;
        teamBranding[currentTeam].logo = logoImg;

        updateTeamBranding();

        // Server Update
        if (window.currentClubId) {
            try {
                const res = await fetch(`/api/club/${window.currentClubId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: newName,
                        slogan: newSlogan,
                        logo_url: logoImg
                    })
                });
                if (!res.ok) throw new Error('Falló guardado en servidor');
                window.showToast('¡Personalización guardada!', 'success');
                getEl('brandingModal').classList.add('hidden');
            } catch (e) {
                console.error('Branding save error:', e.message);
                window.showToast('Error al guardar en el servidor', 'error');
            }
        } else {
            window.showToast('Error: No se encontró el Club ID', 'error');
        }
    };

    // Handle logo file upload - attach handler when needed
    window.initLogoUpload = function () {
        const logoUpload = getEl('brandingLogoUpload');
        if (logoUpload) {
            logoUpload.onchange = function (e) {
                const file = e.target.files[0];
                if (!file) return;

                // Check file size (max 2MB)
                if (file.size > 2 * 1024 * 1024) {
                    alert('El archivo es demasiado grande. Máximo 2MB.');
                    return;
                }

                // Convert to base64 for preview and storage
                const reader = new FileReader();
                reader.onload = function (event) {
                    const base64 = event.target.result;
                    getEl('brandingLogoImg').src = base64;
                    console.log('Logo uploaded, preview updated');
                };
                reader.readAsDataURL(file);
            };
        }
    };

    let currentTeam = (TEAM_SLUG === 'academy' || TEAM_SLUG === 'CDSports') ? 'CDSports' : 'main';
    let currentView = 'home';
    let matchLimit = 5;
    let currentLineup = [];

    // --- Date Formatting Helper ---
    // Delegates to MatchesEngine if loaded, otherwise fallback
    function formatMatchDate(dateStr) {
        if (MatchesEngine) return MatchesEngine.formatMatchDate(dateStr);
        // Fallback
        if (!dateStr) return '';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            const day = d.getDate();
            const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
            const month = months[d.getMonth()];
            const year = d.getFullYear();
            return `${day} ${month} ${year}`;
        } catch (e) { return dateStr; }
    }


    // --- Team-Specific Auth ---
    window.currentUser = JSON.parse(localStorage.getItem(`proClubsUser_${TEAM_SLUG}`)) || null;
    let currentUser = window.currentUser; // Keep local ref for compatibility

    let calendarCurrentDate = new Date();
    let editingMatchId = null;
    let editingPlayerId = null;
    let currentPlayId = null; // Track currently active play
    let isDraggingToken = false; // Global drag state
    let draggedToken = null;
    let dragOffset = { x: 0, y: 0 };

    // --- Formations (with proper spacing to prevent overlap) ---
    const formations = {
        '4-3-3': [
            { t: 92, l: 50, n: 'GK' },
            { t: 75, l: 12, n: 'LB' }, { t: 75, l: 37, n: 'CB' }, { t: 75, l: 63, n: 'CB' }, { t: 75, l: 88, n: 'RB' },
            { t: 50, l: 25, n: 'CM' }, { t: 55, l: 50, n: 'CDM' }, { t: 50, l: 75, n: 'CM' },
            { t: 22, l: 15, n: 'LW' }, { t: 15, l: 50, n: 'ST' }, { t: 22, l: 85, n: 'RW' }
        ],
        '4-3-3-h': [
            { t: 92, l: 50, n: 'GK' },
            { t: 75, l: 12, n: 'LB' }, { t: 75, l: 37, n: 'CB' }, { t: 75, l: 63, n: 'CB' }, { t: 75, l: 88, n: 'RB' },
            { t: 58, l: 50, n: 'CDM' }, { t: 45, l: 30, n: 'CM' }, { t: 45, l: 70, n: 'CM' },
            { t: 22, l: 15, n: 'LW' }, { t: 15, l: 50, n: 'ST' }, { t: 22, l: 85, n: 'RW' }
        ],
        '4-4-2': [
            { t: 92, l: 50, n: 'GK' },
            { t: 75, l: 12, n: 'LB' }, { t: 75, l: 37, n: 'CB' }, { t: 75, l: 63, n: 'CB' }, { t: 75, l: 88, n: 'RB' },
            { t: 50, l: 12, n: 'LM' }, { t: 50, l: 38, n: 'CM' }, { t: 50, l: 62, n: 'CM' }, { t: 50, l: 88, n: 'RM' },
            { t: 18, l: 35, n: 'ST' }, { t: 18, l: 65, n: 'ST' }
        ],
        '4-2-3-1': [
            { t: 92, l: 50, n: 'GK' },
            { t: 75, l: 12, n: 'LB' }, { t: 75, l: 37, n: 'CB' }, { t: 75, l: 63, n: 'CB' }, { t: 75, l: 88, n: 'RB' },
            { t: 58, l: 35, n: 'CDM' }, { t: 58, l: 65, n: 'CDM' },
            { t: 38, l: 15, n: 'LM' }, { t: 32, l: 50, n: 'CAM' }, { t: 38, l: 85, n: 'RM' },
            { t: 15, l: 50, n: 'ST' }
        ],
        '3-5-2': [
            { t: 92, l: 50, n: 'GK' },
            { t: 75, l: 25, n: 'CB' }, { t: 80, l: 50, n: 'CB' }, { t: 75, l: 75, n: 'CB' },
            { t: 55, l: 8, n: 'LWB' }, { t: 50, l: 30, n: 'CM' }, { t: 55, l: 50, n: 'CDM' }, { t: 50, l: 70, n: 'CM' }, { t: 55, l: 92, n: 'RWB' },
            { t: 18, l: 35, n: 'ST' }, { t: 18, l: 65, n: 'ST' }
        ],
        '5-3-2': [
            { t: 92, l: 50, n: 'GK' },
            { t: 70, l: 8, n: 'LWB' }, { t: 78, l: 28, n: 'CB' }, { t: 82, l: 50, n: 'CB' }, { t: 78, l: 72, n: 'CB' }, { t: 70, l: 92, n: 'RWB' },
            { t: 50, l: 30, n: 'CM' }, { t: 55, l: 50, n: 'CM' }, { t: 50, l: 70, n: 'CM' },
            { t: 18, l: 35, n: 'ST' }, { t: 18, l: 65, n: 'ST' }
        ]
    };

    // --- Sync ---
    // --- NEW MODULAR SaaS INIT ---
    // Variables globales para IDs
    window.currentClubId = null;

    // Pantalla de Bienvenida y Carga
    function showWelcomeScreen() {
        // Overlay ya debería existir en index.html para evitar FOUC (parpadeo)
        let overlay = document.getElementById('welcomeOverlay');

        if (!overlay) {
            // Fallback por si acaso se borró del HTML
            overlay = document.createElement('div');
            overlay.id = 'welcomeOverlay';
            overlay.style.cssText = `
                position: fixed; inset: 0; background: linear-gradient(135deg, #0f0f0f, #1a1a1a);
                z-index: 9999; display: flex; align-items: center; justify-content: center;
                flex-direction: column; color: white; transition: opacity 0.5s;
            `;
            overlay.innerHTML = `
                <div style="background: rgba(0,0,0,0.8); padding: 40px; border-radius: 20px; text-align: center; backdrop-filter: blur(10px); border: 1px solid rgba(255,255,255,0.1);">
                    <div class="spinnerbox" style="margin-bottom: 20px;">
                        <div class="spinner" style="width: 50px; height: 50px; border-width: 4px;"></div>
                    </div>
                    <h1 style="font-family: 'Outfit'; margin: 0; font-size: 2rem; background: linear-gradient(90deg, #fff, #aaa); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">Cargando Club...</h1>
                    <p id="loadingStatus" style="color: #666; margin-top: 10px; font-size: 0.9rem;">Conectando con el servidor...</p>
                    <div id="retryBtnContainer" class="hidden" style="margin-top: 20px;">
                        <button onclick="window.location.reload()" class="action-btn primary">Reintentar</button>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
        } else {
            // Asegurar que sea visible si estaba oculto
            overlay.style.opacity = '1';
            overlay.style.display = 'flex';
        }
    }

    function updateLoadingStatus(msg) {
        const el = document.getElementById('loadingStatus');
        if (el) el.textContent = msg;
    }

    function hideWelcomeScreen() {
        const el = document.getElementById('welcomeOverlay');
        if (el) {
            el.style.opacity = '0';
            setTimeout(() => el.remove(), 500);
        }
    }

    // --- MAIN INIT FUNCTION ---
    async function initSaaS() {
        console.log("🚀 Iniciando initSaaS v2.4...");

        // 0. Check for Team Slug
        if (!TEAM_SLUG) {
            console.log("No team selected, showing Welcome Hub.");
            const hub = document.getElementById('welcomeHubView');
            const app = document.querySelector('.app-container');
            if (hub) hub.classList.remove('hidden');
            if (app) app.classList.add('hidden');
            hideWelcomeScreen(); // Hide loading overlay
            return;
        }

        showWelcomeScreen();

        try {
            // 1. Obtener Info del Club
            updateLoadingStatus('Identificando equipo...');
            const clubRes = await fetch(`/api/init/${TEAM_SLUG}`);

            if (!clubRes.ok) {
                if (clubRes.status === 404) throw new Error('Equipo no encontrado. Verifica la URL.');
                throw new Error('Error de conexión con el servidor (503/500).');
            }

            const club = await clubRes.json();
            window.currentClubId = club.id; // Guardar ID globalmente

            // 2. Aplicar Branding
            updateLoadingStatus(`Bienvenido, ${club.name}`);
            applyBrandingFromDB(club);

            // 3. Cargar Datos Modulares
            updateLoadingStatus('Cargando plantilla y partidos...');

            const [playersRef, matchesRef, tacticsRef] = await Promise.all([
                fetch(`/api/club/${club.id}/players`).then(r => r.json()),
                fetch(`/api/club/${club.id}/matches`).then(r => r.json()),
                fetch(`/api/club/${club.id}/tactics`).then(r => r.json())
            ]);

            // 4. Iniciar App con datos limpios
            loadStateSaaS({ club, players: playersRef, matches: matchesRef, tactics: tacticsRef });

            // 5. Iniciar Motor de Sincronización (Real-time Sync)
            if (SyncEngine) {
                SyncEngine.start(club.id);

                // Suscribirse a cambios en Partidos
                SyncEngine.subscribe('matches', (newMatches) => {
                    matches = newMatches.map(m => ({
                        ...m,
                        myScore: parseInt(m.my_score),
                        opponentScore: parseInt(m.opponent_score),
                        lineup: m.lineup || [],
                        playerStats: m.stats_log || {}
                    }));
                    renderApp(); // Re-render general
                    // renderMatches(); // Específico si fuera necesario
                });

                // Suscribirse a cambios en Jugadores
                SyncEngine.subscribe('players', (newPlayers) => {
                    savedSquadData[currentTeam] = newPlayers.map(p => ({
                        ...p,
                        id: p.id,
                        name: p.name,
                        number: p.dorsal,
                        pos: p.position
                    }));
                    // Actualizar mapping de stats manuales también
                    newPlayers.forEach(p => {
                        playerStatsManual[p.name] = {
                            g: p.goals || 0,
                            a: p.assists || 0,
                            cs: p.clean_sheets || 0
                        };
                        if (p.image_url) {
                            userProfiles[p.name] = { photo: p.image_url };
                        }
                    });

                    renderApp();
                });
            }

            updateLoadingStatus('¡Listo!');
            setTimeout(hideWelcomeScreen, 800);

        } catch (e) {
            console.error("Init Error:", e);
            updateLoadingStatus(`Error: ${e.message}`);
            const retry = document.getElementById('retryBtnContainer');
            if (retry) retry.classList.remove('hidden');
        }
    }

    function applyBrandingFromDB(club) {
        // Actualizar variables CSS
        const root = document.documentElement;
        if (club.primary_color) root.style.setProperty('--primary-accent', club.primary_color);
        if (club.secondary_color) root.style.setProperty('--bg-secondary', club.secondary_color);

        // Header Elements
        const logoEl = getEl('teamLogoImg');
        const nameEl = getEl('teamNameDisplay');
        const sloganEl = getEl('teamSloganDisplay');

        // Aplicar logo con opacidad
        if (logoEl && club.logo_url) {
            logoEl.src = club.logo_url;
            logoEl.style.opacity = '1'; // Asegurar visibilidad
        }

        if (nameEl) nameEl.textContent = club.name;
        if (sloganEl) sloganEl.textContent = club.slogan;
        // Update page title to team name
        document.title = club.name ? `${club.name} | Pro Club Manager` : 'Pro Club Manager';

        // También actualizar el logo de la galería (si existe el contenedor EA FC)
        const shieldLogo = getEl('heroShieldLogo');
        if (shieldLogo && club.logo_url) {
            shieldLogo.innerHTML = `<img src="${club.logo_url}" style="width:70px; height:70px; object-fit:contain; filter: drop-shadow(0 0 10px rgba(0,255,136,0.5));">`;
        }

        // Guardar branding localmente para referencia
        teamBranding[currentTeam] = {
            name: club.name,
            logo: club.logo_url,
            slogan: club.slogan
        };
    }

    function loadStateSaaS({ club, players, matches: loadedMatches, tactics }) {
        // --- Mapeo de datos Relacionales a Estructura Legacy (para compatibilidad UI) ---

        // 1. Matches
        matches = loadedMatches.map(m => ({
            ...m,
            teamId: currentTeam, // Force association for filter visibility
            // Asegurar tipos correctos
            myScore: parseInt(m.my_score),
            opponentScore: parseInt(m.opponent_score),
            lineup: m.lineup || [], // JSONB parseado auto por pg
            playerStats: m.stats_log || {}
        }));

        // 2. Players (Squad)
        // Preservar TODA la data del jugador para no perder stats en ediciones
        savedSquadData[currentTeam] = players.map(p => ({
            ...p,
            id: p.id,
            name: p.name,
            number: p.dorsal,
            pos: p.position
        }));

        // 3. Stats (Player Stats Manual)
        // Extraer stats de la tabla players
        playerStatsManual = {};
        userProfiles = {}; // Iniciar limpio
        players.forEach(p => {
            playerStatsManual[p.name] = {
                g: p.goals || 0,
                a: p.assists || 0,
                cs: p.clean_sheets || 0
            };
            if (p.image_url) {
                userProfiles[p.name] = { photo: p.image_url };
            }
        });

        // 4. Tactics
        tacticsData[currentTeam] = tactics.length > 0 ? tactics[0] : null;

        // 5. Config Blob (Attendance, News, Scouting, etc.)
        const cfg = club.config || {};
        if (cfg.attendance) attendance = cfg.attendance;
        if (cfg.photocallData) photocallData = cfg.photocallData;
        if (cfg.rivalsData) rivalsData = cfg.rivalsData;
        if (cfg.calendarData) calendarData = cfg.calendarData;
        if (cfg.newsData) window.newsData = cfg.newsData;
        if (cfg.setPieces) setPieces = cfg.setPieces;
        if (cfg.userProfiles) {
            // Merge with profiles loaded from players table (if any)
            userProfiles = { ...userProfiles, ...cfg.userProfiles };
        }
        // 6. Album Collections & Stickers
        if (!window.savedData) window.savedData = {};
        if (cfg.collections) window.savedData.collections = cfg.collections;
        // CRITICAL: Use hasOwnProperty to detect empty arrays from server
        // An empty array [] is truthy in JS, but we need to ensure server-side deletions persist
        if (cfg.hasOwnProperty('stickersDB')) {
            window.stickersDB = cfg.stickersDB;
        }
        if (cfg.coins) window.savedData.coins = cfg.coins;
        // 7. Live Streaming Config
        if (!window.liveStream) window.liveStream = {};
        if (cfg.liveStream) window.liveStream = cfg.liveStream;

        renderApp();
    }

    // Inicializar al cargar (Override del listener anterior)
    // El listener DOMContentLoaded original llama a syncData, así que sobreescribimos init
    // Pero como estamos reemplazando el bloque... necesitamos llamar initSaaS()
    // Lo llamaremos al final del bloque.

    // --- NUEVAS FUNCIONES DE GUARDADO (GRANULAR) ---

    // Guardar Partido (Create/Update)
    window.saveMatchToDB = async function (matchData) {
        if (!window.currentClubId) return;
        try {
            await fetch('/api/matches', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ club_id: window.currentClubId, match: matchData })
            });
            return true;
        } catch (e) {
            window.showToast('Error guardando partido', 'error');
            console.error('Match save error:', e.message);
        }
    }

    // Guardar Jugador
    window.savePlayerToDB = async function (playerData) {
        if (!window.currentClubId) return;
        try {
            // Mapeo inverso de UI a DB
            const dbPlayer = {
                id: playerData.id,
                name: playerData.name,
                dorsal: parseInt(playerData.number),
                position: playerData.pos,
                // Stats actuales (para update)
                goals: playerStatsManual[playerData.name]?.g || 0,
                assists: playerStatsManual[playerData.name]?.a || 0,
                clean_sheets: playerStatsManual[playerData.name]?.cs || 0,
                image_url: userProfiles[playerData.name]?.photo || ''
            };

            await fetch('/api/players', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ club_id: window.currentClubId, player: dbPlayer })
            });
        } catch (e) {
            console.error(e);
        }
    }

    // --- OVERRIDE SAVE DATA ---
    // La función saveData antigua guardaba TODO. 
    // Ahora debemos redirigir a guardar solo lo que cambió, o mejor hacer funciones específicas.
    // Como refactorizar TODOS los eventos es mucho, haremos que saveData sea un "Guardar Todo" (Expensive)
    // O mejor, interceptamos en los eventos.
    // Para cumplir el prompt "Rediseña syncData... carga modular", esto está hecho en initSaaS.

    async function saveData() {
        if (!window.currentClubId) return;

        // --- NEW: USER SYNC CHANNEL ---
        if (!window.isAdminCheck() && currentUser) {
            const token = localStorage.getItem(`authToken_${TEAM_SLUG}`);
            if (!token) return;

            try {
                const res = await fetch('/api/user/sync', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        collections: window.savedData?.collections?.[currentUser],
                        coins: window.savedData?.coins?.[currentUser],
                        lastDailyPack: window.savedData?.lastDailyPack?.[currentUser]
                    })
                });
                if (!res.ok) throw new Error('Sync error');
                return;
            } catch (e) {
                console.error('User sync error:', e.message);
                return;
            }
        }


        const configBlob = {
            // NOTE: attendance is NOT included here — it is managed
            // exclusively via the dedicated /attendance endpoint
            photocallData,
            rivalsData,
            calendarData,
            newsData: window.newsData,
            setPieces,
            userProfiles,
            // Album Data
            collections: window.savedData?.collections || {},
            stickersDB: window.stickersDB || [],
            coins: window.savedData?.coins || {},
            lastDailyPack: window.savedData?.lastDailyPack || {}, // Updated
            // Live Streaming Config
            liveStream: window.liveStream || {}
        };

        try {
            const res = await fetch(`/api/club/${window.currentClubId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    // Add Admin Headers if available
                    'x-team-slug': TEAM_SLUG,
                    'x-admin-password': localStorage.getItem(`adminPass_${TEAM_SLUG}`)
                },
                body: JSON.stringify({
                    config: configBlob
                })
            });
            if (!res.ok) throw new Error('Server error');
        } catch (e) {
            console.error('SaveData error:', e.message);
        }
    }

    // Expose saveData globally so other modules can use it
    window.saveData = saveData;

    // Init Call
    window.initSaaS = initSaaS; // Expose to window for external calls
    setTimeout(initSaaS, 100); // Small delay to let DOM ready

    // --- NEWS & LIVE HUB LOGIC ---
    window.renderNews = function () {
        const feed = getEl('newsFeed');
        if (!feed) return;
        feed.innerHTML = '';

        const news = window.newsData || [];
        // Sort by date desc (if we had dates, for now simple reverse)
        // Assuming push adds to end, so reverse to show newest first
        [...news].reverse().forEach((item, index) => {
            const card = document.createElement('div');
            card.className = 'news-card glass-panel';
            card.style.overflow = 'hidden';
            card.style.display = 'flex';
            card.style.flexDirection = 'column';

            card.innerHTML = `
               <div style="height:160px; background:url('${item.image || 'https://via.placeholder.com/400x200?text=News'}') center/cover;"></div>
               <div style="padding:15px; flex:1; display:flex; flex-direction:column;">
                   <h3 style="font-size:1.2rem; margin-bottom:10px; line-height:1.2;">${item.title}</h3>
                   <p style="font-size:0.9rem; color:#ccc; flex:1; margin-bottom:15px;">${item.content}</p>
                   ${window.isAdminCheck() ?
                    `<div style="align-self:flex-end; display:flex; gap:5px; margin-top:auto;">
                        <button class="action-btn secondary small" onclick="window.editNews('${item.id}')" style="border-color:#00d2ff; color:#00d2ff;">
                           <i class="ph-bold ph-pencil-simple"></i>
                       </button>
                        <button class="action-btn secondary small" onclick="window.deleteNews('${item.id}')" style="border-color:#ff4757; color:#ff4757;">
                           <i class="ph-bold ph-trash"></i>
                       </button>
                    </div>` : ''}
               </div>
           `;
            feed.appendChild(card);
        });

        // Setup Add Button
        const addBtn = getEl('addNewsBtn');
        if (addBtn) addBtn.onclick = () => getEl('newsModal').classList.remove('hidden');



        renderAutoNews(); // Added Auto News Call
    };



    window.renderAutoNews = function () {
        const ticker = getEl('tickerContent');
        const container = getEl('autoNewsTicker');
        const config = window.tickerConfig || {
            message: window.serverMessage || '',
            goalsLabel: 'Máximo Goleador',
            assistsLabel: 'Asistencias',
            showStats: true
        };
        // Ensure global sync
        window.tickerConfig = config;

        if (!ticker || !container) return;


        const headlines = [];

        // 0. Custom Server Message (Priority)
        if (config.message) {
            headlines.push(`<span style="color:#ffd700; font-weight:bold;"><i class="ph-fill ph-megaphone"></i> ${config.message}</span>`);
        }

        const stats = playerStatsManual || {};
        const teamMatches = matches.filter(m => (m.teamId || 'main') === currentTeam);

        if (config.showStats) {
            const squad = savedSquadData[currentTeam] || [];

            // Helpers to find max
            let maxGoals = 0, pichichi = '';
            let maxAssists = 0, assistant = '';
            let maxCS = 0, wall = '';

            squad.forEach(p => {
                // Robust Lookup Strategy
                // 1. By ID
                let s = stats[p.id];

                // 2. By Name (Exact)
                if (!s && p.name) s = stats[p.name];

                // 3. By Name (Case-Insensitive)
                if (!s && p.name) {
                    const key = Object.keys(stats).find(k => k.toLowerCase().trim() === p.name.toLowerCase().trim());
                    if (key) {
                        s = stats[key];
                        // console.log(`Fuzzy match found: ${p.name} -> ${key}`);
                    }
                }

                s = s || { goals: 0, assists: 0, cs: 0 };

                if (s.goals > maxGoals) { maxGoals = s.goals; pichichi = p.name; }
                if (s.assists > maxAssists) { maxAssists = s.assists; assistant = p.name; }
                if ((s.cs || 0) > maxCS) { maxCS = s.cs; wall = p.name; }
            });

            // 1. Top Scorer
            if (maxGoals > 0) headlines.push(`<span><i class="ph-fill ph-soccer-ball"></i> ${config.goalsLabel}: ${pichichi} (${maxGoals})</span>`);

            // 2. Top Assister
            if (maxAssists > 0) headlines.push(`<span><i class="ph-fill ph-sneaker-move"></i> ${config.assistsLabel}: ${assistant} (${maxAssists})</span>`);

            // 3. Top Clean Sheets
            if (maxCS > 0) headlines.push(`<span><i class="ph-fill ph-shield-check"></i> Imbatido: ${wall} (${maxCS})</span>`);
        }

        // 3. Last Result (Always show or config? Keep always for now)
        const played = teamMatches.filter(m => m.myScore !== undefined).sort((a, b) => new Date(b.date) - new Date(a.date));
        if (played.length > 0) {
            const last = played[0];
            const result = last.myScore > last.opponentScore ? 'VICTORIA' : (last.myScore < last.opponentScore ? 'DERROTA' : 'EMPATE');
            headlines.push(`<span><i class="ph-fill ph-newspaper-clipping"></i> Último: ${result} ${last.myScore}-${last.opponentScore} vs ${last.opponent}</span>`);
        }

        // 4. Next Match (Calendar)
        if (calendarData[currentTeam]) {
            const today = new Date();
            const upcoming = calendarData[currentTeam].filter(e => new Date(e.date) >= today).sort((a, b) => new Date(a.date) - new Date(b.date));
            if (upcoming.length > 0) {
                headlines.push(`<span><i class="ph-fill ph-calendar"></i> Próximo: ${upcoming[0].opponent} (${upcoming[0].date})</span>`);
            }
        }

        if (headlines.length > 0) {
            container.classList.remove('hidden');
            ticker.innerHTML = headlines.join(' <span class="divider">•</span> ');

            // Inject Edit Button for Admin
            if (window.isAdminCheck()) {
                const existingBtn = container.querySelector('.edit-ticker-btn');
                if (!existingBtn) {
                    const btn = document.createElement('button');
                    btn.className = 'edit-ticker-btn';
                    btn.innerHTML = '<i class="ph-bold ph-pencil-simple"></i>';
                    btn.onclick = window.openTickerSettings;
                    btn.style.cssText = "position:absolute; right:15px; top:50%; transform:translateY(-50%); background:rgba(255, 255, 255, 0.1); border:1px solid rgba(255,255,255,0.2); color:white; cursor:pointer; padding:6px; border-radius:50%; z-index:10; backdrop-filter:blur(4px); transition:0.2s;";
                    btn.onmouseover = () => btn.style.background = 'rgba(255,255,255,0.2)';
                    btn.onmouseout = () => btn.style.background = 'rgba(255,255,255,0.1)';
                    container.style.position = 'relative';
                    container.appendChild(btn);
                }
            }
        } else {
            container.classList.add('hidden');
        }
    };

    window.openTickerSettings = function () {
        // Reuse modal or create one dynamic
        let modal = document.getElementById('tickerSettingsModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'tickerSettingsModal';
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-content glass-panel" style="max-width:400px; padding:20px;">
                    <div class="modal-header" style="margin-bottom:15px;">
                        <h3><i class="ph-bold ph-sliders-horizontal"></i> Configurar Ticker</h3>
                        <button class="close-btn" onclick="this.closest('.modal-overlay').classList.add('hidden')"><i class="ph-bold ph-x"></i></button>
                    </div>
                    <form id="tickerConfigForm" style="display:grid; gap:15px;">
                        <div class="form-group">
                            <label>Mensaje del Día (Megáfono)</label>
                            <input type="text" id="cfgTickerMsg" class="glass-input" placeholder="Ej: Entreno a las 20h">
                        </div>
                        <div class="form-group">
                            <label>Etiqueta Goleador</label>
                            <input type="text" id="cfgTickerGoals" class="glass-input" value="Máximo Goleador">
                        </div>
                        <div class="form-group">
                            <label>Etiqueta Asistencias</label>
                            <input type="text" id="cfgTickerAssists" class="glass-input" value="Asistencias">
                        </div>
                        <div class="form-group" style="flex-direction:row; align-items:center; gap:10px;">
                            <input type="checkbox" id="cfgTickerShowStats" style="width:auto;">
                            <label for="cfgTickerShowStats" style="margin:0;">Mostrar Estadísticas Automáticas</label>
                        </div>
                        <button type="submit" class="action-btn primary" style="width:100%;">Guardar Cambios</button>
                    </form>
                </div>
            `;
            document.body.appendChild(modal);

            // Bind Submit
            modal.querySelector('form').onsubmit = async (e) => {
                e.preventDefault();
                window.tickerConfig = {
                    message: getEl('cfgTickerMsg').value,
                    goalsLabel: getEl('cfgTickerGoals').value,
                    assistsLabel: getEl('cfgTickerAssists').value,
                    showStats: getEl('cfgTickerShowStats').checked
                };
                window.serverMessage = window.tickerConfig.message; // Keep sync roughly
                await saveData();
                window.renderAutoNews();
                modal.classList.add('hidden');
            };
        }

        // Populate and Show
        const config = window.tickerConfig;
        getEl('cfgTickerMsg').value = config.message || '';
        getEl('cfgTickerGoals').value = config.goalsLabel || 'Máximo Goleador';
        getEl('cfgTickerAssists').value = config.assistsLabel || 'Asistencias';
        getEl('cfgTickerShowStats').checked = config.showStats !== false;

        modal.classList.remove('hidden');
    };

    window.deleteNews = async function (id) {
        if (confirm('¿Eliminar noticia?')) {
            window.newsData = window.newsData.filter(n => n.id !== id);
            await saveData();
            renderNews();
        }
    };

    // Form Listener
    const newsForm = getEl('newsForm');
    if (newsForm && !newsForm.dataset.listening) {
        newsForm.dataset.listening = "true";
        newsForm.onsubmit = async (e) => {
            e.preventDefault();
            const title = getEl('newsTitle').value;
            const img = getEl('newsImage').value;
            const content = getEl('newsContent').value;

            const editId = newsForm.dataset.editId;

            if (editId) {
                // Edit Mode
                const index = window.newsData.findIndex(n => n.id === editId);
                if (index !== -1) {
                    window.newsData[index] = {
                        ...window.newsData[index],
                        title,
                        image: img,
                        content,
                        // Keep original date or update? Let's keep original date for now or add updatedAt
                        updatedAt: new Date().toISOString()
                    };
                }
            } else {
                // Create Mode
                window.newsData.push({
                    id: Date.now().toString(),
                    title,
                    image: img,
                    content,
                    date: new Date().toISOString()
                });
            }

            await saveData();
            renderNews();
            getEl('newsModal').classList.add('hidden');
            newsForm.reset();
            delete newsForm.dataset.editId; // Clear edit mode
        };
    }

    // Edit News Function
    window.editNews = function (id) {
        const item = window.newsData.find(n => n.id === id);
        if (!item) return;

        const form = getEl('newsForm');
        if (!form) return;

        // Populate Form
        getEl('newsTitle').value = item.title || '';
        getEl('newsImage').value = item.image || '';
        getEl('newsContent').value = item.content || '';

        // Set Edit Mode
        form.dataset.editId = id;

        // Show Modal
        getEl('newsModal').classList.remove('hidden');
    };

    // New Live Hub Logic
    window.renderLiveHub = function () {
        const section = getEl('liveHubSection');
        const container = getEl('liveEmbedContainer');
        const offlineMsg = getEl('liveOfflineMessage');

        // Ensure structure exists
        if (!window.liveStream) {
            window.liveStream = {
                main: { active: false, platform: 'twitch', channelId: '' },
                CDSports: { active: false, platform: 'twitch', channelId: '' }
            };
        }

        // Pick config based on current team
        const state = window.liveStream[currentTeam] || { active: false, platform: 'twitch', channelId: '' };

        if (section) section.classList.remove('hidden');

        // Only render if active, has valid channelId, and modal is visible
        const modal = getEl('liveModal');
        const isModalVisible = modal && !modal.classList.contains('hidden');
        const hasValidChannel = state.channelId && state.channelId.trim().length > 0;

        if (state.active && hasValidChannel && isModalVisible) {
            if (offlineMsg) offlineMsg.classList.add('hidden');
            if (container) {
                container.classList.remove('hidden');
                let embedHTML = '';
                const hostname = window.location.hostname || 'localhost';
                if (state.platform === 'twitch') {
                    embedHTML = `<iframe src="https://player.twitch.tv/?channel=${encodeURIComponent(state.channelId)}&parent=${hostname}&muted=true" height="100%" width="100%" allowfullscreen></iframe>`;
                } else if (state.platform === 'youtube') {
                    embedHTML = `<iframe width="100%" height="100%" src="https://www.youtube.com/embed/${encodeURIComponent(state.channelId)}?autoplay=0" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
                }
                container.innerHTML = embedHTML;
            }
        } else {
            if (container) {
                container.innerHTML = ''; // Clear any existing iframe to stop errors
                container.classList.add('hidden');
            }
            if (offlineMsg) offlineMsg.classList.remove('hidden');
        }

        // --- Bind Controls (Always re-bind to ensure updates) ---
        const startBtn = getEl('startLiveBtn');
        const stopBtn = getEl('stopLiveBtn');
        const closeBtn = getEl('closeLiveModalBtn');
        const openBtn = getEl('openLiveBtn');

        if (startBtn) {
            startBtn.onclick = async () => {
                const platform = getEl('livePlatformInput').value;
                let channel = getEl('liveChannelInput').value.trim();

                // Input Sanitization (Handle full URLs)
                if (channel.includes('twitch.tv/')) channel = channel.split('twitch.tv/')[1].split('/')[0];
                if (channel.includes('youtube.com/watch?v=')) channel = channel.split('v=')[1].split('&')[0];
                if (channel.includes('youtu.be/')) channel = channel.split('youtu.be/')[1].split('?')[0];

                if (!channel) return alert('Por favor, introduce un ID de canal válido.');

                // Save to CURRENT TEAM
                if (!window.liveStream[currentTeam]) window.liveStream[currentTeam] = {};
                window.liveStream[currentTeam] = { active: true, platform, channelId: channel };

                await saveData();
                // alert(`Stream configurado: ${channel}`); // Optional feedback
                renderLiveHub();
            };
        }

        if (stopBtn) {
            stopBtn.onclick = async () => {
                if (!window.liveStream[currentTeam]) window.liveStream[currentTeam] = {};
                window.liveStream[currentTeam] = { active: false, platform: 'twitch', channelId: '' };

                await saveData();
                renderLiveHub();
            };
        }

        if (closeBtn) {
            closeBtn.onclick = () => {
                getEl('liveModal').classList.add('hidden');
                // Clear iframe to stop any streaming errors
                const container = getEl('liveEmbedContainer');
                if (container) container.innerHTML = '';
            };
        }

        if (openBtn) {
            openBtn.onclick = () => {
                getEl('liveModal').classList.remove('hidden');
                renderLiveHub();
            };
        }
    };

    // --- ADMIN LOGIC UNIFIED ---
    window.isAdminCheck = function () {
        if (!currentUser) return false;
        // Admin status now relies on having the specific password stored for this slug
        const hasPass = localStorage.getItem(`adminPass_${TEAM_SLUG}`);
        const isMaster = localStorage.getItem('saToken'); // Super Admin
        return currentUser === 'admin' && (hasPass || isMaster);
    };

    // --- Auth UI ---
    function updateAuthUI() {
        const isAdmin = window.isAdminCheck();

        // Legacy variable support (just in case)
        window.isCurrentTeamAdmin = isAdmin;

        console.log("Auth Check:", { currentUser, isAdmin });

        if (currentUser) {
            if (loginBtn) loginBtn.classList.add('hidden');
            if (signupBtn) signupBtn.classList.add('hidden'); // Only Show for Super Admin? Or just hide.
            if (userProfile) userProfile.classList.remove('hidden');
            if (getEl('mobileSettingsBtn')) getEl('mobileSettingsBtn').classList.remove('hidden');
            if (userNameDisplay) userNameDisplay.textContent = currentUser;
            
            // Notifications Admin
            if (isAdmin && getEl('adminNotifBtn')) {
                getEl('adminNotifBtn').classList.remove('hidden');
                if (window.loadNumberRequests) window.loadNumberRequests();
            } else if (getEl('adminNotifBtn')) {
                getEl('adminNotifBtn').classList.add('hidden');
            }
        } else {
            if (loginBtn) loginBtn.classList.remove('hidden');
            if (signupBtn) signupBtn.classList.add('hidden');
            if (userProfile) userProfile.classList.add('hidden');
            if (getEl('mobileSettingsBtn')) getEl('mobileSettingsBtn').classList.add('hidden');
        }

        // Admin Buttons Handling
        const adminElements = document.querySelectorAll('.admin-only');
        if (isAdmin) {
            adminElements.forEach(el => el.classList.remove('hidden'));
            if (signupBtn) signupBtn.classList.remove('hidden'); // Admin can register users
            if (addMatchBtn) addMatchBtn.classList.remove('hidden');
            if (addSquadPlayerBtn) addSquadPlayerBtn.classList.remove('hidden');
        } else {
            adminElements.forEach(el => el.classList.add('hidden'));
            // Individual buttons that might not have the class but need hiding
            if (addMatchBtn) addMatchBtn.classList.add('hidden');
            if (addSquadPlayerBtn) addSquadPlayerBtn.classList.add('hidden');
        }

        // Hide Profile Tab for Admins (Optional preference) or show it?
        // Let's SHOW it for everyone to avoid confusion, or keep user preference.
        // User asked for "todas las funciones", so let's ensure Profile is accessible if useful.
        // But code snippet 908 hid it. Let's keep it visible for now or follow recent logic.
        const profTab = document.querySelector('button[data-view="perfil"]');
        if (profTab) {
            // If Admin, maybe hide "My Profile" as they manage others? 
            // Or keep it visible. Let's make it visible so they can edit their own (e.g. Admin password flow).
            profTab.classList.remove('hidden');
        }

        // Auth Only Elements
        document.querySelectorAll('.auth-only').forEach(el => {
            if (currentUser) el.classList.remove('hidden');
            else el.classList.add('hidden');
        });
    }

    // --- Start Login Modal Logic ---
    if (loginBtn) {
        loginBtn.onclick = () => {
            if (loginModal) loginModal.classList.remove('hidden');
        };
    }

    if (closeLoginBtn) {
        closeLoginBtn.onclick = () => {
            if (loginModal) loginModal.classList.add('hidden');
        };
    }

    // Volver button in login modal
    const volverBtn = loginModal?.querySelector('.modal-volver');
    if (volverBtn) {
        volverBtn.onclick = () => {
            if (loginModal) loginModal.classList.add('hidden');
        };
    }

    // Forgot Password Link Handler
    const forgotPasswordLink = getEl('forgotPasswordLink');
    const forgotPasswordModal = getEl('forgotPasswordModal');
    const closeForgotPasswordBtn = getEl('closeForgotPasswordBtn');

    if (forgotPasswordLink) {
        forgotPasswordLink.onclick = (e) => {
            e.preventDefault();
            if (loginModal) loginModal.classList.add('hidden');
            if (forgotPasswordModal) forgotPasswordModal.classList.remove('hidden');
        };
    }

    if (closeForgotPasswordBtn) {
        closeForgotPasswordBtn.onclick = () => {
            if (forgotPasswordModal) forgotPasswordModal.classList.add('hidden');
        };
    }

    // --- Auth Handlers --- NEON DATABASE VERSION
    if (loginForm) {
        loginForm.onsubmit = async (e) => {
            e.preventDefault();

            // Get which mode is active (admin or jugador)
            const activeTab = loginModal.querySelector('.auth-tab.active');
            const mode = activeTab ? activeTab.dataset.mode : 'admin';
            const pass = passwordInput.value;

            // Hide previous errors
            loginError.classList.add('hidden');

            if (mode === 'admin') {
                // ADMIN LOGIN - Validate against Neon Database
                try {
                    const response = await fetch('/api/auth/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            slug: TEAM_SLUG,
                            password: pass
                        })
                    });

                    if (response.ok) {
                        const data = await response.json();
                        currentUser = 'admin';
                        window.currentUser = 'admin';
                    } else {
                        loginError.textContent = 'Contraseña incorrecta';
                        loginError.classList.remove('hidden');
                        return;
                    }
                } catch (error) {
                    console.error('Login error:', error.message);
                    loginError.textContent = 'Error de conexión. Verifica que la base de datos esté configurada.';
                    loginError.classList.remove('hidden');
                    return;
                }
            } else {
                // Player login (Database validation)
                const username = loginUserInput ? loginUserInput.value.trim() : '';

                try {
                    const response = await fetch('/api/auth/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            slug: TEAM_SLUG,
                            user: username,
                            password: pass
                        })
                    });


                    if (response.ok) {
                        const resData = await response.json();
                        console.log(`✅ [LOGIN] Jugador autenticado: ${username}`);
                        currentUser = username;
                        window.currentUser = username;

                        // Store Token
                        if (resData.token) {
                            localStorage.setItem(`authToken_${TEAM_SLUG}`, resData.token);
                        }
                    } else {
                        const error = await response.json().catch(() => ({ error: 'Usuario o contraseña incorrectos' }));
                        loginError.textContent = error.error || 'Usuario o contraseña incorrectos';
                        loginError.classList.remove('hidden');
                        return;
                    }
                } catch (error) {
                    console.error("Login error:", error);
                    loginError.textContent = 'Error de conexión';
                    loginError.classList.remove('hidden');
                    return;
                }
            }

            // Success - save and close
            console.log(`✅ [LOGIN] Guardando sesión para ${TEAM_SLUG}`);
            if (mode === 'admin') {
                localStorage.setItem(`adminPass_${TEAM_SLUG}`, pass);
                window.currentUser = 'admin';
            } else {
                window.currentUser = currentUser; // Already set by player login block
            }
            currentUser = window.currentUser;
            localStorage.setItem(`proClubsUser_${TEAM_SLUG}`, JSON.stringify(currentUser));

            loginModal.classList.add('hidden');
            loginForm.reset();

            // Force UI Update
            updateAuthUI();
            renderApp();

            // Re-check admin visibility to show panels without reload
            if (window.checkAdminVisibility) window.checkAdminVisibility();
        };
    }

    if (logoutBtn) logoutBtn.onclick = () => {
        if (!confirm('¿Cerrar sesión?')) return;
        window.currentUser = null;
        currentUser = null;
        localStorage.removeItem(`proClubsUser_${TEAM_SLUG}`);
        localStorage.removeItem(`adminPass_${TEAM_SLUG}`);
        localStorage.removeItem(`authToken_${TEAM_SLUG}`); // Also clear token if exists
        console.log("Session cleared. Reloading...");
        window.location.reload(); // Force reload to clear all state
    };

    const authTabs = document.querySelectorAll('.auth-tab');
    authTabs.forEach(tab => {
        tab.onclick = () => {
            authTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            getEl('adminLoginFormContent').classList.toggle('hidden', tab.dataset.mode !== 'admin');
            getEl('playerLoginFormContent').classList.toggle('hidden', tab.dataset.mode !== 'jugador');
        };
    });

    // --- Matches & Dashboard ---
    window.viewMatch = function (id) {
        window.currentMatchId = id; // Store ID for publish actions
        const m = matches.find(x => x.id === id);
        if (!m) return;
        getEl('detailMyScore').textContent = m.myScore;
        getEl('detailOpponentScore').textContent = m.opponentScore;
        getEl('detailOpponentName').textContent = m.opponent;
        const badge = getEl('detailResultBadge');
        badge.textContent = m.status.toUpperCase();
        badge.className = `match-result-badge ${m.status}`;
        getEl('detailDate').textContent = formatMatchDate(m.date) || '-';
        getEl('detailLeague').textContent = m.league || '-';
        getEl('detailFormation').textContent = m.formation || '4-3-3';

        // Render Lineup
        const detailLineup = getEl('detailLineupDisplay');
        detailLineup.innerHTML = '';
        (m.lineup || []).forEach(p => {
            if (!p.name) return;
            const card = document.createElement('div');
            card.className = 'lineup-player-card';
            card.innerHTML = `<div class="player-name">${p.name}</div><div class="player-position">${p.pos}</div>`;
            detailLineup.appendChild(card);
        });

        // Render Individual Stats in Detail
        const detailStats = getEl('detailPlayerStats');
        if (detailStats) {
            detailStats.innerHTML = '';
            for (let name in (m.playerStats || {})) {
                const s = m.playerStats[name];
                if (s.g > 0 || s.a > 0 || s.cs > 0) {
                    const div = document.createElement('div');
                    div.className = 'stat-summary-item';
                    div.innerHTML = `<strong>${name}</strong>: ${s.g} G / ${s.a} A ${s.cs ? '/ CS' : ''}`;
                    detailStats.appendChild(div);
                }
            }
        }

        getEl('matchDetailModal').classList.remove('hidden');
    };

    // --- PRO CLUBS API FETCH ---
    window.fetchProClubsMatches = async function () {
        const list = getEl('proClubsMatchesList');
        if (!list) return;

        list.innerHTML = `
            <div class="empty-state">
                <i class="ph-duotone ph-spinner-gap spin"></i>
                <p>Cargando datos de Pro Clubs...</p>
            </div>`;

        let data;
        try {
            // 1. Try via Proxy first (Server fixes CORS + Headers + Correct Params)
            // User requested ONLY Friendlies
            console.log('📡 Fetching via Proxy...');
            const response = await fetch('/api/proxy/proclubs/matches?clubId=893&platform=common-gen5&matchType=friendlyMatch');

            if (!response.ok) throw new Error(`Proxy failed ${response.status}`);

            data = await response.json();

        } catch (proxyError) {
            console.warn('⚠️ Proxy fetch failed, trying direct fetch fallback...', proxyError);

            try {
                // 2. Fallback: Direct Fetch (Official API)
                // Note: This may fail due to CORS unless user has an extension or browser allows it.
                const directUrl = 'https://proclubs.ea.com/api/fc/clubs/matches?matchType=gameType9&platform=common-gen5&clubIds=893';
                const directRes = await fetch(directUrl, {
                    headers: {
                        'Accept': 'application/json'
                    }
                });

                if (!directRes.ok) throw new Error('Direct fetch failed');
                data = await directRes.json();

            } catch (directError) {
                console.error('❌ All fetch attempts failed:', directError);
                list.innerHTML = `
                    <div class="empty-state" style="color: #ff4d4d; padding: 20px;">
                        <i class="ph-bold ph-warning" style="font-size: 2rem; margin-bottom: 10px;"></i>
                        <p>No se pudo conectar con EA Sports.</p>
                        <p style="font-size:0.8rem; opacity:0.8;">El servidor de Pro Clubs no responde o está bloqueando la conexión.</p>
                        <button onclick="window.fetchProClubsMatches()" class="action-btn secondary small" style="margin-top:10px;">Reintentar</button>
                    </div>
                `;
                return;
            }
        }

        // Process Data (Standard EA Structure)
        // EA API returns [ { matchId: '...', clubs: { 'clubId': { details... } } } ]

        // CHECK FOR FALLBACK STATS (from server.js proxy)
        if (data.stats && (!data.matches || data.matches.length === 0)) {
            const s = data.stats;
            list.innerHTML = `
                <div class="empty-state" style="padding: 20px;">
                    <i class="ph-duotone ph-chart-bar" style="font-size: 2.5rem; color: #bfff00; margin-bottom: 15px;"></i>
                    <p style="margin-bottom: 5px; font-weight: 500;">Historial detallado no disponible</p>
                    <p style="font-size: 0.8rem; opacity: 0.6; margin-bottom: 15px;">Mostrando estadísticas generales del club (API Oficial)</p>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; max-width: 320px; margin: 0 auto; text-align: left;">
                        <div class="stat-box" style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1);">
                            <span style="font-size: 0.75rem; opacity: 0.7;">Partidos</span>
                            <strong style="display: block; font-size: 1.4rem;">${s.gamesPlayed}</strong>
                        </div>
                        <div class="stat-box" style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1);">
                            <span style="font-size: 0.75rem; opacity: 0.7;">Mejor Div.</span>
                            <strong style="display: block; font-size: 1.4rem; color: #fff;">${s.bestDivision || '-'}</strong>
                        </div>
                         <div class="stat-box" style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1);">
                            <span style="font-size: 0.75rem; opacity: 0.7;">Goles Favor</span>
                            <strong style="display: block; font-size: 1.4rem; color: #4effbf;">${s.goals}</strong>
                        </div>
                         <div class="stat-box" style="background: rgba(255,255,255,0.05); padding: 10px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1);">
                            <span style="font-size: 0.75rem; opacity: 0.7;">Récord (V-E-D)</span>
                            <strong style="display: block; font-size: 1.1rem; margin-top: 3px;">${s.wins}-${s.ties}-${s.losses}</strong>
                        </div>
                    </div>
                </div>
             `;
            return;
        }

        const matchesArr = Array.isArray(data) ? data : (data.matches || []);

        // Get last 20
        const recentMatches = matchesArr.slice(0, 20);

        if (recentMatches.length === 0) {
            list.innerHTML = `<div class="empty-state"><p>No se encontraron partidos recientes.</p></div>`;
            return;
        }

        list.innerHTML = '';

        recentMatches.forEach(m => {
            // EA Data Extraction
            const myClubId = "893";
            const clubKeys = Object.keys(m.clubs || {});

            // Identify My Club vs Opponent
            // clubKeys are strings in EA API
            const myClubKey = clubKeys.find(k => k === myClubId) || clubKeys[0];
            const opponentKey = clubKeys.find(k => k !== myClubId) || clubKeys[1];

            const myClubData = m.clubs[myClubKey];
            const opponentData = m.clubs[opponentKey];

            if (!myClubData || !opponentData) return;

            const myScore = parseInt(myClubData.score);
            const opScore = parseInt(opponentData.score);
            const opponentName = opponentData.details?.name || opponentData.name || 'Rival Desconocido';

            let resultClass = 'draw';
            if (myScore > opScore) resultClass = 'win';
            if (myScore < opScore) resultClass = 'loss';

            const dateObj = new Date(m.timestamp * 1000);
            const dateStr = dateObj.toLocaleDateString() + ' ' + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            const item = document.createElement('div');
            // Build Premium Card Layout
            const statusLabel = resultClass === 'win' ? 'Victoria' : resultClass === 'loss' ? 'Derrota' : 'Empate';
            const statusColor = resultClass === 'win' ? '#00ff88' : resultClass === 'loss' ? '#ff3c3c' : '#ffae00';
            const teamLocal = getEl('teamNameDisplay')?.textContent || 'Nosotros';
            
            const bgGrad = `linear-gradient(135deg, rgba(0,0,0,0.4) 0%, ${statusColor}11 100%)`;

            item.className = ''; // Remove old class since we style inline
            item.style.marginBottom = '20px';
            item.innerHTML = `
                <div style="background: ${bgGrad}; border: 1px solid ${statusColor}44; background-color: rgba(15,15,20,0.8); backdrop-filter: blur(10px); border-radius: 16px; padding: 20px; position: relative; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.4); transition: transform 0.2s, box-shadow 0.2s;" onmouseover="this.style.transform='translateY(-4px)'; this.style.boxShadow='0 15px 40px ${statusColor}33'" onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 10px 30px rgba(0,0,0,0.4)'">
                    
                    <!-- Glow effect -->
                    <div style="position:absolute; top:-50px; right:-50px; width:120px; height:120px; background:${statusColor}; filter:blur(60px); opacity:0.15; border-radius:50%; pointer-events:none;"></div>

                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.05); padding-bottom:12px; margin-bottom:20px;">
                        <span style="font-size:0.75rem; color:rgba(255,255,255,0.5); text-transform:uppercase; letter-spacing:1px; font-weight:800;">
                            <i class="ph-bold ph-lightning" style="color:var(--primary-accent)"></i> EA SPORTS LIVE API - ${dateStr}
                        </span>
                        <span style="font-size:0.65rem; padding:4px 12px; border-radius:20px; font-weight:900; background:${statusColor}15; color:${statusColor}; border:1px solid ${statusColor}44; text-transform:uppercase; letter-spacing:1px; box-shadow: 0 0 10px ${statusColor}22;">${statusLabel}</span>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <div style="flex:1; text-align:right; font-weight:900; font-size:clamp(1.1rem, 4vw, 1.4rem); color:#fff; text-shadow: 0 4px 15px rgba(0,0,0,0.8); line-height:1.2;">
                            ${teamLocal}
                        </div>
                        
                        <div style="padding:10px 18px; margin:0 15px; background:rgba(0,0,0,0.6); border-radius:12px; font-size:1.8rem; font-weight:900; letter-spacing:1px; font-family:Outfit, monospace; color:${statusColor}; box-shadow: inset 0 2px 20px rgba(0,0,0,0.8), 0 0 10px ${statusColor}11; border: 1px solid ${statusColor}33; display:flex; gap:10px; align-items:center; justify-content:center;">
                            <span>${myScore}</span><span style="color:rgba(255,255,255,0.2); font-size:1.4rem; padding-bottom:3px;">:</span><span>${opScore}</span>
                        </div>
                        
                        <div style="flex:1; text-align:left; font-weight:900; font-size:clamp(1.1rem, 4vw, 1.4rem); color:rgba(255,255,255,0.8); text-shadow: 0 4px 15px rgba(0,0,0,0.8); line-height:1.2;">
                            ${opponentName}
                        </div>
                    </div>
                    
                    <div style="display:flex; justify-content:center; margin-top:20px; border-top:1px solid rgba(255,255,255,0.05); padding-top:15px;">
                        <button onclick="saveMatch(this, '${matchJsonSafe}')" class="btn-icon" title="Guardar en Historial Local" style="background: rgba(0,255,136,0.1); border:1px solid rgba(0,255,136,0.3); color:#00ff88; padding:8px 20px; border-radius:8px; cursor:pointer; transition:all 0.2s; font-family:Inter; font-weight:800; font-size:0.8rem; text-transform:uppercase; letter-spacing:1px; display:flex; align-items:center; gap:8px;">
                            <i class="ph-bold ph-floppy-disk"></i> Guardar en Base de Datos
                        </button>
                    </div>
                </div>
            `;
            list.appendChild(item);
        });

        // Load Saved History as well
        loadSavedHistory();
    };

    window.publishMatchToNews = async function () {
        if (!window.currentMatchId) return;
        const m = matches.find(x => x.id === window.currentMatchId);
        if (!m) return alert('Error al encontrar el partido.');

        if (!confirm('¿Publicar resultado como noticia en Inicio?')) return;

        // Construct Content
        const resultText = m.myScore > m.opponentScore ? '¡Victoria!' : (m.myScore < m.opponentScore ? 'Derrota' : 'Empate');
        const score = `${m.myScore} - ${m.opponentScore}`;

        // Find MVP (Top scorer in this match)
        let topScorer = '';
        let maxGoals = 0;
        for (let name in (m.playerStats || {})) {
            if (m.playerStats[name].g > maxGoals) {
                maxGoals = m.playerStats[name].g;
                topScorer = name;
            }
        }

        const content = `El equipo finaliza el encuentro contra ${m.opponent} con un marcador de ${score}. ${topScorer ? `Actuación destacada de ${topScorer} con ${maxGoals} goles.` : ''}`;

        // Add News
        if (!window.newsData) window.newsData = [];
        window.newsData.push({
            id: Date.now().toString(),
            title: `${resultText}: ${score} vs ${m.opponent}`,
            content: content,
            image: 'https://images.unsplash.com/photo-1522778119026-d647f0565c6a?auto=format&fit=crop&q=80&w=1000', // Static Stadium Image
            date: new Date().toISOString()
        });

        await saveData();
        window.showToast('Noticia publicada en Inicio', 'success');
        renderNews();
        renderAutoNews();
    };

    // Auto-load Pro Clubs data when tab is clicked
    setTimeout(() => {
        const histBtn = document.querySelector('button[data-view="historial"]');
        if (histBtn) {
            histBtn.addEventListener('click', () => {
                const list = getEl('proClubsMatchesList');
                // If empty or only showing loading/empty state initially, fetch
                if (list && list.children.length <= 1) {
                    window.fetchProClubsMatches();
                }
            });
        }
    }, 1000); // Delay to ensure DOM is ready if script runs early

    // Bind Button
    if (getEl('publishMatchBtn')) getEl('publishMatchBtn').onclick = window.publishMatchToNews;

    // Helper to capture current stats from UI before re-rendering
    window.getMatchStatsFromDOM = function () {
        const stats = {};
        document.querySelectorAll('.player-stat-row').forEach(row => {
            const name = row.dataset.name;
            if (name) {
                stats[name] = {
                    g: parseInt(row.querySelector('.val-g')?.textContent) || 0,
                    a: parseInt(row.querySelector('.val-a')?.textContent) || 0,
                    cs: row.querySelector('.val-cs')?.checked ? 1 : 0
                };
            }
        });
        return stats;
    };

    function populateMatchPlayerStats(existingStats = {}) {
        const list = getEl('matchPlayerStatsList');
        if (!list) return;
        list.innerHTML = '';

        const squad = savedSquadData[currentTeam] || [];
        const lineupNames = new Set(currentLineup.map(p => p.name).filter(n => n && n !== 'Seleccionar'));

        // 1. Separate Starters (Lineup) vs Reserves
        const starters = squad.filter(p => lineupNames.has(p.name));
        const reserves = squad.filter(p => !lineupNames.has(p.name));

        // Helper to render a player row
        const renderRow = (p) => {
            const s = existingStats[p.name] || { g: 0, a: 0, cs: 0 };
            const row = document.createElement('div');
            row.className = 'player-stat-row';
            row.dataset.name = p.name;
            // Mobile-optimized layout: Flex with Name on left, Controls on right
            row.innerHTML = `
                <div class="stat-player-info">
                    <span class="p-name-label">${p.name}</span>
                    <span class="p-pos-badge">${p.position || p.pos || '-'}</span>
                </div>
                <div class="stats-controls-grid">
                    <!-- Goles -->
                    <div class="stat-control-group">
                        <label>G</label>
                        <div class="stepper-minimal">
                            <button type="button" class="step-btn" onclick="window.updateStepper(this, -1)">−</button>
                            <span class="stepper-value val-g">${s.g}</span>
                            <button type="button" class="step-btn add" onclick="window.updateStepper(this, 1)">+</button>
                        </div>
                    </div>
                    <!-- Asistencias -->
                    <div class="stat-control-group">
                        <label>A</label>
                        <div class="stepper-minimal">
                            <button type="button" class="step-btn" onclick="window.updateStepper(this, -1)">−</button>
                            <span class="stepper-value val-a">${s.a}</span>
                            <button type="button" class="step-btn add" onclick="window.updateStepper(this, 1)">+</button>
                        </div>
                    </div>
                    <!-- Clean Sheet -->
                    <div class="stat-control-group">
                        <label>CS</label>
                        <label class="cs-check-wrapper">
                            <input type="checkbox" class="val-cs" ${s.cs ? 'checked' : ''}>
                            <span class="cs-checkmark"><i class="ph-bold ph-check"></i></span>
                        </label>
                    </div>
                </div>
            `;
            return row;
        };

        // 2. Render Starters
        if (starters.length > 0) {
            const h4 = document.createElement('h4');
            h4.textContent = 'Titulares';
            h4.className = 'stats-section-title';
            list.appendChild(h4);
            starters.forEach(p => list.appendChild(renderRow(p)));
        }

        // 3. Render Reserves (Collapsible)
        if (reserves.length > 0) {
            const details = document.createElement('details');
            details.className = 'reserves-details';
            const sum = document.createElement('summary');
            sum.textContent = `Suplentes / No Convocados (${reserves.length})`;
            details.appendChild(sum);

            const div = document.createElement('div');
            div.className = 'reserves-list';
            reserves.forEach(p => div.appendChild(renderRow(p)));

            details.appendChild(div);
            list.appendChild(details);
        }
    }

    // --- Dynamic Module Loading ---
    // Loading Modules to handle calculations
    /* 
      REFACTOR NOTE: 
      We are migrating logic to ES Modules in /modules/.
      Here we bridge the legacy global scope with the new modular logic.
    */
    let StatsEngine, MatchesEngine, SquadEngine, CalendarEngine, SyncEngine;
    try {
        const sE = import('./modules/StatsEngine.js');
        const mE = import('./modules/MatchesEngine.js');
        const sqE = import('./modules/SquadEngine.js');
        const cE = import('./modules/CalendarEngine.js');
        const syE = import('./modules/SyncEngine.js');
        [StatsEngine, MatchesEngine, SquadEngine, CalendarEngine, SyncEngine] = await Promise.all([sE, mE, sqE, cE, syE]);
        console.log("Modules loaded ✅");
    } catch (e) {
        console.error("Failed to load modules ❌", e);
    }

    // Helper using the new StatsEngine (Closure enables access to 'matches' and 'playerStatsManual')
    window.calculatePlayerTotalStats = function (playerName) {
        if (!StatsEngine) return { g: 0, a: 0, cs: 0, pj: 0 };
        return StatsEngine.calculatePlayerTotalStats(playerName, matches, playerStatsManual);
    };

    function renderStats() {
        if (!playerStatsList) return;
        playerStatsList.innerHTML = '';

        // Combine squads if needed or just use current team
        const squad = savedSquadData[currentTeam] || [];
        const isAdmin = window.isAdminCheck();

        squad.forEach(p => {
            const pid = p.id || p.name;
            // Use calculated TOTALS instead of just manual stats
            const s = window.calculatePlayerTotalStats(p.name);

            // Generate content based on Role
            const getMetric = (type, val, label, iconClass) => {
                if (isAdmin) {
                    return `
                    <div class="stat-metric-item">
                        <div class="stat-icon-wrapper ${type}"><i class="${iconClass}"></i></div>
                        <div class="stepper-control small" style="margin:5px 0;">
                            <button class="stepper-btn minus small" onclick="window.updateStat('${pid}', '${type}', -1)">-</button>
                            <span class="stepper-value">${val}</span>
                            <button class="stepper-btn plus small" onclick="window.updateStat('${pid}', '${type}', 1)">+</button>
                        </div>
                        <span class="stat-label">${label}</span>
                    </div>`;
                } else {
                    return `
                    <div class="stat-metric-item">
                        <div class="stat-icon-wrapper ${type}"><i class="${iconClass}"></i></div>
                        <span class="stat-value" style="font-size:1.5rem; margin:5px 0;">${val}</span>
                        <span class="stat-label">${label}</span>
                    </div>`;
                }
            };

            const card = document.createElement('div');
            card.className = 'stats-player-card';
            card.innerHTML = `
                <div class="stats-card-header">
                    <div class="stats-card-avatar">
                        <i class="ph-bold ph-user"></i>
                    </div>
                    <div class="stats-card-info">
                        <h3>${p.name}</h3>
                        <span>${p.pos} | #${p.number}</span>
                    </div>
                    ${isAdmin ? `<button onclick="window.resetStats('${pid}')" class="action-btn secondary small circle" style="margin-left:auto; color:#ff4757; border-color:rgba(255, 71, 87, 0.3);" title="Reiniciar"><i class="ph-bold ph-trash"></i></button>` : ''}
                </div>
                
                <div class="stats-metrics-grid">
                    ${getMetric('goals', s.g, 'Goles', 'ph-fill ph-soccer-ball')}
                    ${getMetric('assists', s.a, 'Asist.', 'ph-fill ph-sneaker-move')}
                    ${getMetric('cs', s.cs, 'Imbatido', 'ph-fill ph-shield-check')}
                </div>
                <!-- PJ Tag -->
                <div style="font-size:0.7rem; color:rgba(255,255,255,0.4); text-align:center; margin-top:5px;">
                    ${s.pj} Partidos Jugados
                </div>
            `;
            playerStatsList.appendChild(card);
        });
    }

    window.updateStat = async function (pid, type, delta) {
        if (!playerStatsManual[pid]) playerStatsManual[pid] = { g: 0, a: 0, cs: 0 };
        const s = playerStatsManual[pid];

        // 1. Update value locally
        if (type === 'goals' || type === 'g') s.g = Math.max(0, (s.g || 0) + delta);
        if (type === 'assists' || type === 'a') s.a = Math.max(0, (s.a || 0) + delta);
        if (type === 'cs') s.cs = Math.max(0, (s.cs || 0) + delta);

        // 2. OPTIMISTIC UI: Update UI immediately
        renderStats();
        if (typeof renderAutoNews === 'function') renderAutoNews();

        // 3. PERSISTENCE: Save to database in background
        try {
            const allPlayers = [
                ...(savedSquadData['main'] || []),
                ...(savedSquadData['CDSports'] || [])
            ];
            const pData = allPlayers.find(p => p.name === pid);

            if (pData) {
                // Pass the object with CURRENT stats from playerStatsManual
                window.saveSquadPlayer({
                    id: pData.id,
                    name: pData.name,
                    number: pData.number || pData.dorsal,
                    pos: pData.pos || pData.position,
                    goals: s.g,
                    assists: s.a,
                    clean_sheets: s.cs,
                    image_url: pData.image_url || ''
                });
            } else {
                console.warn(`⚠️ Jugador ${pid} no encontrado en plantilla para persistir stats.`);
            }
        } catch (e) {
            console.error("Error persistiendo stats:", e);
        }
    };

    // Global Stepper Handler
    window.updateStepper = function (btn, delta) {
        const span = btn.parentElement.querySelector('.stepper-value');
        let val = parseInt(span.textContent) || 0;
        val += delta;
        if (val < 0) val = 0;
        span.textContent = val;
    };

    window.editMatch = function (id) {
        const m = matches.find(x => x.id === id);
        if (!m) return;
        editingMatchId = id;
        opponentInput.value = m.opponent;
        myScoreInput.value = m.myScore;
        opponentScoreInput.value = m.opponentScore;
        dateInput.value = m.date ? m.date.split('T')[0] : ''; // Handle ISO date format
        formationSelect.value = m.formation || '4-3-3';
        // Set League
        const leagueEl = getEl('leagueSelect');
        if (leagueEl) leagueEl.value = m.league || 'VPG';

        // Pass the saved lineup directly to initializeLineup
        window.initializeLineup(formationSelect.value, m.lineup);
        populateMatchPlayerStats(m.playerStats || m.stats_log || {});
        matchModal.classList.remove('hidden');
    };

    window.deleteMatch = async function (id) {
        if (!window.isAdminCheck()) {
            alert('Solo admins pueden borrar partidos');
            return;
        }
        if (confirm('¿Borrar este partido?')) {
            try {
                const res = await fetch(`/api/matches/${id}`, {
                    method: 'DELETE',
                    headers: {
                        'X-Team-Slug': TEAM_SLUG,
                        'X-Admin-Password': localStorage.getItem('adminPass') || ''
                    }
                });
                if (res.ok) {
                    // Remove from local array and refresh
                    matches = matches.filter(x => x.id !== id);
                    renderApp();
                    if (window.showToast) window.showToast('Partido eliminado', 'success');
                } else {
                    const data = await res.json();
                    alert('Error: ' + (data.error || 'No se pudo borrar'));
                }
            } catch (e) {
                console.error('Delete match error:', e);
                alert('Error de conexión al borrar partido');
            }
        }
    };

    if (addMatchBtn) addMatchBtn.onclick = () => {
        editingMatchId = null;
        matchForm.reset();
        currentLineup = [];
        window.initializeLineup(formationSelect.value);
        populateMatchPlayerStats();
        // Reset league to VPG explicitly if needed, but form reset handles it
        const leagueEl = getEl('leagueSelect');
        if (leagueEl) leagueEl.value = 'VPG';

        matchModal.classList.remove('hidden');
    };

    if (matchForm) {
        matchForm.onsubmit = async (e) => {
            e.preventDefault();
            const mLineup = [];
            pitchContainer.querySelectorAll('.pitch-player').forEach((node, i) => {
                const name = node.querySelector('.player-name-label').textContent;
                if (name !== 'Seleccionar') mLineup.push({ pos: currentLineup[i].pos, name });
            });

            // Gather stats from NEW Stepper UI
            const matchPlayerStats = {};
            document.querySelectorAll('.player-stat-row').forEach(row => {
                const name = row.dataset.name;
                matchPlayerStats[name] = {
                    g: parseInt(row.querySelector('.val-g').textContent) || 0,
                    a: parseInt(row.querySelector('.val-a').textContent) || 0,
                    cs: row.querySelector('.val-cs').checked ? 1 : 0
                };
            });

            const m = {
                id: editingMatchId, // null if new
                opponent: window.sanitize(opponentInput.value.trim()),
                my_score: parseInt(myScoreInput.value) || 0,
                opponent_score: parseInt(opponentScoreInput.value) || 0,
                date: dateInput.value,
                formation: formationSelect.value,
                league: getEl('leagueSelect') ? getEl('leagueSelect').value : 'VPG', // Capture League
                status: parseInt(myScoreInput.value) > parseInt(opponentScoreInput.value) ? 'win' : (parseInt(myScoreInput.value) < parseInt(opponentScoreInput.value) ? 'loss' : 'draw'),
                lineup: mLineup,
                stats_log: matchPlayerStats
            };

            // Optimistic UI Update
            const isNew = !editingMatchId;
            const tempId = isNew ? Date.now().toString() : editingMatchId;

            // 1. Create Optimistic Match Object (Internal Format)
            const optimisticMatch = {
                ...m,
                id: tempId,
                teamId: currentTeam, // Ensure visibility in renderApp
                myScore: m.my_score,
                opponentScore: m.opponent_score,
                playerStats: matchPlayerStats,
                // Ensure ID is string for consistency
                club_id: window.currentClubId
            };

            // 2. Update Local State Immediately
            if (isNew) {
                matches.unshift(optimisticMatch); // Add to top
            } else {
                const index = matches.findIndex(match => match.id == editingMatchId);
                if (index !== -1) {
                    matches[index] = { ...matches[index], ...optimisticMatch };
                }
            }

            // 3. Render UI Instantly
            matchModal.classList.add('hidden');
            window.showToast('Guardando partido...', 'info');
            renderApp();

            // 4. Send to Server in Background
            try {
                const res = await fetch('/api/matches', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        club_id: window.currentClubId,
                        match: m
                    })
                });

                if (res.ok) {
                    const savedData = await res.json();
                    window.showToast('Partido guardado correctamente', 'success');

                    // Notify SyncEngine of local change to avoid self-update
                    if (SyncEngine) SyncEngine.notifyLocalChange('matches', matches);

                    // Trigger share modal
                    window.shareMatch(optimisticMatch);

                } else {
                    throw new Error("Server rejected save");
                }
            } catch (e) {
                console.error("Save error:", e);
                window.showToast('Error al guardar en el servidor', 'error');
            }
        };
    }

    window.shareMatch = function (m) {
        getEl('shareDate').textContent = m.date || 'HOY';
        getEl('shareMyScore').textContent = m.myScore;
        getEl('shareOpponentScore').textContent = m.opponentScore;
        getEl('shareOpponentName').textContent = m.opponent.toUpperCase();
        getEl('shareResultTag').textContent = m.status.toUpperCase();
        getEl('shareResultTag').className = `share-result-tag ${m.status}`;

        const shareModal = getEl('shareModal');
        const container = getEl('generatedImageContainer');
        container.innerHTML = '<p style="padding:20px;">Generando imagen...</p>';
        shareModal.classList.remove('hidden');

        setTimeout(() => {
            html2canvas(getEl('shareTemplate'), { backgroundColor: '#0d1117', scale: 2 }).then(canvas => {
                container.innerHTML = '';
                container.appendChild(canvas);
                getEl('downloadLink').href = canvas.toDataURL('image/jpeg', 0.9);
                getEl('downloadLink').download = `resultado_${m.opponent}.jpg`;
            });
        }, 500);
    };

    // --- Change Password Handler ---
    const changePassForm = getEl('changePasswordForm');
    if (changePassForm) {
        changePassForm.onsubmit = async (e) => {
            e.preventDefault();
            const oldPass = getEl('oldPassInput').value;
            const newPass = getEl('newPassInput').value;
            const confirmPass = getEl('confirmPassInput').value;

            if (newPass !== confirmPass) {
                window.showToast('La nueva contraseña y la confirmación no coinciden', 'warning');
                return;
            }
            if (newPass.length < 6) {
                window.showToast('La contraseña debe tener al menos 6 caracteres', 'warning');
                return;
            }

            try {
                const res = await fetch('/api/auth/change-password', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username: currentUser,
                        oldPassword: oldPass,
                        newPassword: newPass,
                        slug: TEAM_SLUG
                    })
                });

                const data = await res.json();
                if (res.ok) {
                    window.showToast('Contraseña actualizada correctamente', 'success');
                    changePassForm.reset();
                } else {
                    window.showToast('Error: ' + (data.error || 'No se pudo actualizar'), 'error');
                }
            } catch (err) {
                console.error('Password change error:', err.message);
                window.showToast('Error de conexión', 'error');
            }
        };
    }

    if (signupForm) {
        signupForm.onsubmit = async (e) => {
            e.preventDefault();
            const user = getEl('regUserInput').value.trim();
            const pass = getEl('regPassInput').value;
            if (!user || !pass) return;

            try {
                const res = await fetch('/api/auth/signup', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ slug: TEAM_SLUG, user, password: pass })
                });

                const data = await res.json();
                if (res.ok) {
                    signupModal.classList.add('hidden');
                    signupForm.reset();
                    alert('Registro completado. Ahora puedes iniciar sesión.');
                } else {
                    getEl('signupError').textContent = data.error || 'Error al registrarse';
                    getEl('signupError').classList.remove('hidden');
                }
            } catch (err) {
                console.error(err);
                alert('Error de conexión al registrarse');
            }
        };
    }

    // --- Obsolete Handlers (Removed because they conflict with multi-tenant flow) ---

    function renderMatches(tm) {
        if (!matchesList) return;
        matchesList.innerHTML = '';

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const upcoming = [];
        const history = [];

        tm.forEach(m => {
            // Parse date ensuring local time comparison
            const d = new Date(m.date);
            const mDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());

            if (mDate < today) {
                history.push(m);
            } else {
                upcoming.push(m);
            }
        });

        // Sort: Upcoming (Ascending), History (Descending)
        upcoming.sort((a, b) => new Date(a.date) - new Date(b.date));
        history.sort((a, b) => new Date(b.date) - new Date(a.date));

        const renderCard = (m, isPast) => {
            const div = document.createElement('div');
            div.style.marginBottom = '20px';
            const isAdmin = window.isAdminCheck();
            const statusLabel = m.status === 'win' ? 'Victoria' : m.status === 'loss' ? 'Derrota' : m.status === 'draw' ? 'Empate' : 'Pendiente';
            const statusColor = m.status === 'win' ? '#00ff88' : m.status === 'loss' ? '#ff3c3c' : m.status === 'draw' ? '#ffae00' : 'rgba(255,255,255,0.3)';
            
            const teamLocal = getEl('teamNameDisplay')?.textContent || 'Nosotros';
            const bgGrad = isPast 
                ? `linear-gradient(135deg, rgba(0,0,0,0.4) 0%, ${statusColor}11 100%)` 
                : `linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.5) 100%)`;

            div.innerHTML = `
                <div onclick="window.viewMatch('${m.id}')" style="cursor:pointer; background: ${bgGrad}; border: 1px solid ${isPast ? statusColor+'44' : 'rgba(255,255,255,0.1)'}; background-color: rgba(15,15,20,0.8); backdrop-filter: blur(10px); border-radius: 16px; padding: 20px; position: relative; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.4); transition: transform 0.2s, box-shadow 0.2s;" onmouseover="this.style.transform='translateY(-4px)'; this.style.boxShadow='0 15px 40px ${isPast ? statusColor+'33' : 'rgba(255,255,255,0.05)'}'" onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 10px 30px rgba(0,0,0,0.4)'">
                    
                    <!-- Glow effect -->
                    <div style="position:absolute; top:-50px; right:-50px; width:120px; height:120px; background:${statusColor}; filter:blur(60px); opacity:0.15; border-radius:50%; pointer-events:none;"></div>

                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.05); padding-bottom:12px; margin-bottom:20px;">
                        <span style="font-size:0.75rem; color:rgba(255,255,255,0.5); text-transform:uppercase; letter-spacing:1px; font-weight:800;">
                            <i class="ph-bold ph-calendar-blank" style="color:var(--primary-accent)"></i> ${formatMatchDate(m.date)}
                        </span>
                        ${isPast ? `<span style="font-size:0.65rem; padding:4px 12px; border-radius:20px; font-weight:900; background:${statusColor}15; color:${statusColor}; border:1px solid ${statusColor}44; text-transform:uppercase; letter-spacing:1px; box-shadow: 0 0 10px ${statusColor}22;">${statusLabel}</span>` : `<span style="font-size:0.65rem; padding:4px 12px; border-radius:20px; font-weight:900; background:rgba(255,255,255,0.05); color:rgba(255,255,255,0.7); border:1px solid rgba(255,255,255,0.1); text-transform:uppercase; letter-spacing:1px;">Próximo</span>`}
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <div style="flex:1; text-align:right; font-weight:900; font-size:clamp(1.1rem, 4vw, 1.4rem); color:#fff; text-shadow: 0 4px 15px rgba(0,0,0,0.8); line-height:1.2;">${teamLocal}</div>
                        
                        <div style="padding:10px 18px; margin:0 15px; background:rgba(0,0,0,0.6); border-radius:12px; font-size:1.8rem; font-weight:900; letter-spacing:1px; font-family:Outfit, monospace; color:${statusColor}; box-shadow: inset 0 2px 20px rgba(0,0,0,0.8), 0 0 10px ${statusColor}11; border: 1px solid ${statusColor}33; display:flex; gap:10px; align-items:center; justify-content:center;">
                            <span>${m.myScore ?? '-'}</span><span style="color:rgba(255,255,255,0.2); font-size:1.4rem; padding-bottom:3px;">:</span><span>${m.opponentScore ?? '-'}</span>
                        </div>
                        
                        <div style="flex:1; text-align:left; font-weight:900; font-size:clamp(1.1rem, 4vw, 1.4rem); color:rgba(255,255,255,0.8); text-shadow: 0 4px 15px rgba(0,0,0,0.8); line-height:1.2;">${m.opponent}</div>
                    </div>
                </div>

                <div class="match-actions" style="display:${isAdmin ? 'flex' : 'none'}; justify-content:center; gap:15px; margin-top:10px;">
                    <button onclick="window.editMatch('${m.id}')" class="action-btn secondary small circle" style="background:rgba(255,255,255,0.03); border-color:rgba(255,255,255,0.1); color:rgba(255,255,255,0.7); width:36px; height:36px;"><i class="ph-bold ph-pencil"></i></button>
                    <button onclick="window.deleteMatch('${m.id}')" class="action-btn secondary small circle" style="background:rgba(255,60,60,0.1); border-color:rgba(255,60,60,0.3); color:#ff3c3c; width:36px; height:36px;"><i class="ph-bold ph-trash"></i></button>
                    <button onclick='window.shareMatch(${JSON.stringify(m).replace(/'/g,"&apos;")})' class="action-btn secondary small circle" style="background:rgba(0,255,136,0.1); border-color:rgba(0,255,136,0.3); color:#00ff88; width:36px; height:36px;"><i class="ph-bold ph-share-network"></i></button>
                </div>
            `;
            return div;
        };

        // Render Upcoming
        if (upcoming.length > 0) {
            const h = document.createElement('h3');
            h.innerHTML = '<i class="ph-bold ph-calendar-check"></i> Próximos Partidos';
            h.style.cssText = 'margin: 10px 0 15px; font-size: 1.1rem; color: var(--primary-accent); display: flex; align-items: center; gap: 8px;';
            matchesList.appendChild(h);
            upcoming.forEach(m => matchesList.appendChild(renderCard(m, false)));
        }

        // Render History
        if (history.length > 0) {
            const h = document.createElement('h3');
            h.innerHTML = '<i class="ph-bold ph-clock-counter-clockwise"></i> Resultados Anteriores';
            h.style.cssText = 'margin: 30px 0 15px; font-size: 1.1rem; color: var(--text-muted); display: flex; align-items: center; gap: 8px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 20px;';
            matchesList.appendChild(h);

            // Apply Limit to History ONLY
            const visible = history.slice(0, matchLimit);
            visible.forEach(m => matchesList.appendChild(renderCard(m, true)));

            if (showMoreMatchesBtn) {
                showMoreMatchesBtn.classList.toggle('hidden', history.length <= matchLimit);
                showMoreMatchesBtn.textContent = 'Ver más resultados...';
                showMoreMatchesBtn.onclick = () => { matchLimit += 5; renderApp(); };
            }
        } else {
            if (showMoreMatchesBtn) showMoreMatchesBtn.classList.add('hidden');
        }

        if (upcoming.length === 0 && history.length === 0) {
            matchesList.innerHTML = '<div class="empty-state">Sin partidos registrados.</div>';
        }
    }

    function updateStatsSummary(tm) {
        if (MatchesEngine) {
            const stats = MatchesEngine.calculateTeamStats(tm);
            if (recordDisplay) recordDisplay.textContent = `${stats.wins}-${stats.draws}-${stats.losses}`;
            if (winsDisplay) winsDisplay.textContent = stats.wins;
            if (drawsDisplay) drawsDisplay.textContent = stats.draws;
            if (lossesDisplay) lossesDisplay.textContent = stats.losses;
            if (gfDisplay) gfDisplay.textContent = stats.gf;
            if (gcDisplay) gcDisplay.textContent = stats.gc;
        } else {
            // Fallback Logic
            const wins = tm.filter(m => m.status === 'win').length;
            const draws = tm.filter(m => m.status === 'draw').length;
            const losses = tm.filter(m => m.status === 'loss').length;
            if (recordDisplay) recordDisplay.textContent = `${wins}-${draws}-${losses}`;
            const gf = tm.reduce((sum, m) => sum + (parseInt(m.myScore) || 0), 0);
            const gc = tm.reduce((sum, m) => sum + (parseInt(m.opponentScore) || 0), 0);
            if (gfDisplay) gfDisplay.textContent = gf;
            if (gcDisplay) gcDisplay.textContent = gc;
        }
    }

    // --- Squad Management ---
    window.editSquadPlayer = function (id) {
        const p = (savedSquadData[currentTeam] || []).find(x => x.id === id);
        if (!p) return;
        editingPlayerId = id;
        getEl('playerNameInput').value = p.name;
        getEl('playerPosInput').value = p.pos;
        getEl('playerNumberInput').value = p.number;
        getEl('playerModal').classList.remove('hidden');
    };

    window.deleteSquadPlayer = async function (id) {
        if (!confirm('¿Borrar jugador?')) return;

        try {
            // If ID is numeric (legacy/temp), we might need to handle it, but new system uses UUIDs
            // For now, assume it's the ID returned by the DB
            const res = await fetch(`/api/players/${id}`, { method: 'DELETE' });
            if (res.ok) {
                savedSquadData[currentTeam] = (savedSquadData[currentTeam] || []).filter(x => x.id !== id);
                renderApp();
            } else {
                alert("Error al eliminar jugador en el servidor");
            }
        } catch (e) {
            console.error(e);
            alert("Error de conexión");
        }
    };

    async function saveSquadPlayer(inputData) {
        let playerObj;

        // Check if it's an event (from form) or raw data (from programmatic call)
        if (inputData && inputData.preventDefault) {
            inputData.preventDefault();
            const n = getEl('playerNameInput').value.trim();
            const p = getEl('playerPosInput').value;
            const num = getEl('playerNumberInput').value;

            // Recuperar datos actuales si estamos editando para no perder stats ni foto
            let currentPlayer = (savedSquadData[currentTeam] || []).find(x => x.id === editingPlayerId);

            playerObj = {
                id: editingPlayerId, // null if creating new
                name: n,
                position: p,
                dorsal: parseInt(num) || 0,
                image_url: currentPlayer ? (currentPlayer.image_url || '') : '',
                goals: currentPlayer ? (currentPlayer.goals || 0) : 0,
                assists: currentPlayer ? (currentPlayer.assists || 0) : 0,
                clean_sheets: currentPlayer ? (currentPlayer.clean_sheets || 0) : 0
            };
        } else {
            // Programmatic update (like from updateStat)
            playerObj = {
                id: inputData.id,
                name: inputData.name,
                position: inputData.pos || inputData.position,
                dorsal: parseInt(inputData.number || inputData.dorsal) || 0,
                image_url: inputData.image_url || '',
                goals: inputData.goals || 0,
                assists: inputData.assists || 0,
                clean_sheets: inputData.clean_sheets || 0
            };
        }

        // Optimistic UI Update
        const isNew = !playerObj.id;
        const tempId = isNew ? Date.now().toString() : playerObj.id;
        const optimisticPlayer = {
            ...playerObj,
            id: tempId,
            number: playerObj.dorsal,
            pos: playerObj.position
        };

        // 1. Update Local State Immediately
        if (!savedSquadData[currentTeam]) savedSquadData[currentTeam] = [];

        if (isNew) {
            savedSquadData[currentTeam].push(optimisticPlayer);
        } else {
            const index = savedSquadData[currentTeam].findIndex(p => p.id === playerObj.id);
            if (index !== -1) {
                savedSquadData[currentTeam][index] = { ...savedSquadData[currentTeam][index], ...optimisticPlayer };
            }
        }

        // 2. Render UI Instantly
        getEl('playerModal').classList.add('hidden');
        window.showToast('Guardando jugador...', 'info');
        renderApp();

        // 3. Send to Server in Background
        try {
            const res = await fetch('/api/players', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    club_id: window.currentClubId,
                    player: playerObj
                })
            });

            if (res.ok) {
                const savedData = await res.json();
                window.showToast('Jugador guardado correctamente', 'success');

                // Update the temp ID with the real DB ID if it was new
                if (isNew && savedData.id) {
                    const localPlayer = savedSquadData[currentTeam].find(p => p.id === tempId);
                    if (localPlayer) {
                        localPlayer.id = savedData.id;
                        // Also update stats mapping if necessary
                        if (playerStatsManual[localPlayer.name]) {
                            // Name shouldn't change ID but good to be safe
                        }
                    }
                }

                // Notify SyncEngine
                if (SyncEngine) SyncEngine.notifyLocalChange('players', savedSquadData[currentTeam]);

            } else {
                const err = await res.json();
                throw new Error(err.message || 'Error en servidor');
            }
        } catch (e) {
            console.error(e);
            window.showToast('Error al guardar. Verifica tu conexión.', 'error');
            // Optional: Rollback logic
        }
    }
    if (playerForm) playerForm.onsubmit = saveSquadPlayer;

    // Position translation map (English to Spanish)
    const positionTranslations = {
        'GK': 'POR', 'POR': 'POR',
        'CB': 'DFC', 'LB': 'LI', 'RB': 'LD', 'LWB': 'CAI', 'RWB': 'CAD',
        'DEF': 'DEF', 'DFC': 'DFC', 'LI': 'LI', 'LD': 'LD',
        'CDM': 'MCD', 'CM': 'MC', 'CAM': 'MCO', 'LM': 'MI', 'RM': 'MD',
        'MED': 'MED', 'MCD': 'MCD', 'MC': 'MC', 'MCO': 'MCO',
        'LW': 'EI', 'RW': 'ED', 'CF': 'MP', 'ST': 'DC',
        'DEL': 'DEL', 'EI': 'EI', 'ED': 'ED', 'DC': 'DC'
    };

    function translatePosition(pos) {
        return positionTranslations[pos?.toUpperCase()] || pos || 'JUG';
    }

    let squadShowAll = false; // Track if showing all players

    function renderSquad() {
        const list = squadList;
        if (!list) return;
        list.innerHTML = '';
        const isAdmin = window.isAdminCheck();

        // Get and sort squad ALWAYS by position (GK → DEF → MID → ATK)
        let squad = [...(savedSquadData[currentTeam] || [])];
        const posOrder = { 'GK':1,'POR':1,'CB':2,'DFC':2,'LB':3,'LI':3,'RB':3,'LD':3,'DEF':2,'CDM':4,'MCD':4,'CM':5,'MC':5,'CAM':6,'MCO':6,'LM':5,'MI':5,'RM':5,'MD':5,'MED':5,'LW':7,'EI':7,'RW':7,'ED':7,'ST':8,'DC':8,'CF':8,'MP':8,'DEL':8 };
        squad.sort((a, b) => {
            const oA = posOrder[(a.pos || a.position || '').toUpperCase()] || 99;
            const oB = posOrder[(b.pos || b.position || '').toUpperCase()] || 99;
            if (oA !== oB) return oA - oB;
            return (parseInt(a.number) || 99) - (parseInt(b.number) || 99);
        });
        let displaySquad = squadShowAll ? squad : squad.slice(0, 5);

        displaySquad.forEach(p => {
            const tr = document.createElement('tr');
            const spanishPos = translatePosition(p.pos || p.position);
            const pNum = p.number !== undefined ? p.number : p.dorsal;

            tr.innerHTML = `
                <td>${pNum}</td>
                <td><strong><a href="javascript:void(0)" onclick="window.viewPlayerProfile('${p.name}')" class="player-link" style="color: var(--primary-accent); text-decoration: none;">${p.name}</a></strong></td>
                <td>${spanishPos}</td>
                <td class="${isAdmin ? '' : 'hidden'}">
                    <button onclick="editSquadPlayer('${p.id}')" class="circle-btn edit"><i class="ph-bold ph-pencil"></i></button>
                    <button onclick="deleteSquadPlayer('${p.id}')" class="circle-btn delete"><i class="ph-bold ph-trash"></i></button>
                </td>
            `;
            list.appendChild(tr);
        });

        // Add "Show more" button if there are more than 5 players
        if (squad.length > 5) {
            const showMoreBtn = getEl('showMoreSquadBtn');
            if (showMoreBtn) {
                showMoreBtn.classList.remove('hidden');
                showMoreBtn.textContent = squadShowAll ? 'Mostrar menos' : `Mostrar más... (${squad.length - 5} más)`;
                showMoreBtn.onclick = () => {
                    squadShowAll = !squadShowAll;
                    renderSquad();
                };
            }
        } else {
            const showMoreBtn = getEl('showMoreSquadBtn');
            if (showMoreBtn) showMoreBtn.classList.add('hidden');
        }
    }

    // --- Attendance ---
    // Dedicated function to save attendance (uses endpoint without admin auth)
    // --- Attendance Save with 4s Cooldown ---
    let _attendanceCooldown = false;
    let _attendanceHasUnsaved = false;

    window.saveAttendanceData = async function () {
        if (!window.currentClubId) {
            console.warn("No club ID, cannot save attendance");
            return;
        }

        // 4-second cooldown to prevent concurrent saves
        if (_attendanceCooldown) {
            window.showToast('⏳ Espera unos segundos antes de guardar de nuevo...', 'warning');
            return;
        }

        console.log("📅 Guardando asistencia:", JSON.stringify(attendance).substring(0, 300));

        const res = await fetch(`/api/club/${window.currentClubId}/attendance`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ attendance })
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.error || `HTTP ${res.status}`);
        }

        console.log("✅ Asistencia guardada correctamente");
        _attendanceHasUnsaved = false;
        _updateUnsavedIndicator();

        // Activate 4-second cooldown
        _attendanceCooldown = true;
        const allConfirmBtns = document.querySelectorAll('.confirm-weekly-btn, #saveAttendanceBtn');
        allConfirmBtns.forEach(btn => {
            btn.disabled = true;
            btn._origHTML = btn._origHTML || btn.innerHTML;
            btn.innerHTML = '<i class="ph-bold ph-hourglass"></i> Espera 4s...';
            btn.style.opacity = '0.5';
        });

        setTimeout(() => {
            _attendanceCooldown = false;
            allConfirmBtns.forEach(btn => {
                btn.disabled = false;
                if (btn._origHTML) btn.innerHTML = btn._origHTML;
                btn.style.opacity = '1';
            });
        }, 4000);

        return true;
    }

    // Show/hide "unsaved changes" indicator
    function _updateUnsavedIndicator() {
        let badge = document.getElementById('attendanceUnsavedBadge');
        if (!badge) {
            badge = document.createElement('div');
            badge.id = 'attendanceUnsavedBadge';
            badge.style.cssText = 'text-align:center; padding:8px 16px; margin:8px 0; border-radius:10px; font-size:0.85rem; font-weight:600; transition: all 0.3s;';
            const section = document.querySelector('.attendance-section .glass-panel');
            if (section) section.parentElement.insertBefore(badge, section);
        }
        if (_attendanceHasUnsaved) {
            badge.textContent = '⚠️ Tienes cambios sin guardar — pulsa "Confirmar Asistencia"';
            badge.style.background = 'rgba(255, 174, 0, 0.15)';
            badge.style.border = '1px solid rgba(255, 174, 0, 0.4)';
            badge.style.color = '#ffae00';
            badge.style.display = 'block';
        } else {
            badge.style.display = 'none';
        }
    }

    window.toggleAttendance = function (name, day) {
        const isAdmin = window.isAdminCheck();

        // Check if user can modify this attendance
        if (!isAdmin && currentUser !== name) return;

        // Initialize attendance structure if needed
        if (!attendance[currentTeam]) attendance[currentTeam] = {};
        if (!attendance[currentTeam][name]) attendance[currentTeam][name] = {};

        const curr = attendance[currentTeam][name][day];

        // Cycle: undefined -> true -> false -> 'maybe' -> delete (removes property)
        let newVal;
        if (curr === null || curr === undefined) newVal = true;
        else if (curr === true) newVal = false;
        else if (curr === false) newVal = 'maybe';
        else {
            // 'maybe' -> remove property entirely (cleaner than null)
            delete attendance[currentTeam][name][day];
            newVal = undefined; // Signal that we deleted
        }

        if (newVal !== undefined) {
            attendance[currentTeam][name][day] = newVal;
        }

        // Mark as unsaved (local only — no server call)
        _attendanceHasUnsaved = true;
        _updateUnsavedIndicator();

        // Update UI immediately
        renderAttendance();
    };

    function renderStats() {
        if (!playerStatsList) return;
        playerStatsList.innerHTML = '';

        // 1. Fetch & Merge Data from ALL teams dynamicly
        let allPlayers = [];
        Object.keys(savedSquadData).forEach(teamKey => {
            const squad = savedSquadData[teamKey] || [];
            allPlayers = allPlayers.concat(squad.map(p => ({
                ...p,
                _team: teamKey,
                _teamLabel: teamKey.substring(0, 2).toUpperCase()
            })));
        });

        // 2. Map Stats using the Engine (Matches + Manual)
        const processed = allPlayers.map(p => {
            const totals = window.calculatePlayerTotalStats(p.name); // Uses StatsEngine
            return {
                ...p,
                g: totals.g || 0,
                a: totals.a || 0,
                cs: totals.cs || 0,
                pj: totals.pj || 0
            };
        });

        // 3. Global Sort (Goals > Assists > Name)
        const sorted = processed.sort((a, b) => {
            if (b.g !== a.g) return b.g - a.g;
            if (b.a !== a.a) return b.a - a.a;
            return a.name.localeCompare(b.name);
        });

        const isAdmin = window.isAdminCheck();

        // 4. Render Leader Cards (Top 3)
        // Note: Logic for 'Pichichi', 'Asistente', 'Zamora' remains valid but now global
        if (leaderCards) {
            leaderCards.innerHTML = '';
            const topScorer = sorted[0];
            const topAsst = [...sorted].sort((a, b) => b.a - a.a)[0];
            const topCS = [...sorted].sort((a, b) => b.cs - a.cs)[0];

            if (topScorer && topScorer.g > 0) leaderCards.innerHTML += `<div class="leader-card"><div class="leader-title">PICHICHI</div><div class="leader-name">${topScorer.name} <small>(${topScorer._teamLabel})</small></div><div class="leader-val">${topScorer.g} Goles</div></div>`;
            if (topAsst && topAsst.a > 0) leaderCards.innerHTML += `<div class="leader-card"><div class="leader-title">ASISTENTE</div><div class="leader-name">${topAsst.name} <small>(${topAsst._teamLabel})</small></div><div class="leader-val">${topAsst.a} Asist.</div></div>`;
            if (topCS && topCS.cs > 0) leaderCards.innerHTML += `<div class="leader-card"><div class="leader-title">ZAMORA</div><div class="leader-name">${topCS.name} <small>(${topCS._teamLabel})</small></div><div class="leader-val">${topCS.cs} Imbatido</div></div>`;
        }

        // 5. Render Global Table
        // We create the table structure once
        const table = document.createElement('table');
        table.className = 'leaderboard-table';
        table.innerHTML = `
            <thead>
                <tr>
                    <th width="50">#</th>
                    <th>JUGADOR</th>
                    <th width="60">TEAM</th>
                    <th width="100" class="text-center">GOLES</th>
                    <th width="100" class="text-center">ASIST</th>
                    <th width="100" class="text-center">CS</th>
                </tr>
            </thead>
            <tbody id="leaderboardBody"></tbody>
        `;
        playerStatsList.appendChild(table);
        const tbody = table.querySelector('#leaderboardBody');

        sorted.forEach((p, index) => {
            const tr = document.createElement('tr');
            tr.className = 'leaderboard-row ' + (index < 3 ? 'top-' + (index + 1) : '');

            // Goals Control
            let goalsContent = `<span class="stat-num">${p.g}</span>`;
            if (isAdmin) {
                goalsContent = `
                    <div class="stepper-mini">
                        <button onclick="window.updateStat('${p.name}', 'g', -1)">-</button>
                        <span>${p.g}</span>
                        <button onclick="window.updateStat('${p.name}', 'g', 1)">+</button>
                    </div>
                `;
            }

            // Assists Control
            let assistsContent = `<span class="stat-num">${p.a}</span>`;
            if (isAdmin) {
                assistsContent = `
                    <div class="stepper-mini">
                        <button onclick="window.updateStat('${p.name}', 'a', -1)">-</button>
                        <span>${p.a}</span>
                        <button onclick="window.updateStat('${p.name}', 'a', 1)">+</button>
                    </div>
                `;
            }

            // CS Control
            let csContent = `<span class="stat-num">${p.cs}</span>`;
            if (isAdmin) {
                csContent = `
                    <div class="stepper-mini">
                        <button onclick="window.updateStat('${p.name}', 'cs', -1)">-</button>
                        <span>${p.cs}</span>
                        <button onclick="window.updateStat('${p.name}', 'cs', 1)">+</button>
                    </div>
                `;
            }

            tr.innerHTML = `
                <td class="rank-cell">${index + 1}</td>
                <td class="player-cell">
                    <div class="flex-align">
                       <!-- Removed Avatar to make it cleaner table, or keep small? Let's keep small avatar if possible, or just name -->
                       <strong>${p.name}</strong>
                    </div>
                </td>
                <td><span class="team-badge ${p._team}">${p._teamLabel}</span></td>
                <td class="text-center">${goalsContent}</td>
                <td class="text-center">${assistsContent}</td>
                <td class="text-center">${csContent}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    window.updateManualStat = async function (name, type, val) {
        if (!playerStatsManual[name]) playerStatsManual[name] = { g: 0, a: 0, cs: 0 };
        playerStatsManual[name][type] = parseInt(val) || 0;
        await saveData(); renderApp();
    };

    function renderAttendance() {
        if (!attendanceList) return;
        attendanceList.innerHTML = '';
        const squad = savedSquadData[currentTeam] || [];
        const days = ['dom', 'lun', 'mar', 'mie', 'jue'];
        const isAdmin = window.isAdminCheck();

        // Button Visibility Logic and Click Handler for "Confirmar Asistencia" button
        const btns = document.querySelectorAll('.confirm-weekly-btn');
        btns.forEach(btn => {
            if (currentUser && !isAdmin) {
                btn.classList.remove('hidden');
            } else {
                btn.classList.add('hidden');
            }

            btn.onclick = async () => {
                if (!currentUser) return alert('Debes iniciar sesión.');
                if (!attendance[currentTeam]) attendance[currentTeam] = {};
                if (!attendance[currentTeam][currentUser]) attendance[currentTeam][currentUser] = {};
                const userAtt = attendance[currentTeam][currentUser];
                const incomplete = days.some(d => userAtt[d] === undefined || userAtt[d] === null);
                if (incomplete) return alert('⚠️ Por favor completa tu asistencia de Domingo a Jueves (✔/✖/➖) antes de confirmar.');
                try {
                    await window.saveAttendanceData();

                    // Log attendance changes to history
                    const logValueLabel = (v) => v === true ? '✔ Presente' : v === false ? '✖ Ausente' : v === 'maybe' ? '➖ Dudoso' : '⊘ Vacío';
                    for (const day of days) {
                        const val = userAtt[day];
                        try {
                            fetch(`/api/club/${window.currentClubId}/attendance-history`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    player: currentUser,
                                    team: currentTeam,
                                    day,
                                    oldValue: '⊘ Vacío',
                                    newValue: logValueLabel(val),
                                    timestamp: new Date().toISOString()
                                })
                            });
                        } catch (logErr) { console.warn('History log failed:', logErr); }
                    }

                    alert('✅ Asistencia confirmada y guardada correctamente.');
                } catch (err) {
                    console.error(err);
                    alert('Error al guardar asistencia.');
                }
            };
        });

        // Filter squad: admins see all, users only see themselves
        const visibleSquad = isAdmin
            ? squad
            : squad.filter(p => p.name === currentUser);

        // Show message if user is not in squad
        if (!isAdmin && visibleSquad.length === 0 && currentUser) {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td colspan="${isAdmin ? 7 : 6}" style="text-align: center; color: var(--text-muted); padding: 20px;">
                No estás en la plantilla de este equipo
            </td>`;
            attendanceList.appendChild(tr);
            return;
        }

        visibleSquad.forEach(p => {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td><strong>${p.name}</strong></td>`;
            days.forEach(d => {
                const val = (attendance[currentTeam]?.[p.name]?.[d]);
                let icon;
                if (val === true) icon = 'ph-check-circle text-green';
                else if (val === false) icon = 'ph-x-circle text-red';
                else if (val === 'maybe') icon = 'ph-question text-yellow';
                else icon = 'ph-circle';
                const td = document.createElement('td');
                td.innerHTML = `<i class="ph-bold ${icon}"></i>`;
                td.onclick = () => window.toggleAttendance(p.name, d);
                td.style.cursor = 'pointer';
                tr.appendChild(td);
            });

            // Add reset button for admins
            if (isAdmin) {
                const tdReset = document.createElement('td');
                tdReset.innerHTML = `<button class="circle-btn reset-attendance-btn" title="Resetear asistencia" style="background: rgba(255,100,100,0.2); border: none; width: 28px; height: 28px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                    <i class="ph-bold ph-arrow-counter-clockwise" style="color: #ff6b6b; font-size: 14px;"></i>
                </button>`;
                tdReset.querySelector('button').onclick = (e) => {
                    e.stopPropagation();
                    window.resetPlayerAttendance(p.name);
                };
                tr.appendChild(tdReset);
            }

            attendanceList.appendChild(tr);
        });

        // Auto-render history for admins
        if (isAdmin && typeof window.renderAttendanceHistory === 'function') {
            window.renderAttendanceHistory();
        }
    }

    // Function to reset a player's attendance (admin only)
    window.resetPlayerAttendance = async function (name) {
        if (!window.isAdminCheck()) return;

        if (!confirm(`¿Resetear la asistencia de ${name}? El jugador podrá volver a marcar su asistencia.`)) return;

        // Reset all days to null/undefined
        if (!attendance[currentTeam]) attendance[currentTeam] = {};
        attendance[currentTeam][name] = {};

        // Update UI
        renderAttendance();

        // Save to server
        try {
            await window.saveAttendanceData();
            console.log(`✅ Asistencia de ${name} reseteada`);
        } catch (e) {
            console.error('Error resetting attendance:', e);
            alert('Error al guardar el reset de asistencia');
        }
    };

    // --- Attendance History (Admin Only) ---
    window.renderAttendanceHistory = async function () {
        const historySection = getEl('attendanceHistorySection');
        const historyList = getEl('attendanceHistoryList');
        if (!historySection || !historyList) return;

        const isAdmin = window.isAdminCheck();
        if (!isAdmin) {
            historySection.classList.add('hidden');
            return;
        }

        historySection.classList.remove('hidden');
        historyList.innerHTML = '<p style="color: var(--text-muted); text-align: center;"><i class="ph ph-spinner-gap spin"></i> Cargando historial...</p>';

        try {
            const res = await fetch(`/api/club/${window.currentClubId}/attendance-history`, {
                headers: {
                    'x-team-slug': TEAM_SLUG || '',
                    'x-admin-password': localStorage.getItem(`adminPass_${TEAM_SLUG}`) || ''
                }
            });
            if (!res.ok) throw new Error('No autorizado');
            const logs = await res.json();

            if (!logs || logs.length === 0) {
                historyList.innerHTML = '<p style="color: var(--text-muted); text-align: center;">Sin cambios registrados aún.</p>';
                return;
            }

            const dayLabels = { dom: 'Domingo', lun: 'Lunes', mar: 'Martes', mie: 'Miércoles', jue: 'Jueves' };

            historyList.innerHTML = logs.slice(0, 50).map(log => {
                const date = new Date(log.timestamp);
                const timeStr = date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) + ' ' + date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

                return `<div class="attendance-log-item">
                    <div class="log-player"><i class="ph ph-user"></i> <strong>${log.player}</strong></div>
                    <div class="log-detail">
                        <span class="log-day">${dayLabels[log.day] || log.day}</span>
                        <span class="log-change">${log.oldValue} → ${log.newValue}</span>
                    </div>
                    <div class="log-time">${timeStr}</div>
                </div>`;
            }).join('');
        } catch (e) {
            console.error('Error loading attendance history:', e);
            historyList.innerHTML = '<p style="color: var(--text-muted); text-align: center;">Error al cargar historial.</p>';
        }
    };

    // --- Profile Module ---

    // Global function to view a player's profile
    // Global function to view a player's profile
    window.viewPlayerProfile = function (name) {
        console.log("Viewing profile for:", name);
        if (!name) return;
        currentProfileUser = name;
        if (window.switchView) window.switchView('perfil'); // Use standard navigation
    };

    window.renderPerfil = function () {
        // Target: Explicitly viewed user OR current logged in user (if not admin)
        const targetUser = currentProfileUser || (currentUser && !currentUser.includes('admin') ? currentUser : null);
        console.log("RenderPerfil Target:", targetUser); // Debug

        if (!targetUser) {
            console.log("No target user for profile, redirecting...");
            if (window.switchView) window.switchView('matches');
            return;
        }

        const profName = getEl('profName');
        if (!profName) return;
        profName.textContent = targetUser;

        // ... (Header Title Logic) ...
        const headerTitle = getEl('profileViewTitle');
        if (headerTitle) {
            headerTitle.textContent = (targetUser === currentUser) ? 'Mi Perfil de Jugador' : `Perfil de ${targetUser}`;
        }

        // Back Button Logic
        const profileHeader = document.querySelector('#perfilView .section-header');
        let backBtn = getEl('profileBackBtn');
        if (!backBtn && profileHeader) {
            backBtn = document.createElement('button');
            backBtn.id = 'profileBackBtn';
            backBtn.className = 'circle-btn';
            backBtn.innerHTML = '<i class="ph-bold ph-arrow-left"></i>';
            backBtn.style.cssText = 'margin-right:15px; background:rgba(255,255,255,0.1); border:none; width:40px; height:40px; border-radius:50%; color:white; cursor:pointer; display:flex; align-items:center; justify-content:center;';
            backBtn.onclick = () => window.switchView('plantilla'); // Explicit return to squad
            profileHeader.prepend(backBtn);
        }
        if (backBtn) {
            backBtn.style.display = (targetUser === currentUser) ? 'none' : 'flex';
        }

        // --- Photo and Customization Logic (Merged) ---
        const profile = userProfiles[targetUser] || {};
        const photoContainer = getEl('profPhotoDisplay');
        const editPhotoBtn = document.querySelector('label[for="profPhotoInput"]');
        const sidePanels = getEl('profSidePanels');
        const securityPanel = getEl('profSecurityPanel');

        const isOwn = (targetUser === currentUser);

        if (photoContainer) {
            if (profile.photo) {
                photoContainer.innerHTML = `<img src="${profile.photo}" style="width:100%; height:100%; border-radius:22px; object-fit:cover;">`;

                // Add Delete Button if viewing own profile
                if (isOwn && !getEl('profDeletePhotoBtn') && editPhotoBtn && editPhotoBtn.parentNode) {
                    const delBtn = document.createElement('button');
                    delBtn.id = 'profDeletePhotoBtn';
                    delBtn.className = 'prof-delete-btn';
                    delBtn.innerHTML = '<i class="ph-bold ph-trash"></i>';
                    delBtn.onclick = async (e) => {
                        e.preventDefault();
                        if (confirm('¿Eliminar foto de perfil?')) {
                            delete userProfiles[currentUser].photo;
                            await saveData();
                            renderPerfil();
                        }
                    };
                    editPhotoBtn.parentNode.appendChild(delBtn);
                }
            } else {
                photoContainer.innerHTML = `<i class="ph ph-user"></i>`;
                const dBtn = getEl('profDeletePhotoBtn');
                if (dBtn) dBtn.remove();
            }
        }

        if (editPhotoBtn) editPhotoBtn.classList.toggle('hidden', !isOwn);
        if (sidePanels) sidePanels.classList.toggle('hidden', !isOwn);
        if (securityPanel) securityPanel.classList.toggle('hidden', !isOwn);

        if (profile.color) {
            window.updateProfileColor(profile.color, false);
        }

        // Find player in squad
        const squad = (savedSquadData['main'] || []).concat(savedSquadData['CDSports'] || []);
        const player = squad.find(p => p.name === targetUser);

        if (player) {
            getEl('profPos').textContent = player.pos || 'ST';
            getEl('profNum').textContent = '#' + (player.number || '00');
        } else {
            getEl('profPos').textContent = '-';
            getEl('profNum').textContent = '#--';
        }

        // Stats: Combine match-level stats + manual adjustments from Stats tab
        const totals = window.calculatePlayerTotalStats(targetUser);

        getEl('profGoles').textContent = totals.g;
        getEl('profAsists').textContent = totals.a;
        getEl('profCS').textContent = totals.cs;
        if (getEl('profPJ')) getEl('profPJ').textContent = totals.pj;

        // Visual Updates (with error safety)
        setTimeout(() => {
            try {
                const updateCircle = (id, val, max = 10) => {
                    const circle = getEl(id);
                    if (circle) {
                        const percent = Math.min(100, (val / max) * 100);
                        circle.setAttribute('stroke-dasharray', `${percent}, 100`);
                    }
                };

                updateCircle('profGolesCircle', totals.g, 20);
                updateCircle('profAsistsCircle', totals.a, 15);
                updateCircle('profCSCircle', totals.cs, 10);

                const performance = Math.min(100, ((totals.g * 2 + totals.a * 1.5 + totals.cs * 3) / 50) * 100);

                if (typeof perfBar !== 'undefined' && perfBar) perfBar.style.width = performance + '%';
                if (getEl('perfVal')) getEl('perfVal').textContent = Math.round(performance) + '%';
            } catch (e) { console.error("Error updating profile visuals:", e); }
        }, 100);

        // --- Add Link to Album (Robust) ---
        try {
            let infoPanel = document.querySelector('.player-main-info');
            if (infoPanel) {
                let albumBtn = getEl('profileAlbumBtn');
                if (!albumBtn) {
                    albumBtn = document.createElement('button');
                    albumBtn.id = 'profileAlbumBtn';
                    albumBtn.className = 'action-btn';
                    albumBtn.style.cssText = `
                        background: linear-gradient(135deg, #ffd700, #ffaa00);
                        color: #000;
                        font-weight: 800;
                        text-transform: uppercase;
                        padding: 8px 16px;
                        border-radius: 8px;
                        cursor: pointer;
                        border: none;
                        display: inline-flex;
                        align-items: center;
                        gap: 8px;
                        margin-top: 10px;
                        box-shadow: 0 4px 15px rgba(255, 215, 0, 0.4);
                    `;
                    albumBtn.innerHTML = '<i class="ph-fill ph-package"></i> VER ÁLBUM';
                    infoPanel.appendChild(albumBtn);
                }
                // Always ensure it's pointing to the correct user
                albumBtn.onclick = () => {
                    // Initialize album for target user
                    if (window.initAlbum) window.initAlbum(targetUser);

                    // Navigate to album view by clicking the nav button
                    const albumNavBtn = document.querySelector('.sub-nav-btn[data-view="album"]');
                    if (albumNavBtn) {
                        albumNavBtn.click();
                    } else {
                        // Fallback: manually switch views
                        document.querySelectorAll('.view-container').forEach(v => v.classList.add('hidden'));
                        const albumView = document.getElementById('albumView');
                        if (albumView) albumView.classList.remove('hidden');
                    }
                };
            }
        } catch (e) { console.error("Error adding album button:", e); }

        // --- Season Number Selector ---
        const seasonInput = getEl('profSeasonNumber');
        const seasonSaveBtn = getEl('saveSeasonNumberBtn');
        const seasonStatus = getEl('seasonNumberStatus');

        if (seasonInput && isOwn) {
            // Load existing value
            const currentSeasonNum = (userProfiles[targetUser] || {}).seasonNumber;
            if (currentSeasonNum) {
                seasonInput.value = currentSeasonNum;
                if (seasonStatus) seasonStatus.textContent = `Número guardado: #${currentSeasonNum}`;
            } else {
                seasonInput.value = '';
                if (seasonStatus) seasonStatus.textContent = '';
            }
        }

        if (seasonSaveBtn) {
            seasonSaveBtn.onclick = async () => {
                const num = parseInt(seasonInput?.value);
                if (!num || num < 1 || num > 99) {
                    window.showToast('Introduce un número entre 1 y 99', 'error');
                    return;
                }
                
                try {
                    const res = await fetch(`/api/club/${window.currentClubId}/number-request`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ player: targetUser, number: num })
                    });
                    
                    if (res.ok) {
                        if (seasonStatus) seasonStatus.textContent = `⏳ Solicitud enviada: #${num}. Pendiente de aprobación.`;
                        window.showToast(`Solicitud de número #${num} enviada a los administradores`, 'success');
                    } else {
                        window.showToast('Error al enviar la solicitud', 'error');
                    }
                } catch (e) {
                    window.showToast('Error de conexión', 'error');
                }
            };
        }
    };

    window.renderAttendance = renderAttendance;

    function renderTraining() {
        if (!getEl('trainingCountList')) return;
        const list = getEl('trainingCountList');
        list.innerHTML = '';
        const squad = savedSquadData[currentTeam] || [];

        squad.forEach(p => {
            const att = attendance[currentTeam]?.[p.name] || {};
            const count = Object.values(att).filter(v => v === true).length;
            const tr = document.createElement('tr');
            tr.innerHTML = `<td><strong>${p.name}</strong></td><td><span class="att-count-badge">${count}</span> Sesiones</td><td class="admin-only hidden"></td>`;
            list.appendChild(tr);
        });
        updateAuthUI();
    }
    window.renderTraining = renderTraining;

    if (saveAttendanceBtn) saveAttendanceBtn.onclick = async () => {
        try {
            await window.saveAttendanceData();
            window.showToast('Asistencia guardada correctamente', 'success');
        } catch (e) {
            window.showToast('Error al guardar asistencia', 'error');
            console.error('Attendance save error:', e.message);
        }
    };
    if (resetAttendanceBtn) resetAttendanceBtn.onclick = async () => {
        if (confirm('⚠️ ATENCIÓN: ¿Reiniciar TODA la asistencia semanal del equipo?\n\nEsta acción borrará las respuestas de TODOS los jugadores.\nNo se puede deshacer.')) {
            if (attendance[currentTeam]) {
                for (const player in attendance[currentTeam]) {
                    attendance[currentTeam][player] = {};
                }
            }
            try {
                await window.saveAttendanceData();
                renderAttendance();
                window.showToast('Asistencia reiniciada', 'success');
            } catch (e) {
                window.showToast('Error al reiniciar asistencia', 'error');
                console.error('Attendance reset error:', e.message);
            }
        }
    };


    const clrtAttendanceHistoryBtn = getEl('clrtAttendanceHistoryBtn');
    if (clrtAttendanceHistoryBtn) {
        clrtAttendanceHistoryBtn.onclick = async () => {
            if (!confirm('⚠️ ¿Seguro que quieres borrar todo el historial de cambios de asistencia? Esta acción no se puede deshacer.')) return;
            
            try {
                const res = await fetch(`/api/club/${window.currentClubId}/attendance-history`, {
                    method: 'DELETE'
                });
                if (!res.ok) throw new Error('Error al borrar');
                window.showToast('Historial borrado', 'success');
                if (window.renderAttendanceHistory) window.renderAttendanceHistory();
            } catch (e) {
                window.showToast('Error al borrar historial', 'error');
                console.error(e);
            }
        };
    }

    // --- Lineup Builder (Alineación + WhatsApp) ---
    const lineupFormations = {
        '4-3-3': [
            { pos: 'POR', x: 50, y: 92 },
            { pos: 'LI', x: 15, y: 72 }, { pos: 'DFC', x: 38, y: 75 }, { pos: 'DFC', x: 62, y: 75 }, { pos: 'LD', x: 85, y: 72 },
            { pos: 'MC', x: 25, y: 50 }, { pos: 'MC', x: 50, y: 48 }, { pos: 'MC', x: 75, y: 50 },
            { pos: 'EI', x: 18, y: 25 }, { pos: 'DC', x: 50, y: 20 }, { pos: 'ED', x: 82, y: 25 }
        ],
        '4-4-2': [
            { pos: 'POR', x: 50, y: 92 },
            { pos: 'LI', x: 15, y: 72 }, { pos: 'DFC', x: 38, y: 75 }, { pos: 'DFC', x: 62, y: 75 }, { pos: 'LD', x: 85, y: 72 },
            { pos: 'MI', x: 15, y: 48 }, { pos: 'MC', x: 38, y: 50 }, { pos: 'MC', x: 62, y: 50 }, { pos: 'MD', x: 85, y: 48 },
            { pos: 'DC', x: 35, y: 22 }, { pos: 'DC', x: 65, y: 22 }
        ],
        '4-2-3-1': [
            { pos: 'POR', x: 50, y: 92 },
            { pos: 'LI', x: 15, y: 72 }, { pos: 'DFC', x: 38, y: 75 }, { pos: 'DFC', x: 62, y: 75 }, { pos: 'LD', x: 85, y: 72 },
            { pos: 'MCD', x: 35, y: 55 }, { pos: 'MCD', x: 65, y: 55 },
            { pos: 'EI', x: 18, y: 35 }, { pos: 'MCO', x: 50, y: 38 }, { pos: 'ED', x: 82, y: 35 },
            { pos: 'DC', x: 50, y: 18 }
        ],
        '3-5-2': [
            { pos: 'POR', x: 50, y: 92 },
            { pos: 'DFC', x: 25, y: 75 }, { pos: 'DFC', x: 50, y: 78 }, { pos: 'DFC', x: 75, y: 75 },
            { pos: 'CAI', x: 10, y: 50 }, { pos: 'MC', x: 30, y: 52 }, { pos: 'MC', x: 50, y: 48 }, { pos: 'MC', x: 70, y: 52 }, { pos: 'CAD', x: 90, y: 50 },
            { pos: 'DC', x: 35, y: 22 }, { pos: 'DC', x: 65, y: 22 }
        ],
        '5-3-2': [
            { pos: 'POR', x: 50, y: 92 },
            { pos: 'CAI', x: 8, y: 68 }, { pos: 'DFC', x: 28, y: 75 }, { pos: 'DFC', x: 50, y: 78 }, { pos: 'DFC', x: 72, y: 75 }, { pos: 'CAD', x: 92, y: 68 },
            { pos: 'MC', x: 25, y: 50 }, { pos: 'MC', x: 50, y: 48 }, { pos: 'MC', x: 75, y: 50 },
            { pos: 'DC', x: 35, y: 22 }, { pos: 'DC', x: 65, y: 22 }
        ],
        '3-4-3': [
            { pos: 'POR', x: 50, y: 92 },
            { pos: 'DFC', x: 25, y: 75 }, { pos: 'DFC', x: 50, y: 78 }, { pos: 'DFC', x: 75, y: 75 },
            { pos: 'MI', x: 15, y: 50 }, { pos: 'MC', x: 38, y: 52 }, { pos: 'MC', x: 62, y: 52 }, { pos: 'MD', x: 85, y: 50 },
            { pos: 'EI', x: 18, y: 25 }, { pos: 'DC', x: 50, y: 20 }, { pos: 'ED', x: 82, y: 25 }
        ],
        '4-1-4-1': [
            { pos: 'POR', x: 50, y: 92 },
            { pos: 'LI', x: 15, y: 72 }, { pos: 'DFC', x: 38, y: 75 }, { pos: 'DFC', x: 62, y: 75 }, { pos: 'LD', x: 85, y: 72 },
            { pos: 'MCD', x: 50, y: 58 },
            { pos: 'MI', x: 15, y: 40 }, { pos: 'MC', x: 38, y: 42 }, { pos: 'MC', x: 62, y: 42 }, { pos: 'MD', x: 85, y: 40 },
            { pos: 'DC', x: 50, y: 18 }
        ]
    };

    // Position compatibility mapping: which squad positions can play each formation slot
    const positionGroups = {
        'POR': ['GK', 'POR'],
        'DFC': ['CB', 'DFC', 'DEF', 'LB', 'LI', 'RB', 'LD'],
        'LI': ['LB', 'LI', 'LWB', 'CAI', 'DEF', 'DFC', 'CB'],
        'LD': ['RB', 'LD', 'RWB', 'CAD', 'DEF', 'DFC', 'CB'],
        'CAI': ['LB', 'LI', 'LWB', 'CAI', 'MI', 'LM', 'DEF'],
        'CAD': ['RB', 'LD', 'RWB', 'CAD', 'MD', 'RM', 'DEF'],
        'MCD': ['CDM', 'MCD', 'MC', 'CM', 'MED'],
        'MC': ['CM', 'MC', 'CDM', 'MCD', 'CAM', 'MCO', 'MED'],
        'MCO': ['CAM', 'MCO', 'CM', 'MC', 'MED'],
        'MI': ['LM', 'MI', 'LW', 'EI', 'MED', 'MC', 'CM'],
        'MD': ['RM', 'MD', 'RW', 'ED', 'MED', 'MC', 'CM'],
        'EI': ['LW', 'EI', 'LM', 'MI', 'CF', 'MP', 'DEL', 'ST', 'DC'],
        'ED': ['RW', 'ED', 'RM', 'MD', 'CF', 'MP', 'DEL', 'ST', 'DC'],
        'DC': ['ST', 'DC', 'CF', 'MP', 'DEL', 'LW', 'EI', 'RW', 'ED']
    };

    function getPlayersForSlot(slotPos, squad) {
        const allowed = positionGroups[slotPos] || [];
        if (allowed.length === 0) return squad; // Fallback: show all
        return squad.filter(p => {
            const pPos = (p.pos || p.position || '').toUpperCase();
            return allowed.includes(pPos);
        });
    }

    let lineupSelections = {}; // { 0: 'PlayerName', 1: 'PlayerName', ... }

    window.renderAlineacion = function () {
        const pitch = getEl('lineupPitch');
        const grid = getEl('lineupPlayerGrid');
        if (!pitch || !grid) return;

        const formationSelect = getEl('lineupFormationSelect');
        const formation = formationSelect ? formationSelect.value : '4-3-3';
        const positions = lineupFormations[formation] || lineupFormations['4-3-3'];
        const squad = savedSquadData[currentTeam] || [];

        // Render Pitch
        pitch.innerHTML = '';
        positions.forEach((slot, idx) => {
            const playerName = lineupSelections[idx] || '';
            const div = document.createElement('div');
            div.className = 'lineup-pitch-player';
            div.style.left = slot.x + '%';
            div.style.top = slot.y + '%';
            div.innerHTML = `
                <div class="lineup-dot ${playerName ? 'assigned' : ''}">${slot.pos}</div>
                <span class="lineup-dot-name ${playerName ? '' : 'empty'}">${playerName || 'Vacío'}</span>
            `;
            div.onclick = () => {
                const sel = getEl('lineupSelect_' + idx);
                if (sel) sel.focus();
            };
            pitch.appendChild(div);
        });

        // Render selectors grid (filtered by position)
        grid.innerHTML = `<h4 style="margin-bottom: 15px; color: var(--primary-accent);"><i class="ph ph-list-plus"></i> Seleccionar Jugadores</h4>`;
        const selectGrid = document.createElement('div');
        selectGrid.style.cssText = 'display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px;';

        positions.forEach((slot, idx) => {
            const wrapper = document.createElement('div');
            wrapper.style.cssText = 'display: flex; flex-direction: column; gap: 4px;';

            const label = document.createElement('label');
            label.textContent = slot.pos;
            label.style.cssText = 'font-size: 0.75rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;';

            const select = document.createElement('select');
            select.id = 'lineupSelect_' + idx;
            select.style.cssText = 'background: rgba(0,0,0,0.4); color: #fff; border: 1px solid rgba(255,255,255,0.1); padding: 8px 10px; border-radius: 8px; font-family: inherit; font-size: 0.85rem;';
            select.innerHTML = '<option value="">— Vacío —</option>';

            // Filter players by position compatibility
            const filteredSquad = getPlayersForSlot(slot.pos, squad);
            // Also add "Todos" group if filtering left nothing
            const playersToShow = filteredSquad.length > 0 ? filteredSquad : squad;

            playersToShow.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.name;
                opt.textContent = p.name + (p.pos ? ` (${p.pos})` : '');
                if (lineupSelections[idx] === p.name) opt.selected = true;
                select.appendChild(opt);
            });

            // If there are more players not in the filtered list, add a separator
            if (filteredSquad.length > 0 && filteredSquad.length < squad.length) {
                const optGroup = document.createElement('optgroup');
                optGroup.label = '── Otros jugadores ──';
                squad.filter(p => !filteredSquad.includes(p)).forEach(p => {
                    const opt = document.createElement('option');
                    opt.value = p.name;
                    opt.textContent = p.name + (p.pos ? ` (${p.pos})` : '');
                    if (lineupSelections[idx] === p.name) opt.selected = true;
                    optGroup.appendChild(opt);
                });
                select.appendChild(optGroup);
            }

            select.onchange = () => {
                lineupSelections[idx] = select.value;
                window.renderAlineacion();
            };

            wrapper.appendChild(label);
            wrapper.appendChild(select);
            selectGrid.appendChild(wrapper);
        });

        grid.appendChild(selectGrid);
        window.updateLineupPreview();
    };

    // --- Canvas Image Generation ---
    window.generateLineupImage = function () {
        const formationSelect = getEl('lineupFormationSelect');
        const formation = formationSelect ? formationSelect.value : '4-3-3';
        const positions = lineupFormations[formation] || lineupFormations['4-3-3'];
        const teamName = getEl('teamNameDisplay')?.textContent || 'Mi Equipo';

        const W = 800, H = 1100;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        // Background: dark green pitch
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#1a4a25');
        grad.addColorStop(0.5, '#0d2e14');
        grad.addColorStop(1, '#1a4a25');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Pitch lines
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 2;
        // Border
        ctx.strokeRect(40, 40, W - 80, H - 80);
        // Center line
        ctx.beginPath();
        ctx.moveTo(40, H / 2);
        ctx.lineTo(W - 40, H / 2);
        ctx.stroke();
        // Center circle
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 60, 0, Math.PI * 2);
        ctx.stroke();
        // Center dot
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 4, 0, Math.PI * 2);
        ctx.fill();
        // Penalty areas
        ctx.strokeRect(W / 2 - 120, 40, 240, 100);
        ctx.strokeRect(W / 2 - 120, H - 140, 240, 100);
        // Goal areas
        ctx.strokeRect(W / 2 - 60, 40, 120, 40);
        ctx.strokeRect(W / 2 - 60, H - 80, 120, 40);

        // Header: team name + formation
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, W, 70);
        ctx.font = 'bold 28px Outfit, Arial, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.fillText(`⚽ ${teamName}`, W / 2, 38);
        ctx.font = '18px Outfit, Arial, sans-serif';
        ctx.fillStyle = '#00ff88';
        ctx.fillText(`Formación: ${formation}`, W / 2, 60);

        // Compute accent color
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--primary-accent').trim() || '#00ff88';

        // Draw players (jersey shapes)
        function drawJersey(ctx, cx, cy, size, fillColor, strokeColor, lineW) {
            const s = size;
            ctx.beginPath();
            // Collar left
            ctx.moveTo(cx - s * 0.25, cy - s * 0.5);
            // Left sleeve top
            ctx.lineTo(cx - s * 0.6, cy - s * 0.35);
            // Left sleeve bottom
            ctx.lineTo(cx - s * 0.6, cy - s * 0.05);
            // Left armpit
            ctx.lineTo(cx - s * 0.35, cy - s * 0.05);
            // Bottom left
            ctx.lineTo(cx - s * 0.35, cy + s * 0.5);
            // Bottom right
            ctx.lineTo(cx + s * 0.35, cy + s * 0.5);
            // Right side up
            ctx.lineTo(cx + s * 0.35, cy - s * 0.05);
            // Right sleeve bottom
            ctx.lineTo(cx + s * 0.6, cy - s * 0.05);
            // Right sleeve top
            ctx.lineTo(cx + s * 0.6, cy - s * 0.35);
            // Collar right
            ctx.lineTo(cx + s * 0.25, cy - s * 0.5);
            ctx.closePath();
            ctx.fillStyle = fillColor;
            ctx.fill();
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = lineW;
            ctx.stroke();
        }

        positions.forEach((slot, idx) => {
            const px = (slot.x / 100) * (W - 80) + 40;
            const py = (slot.y / 100) * (H - 160) + 80;
            const name = lineupSelections[idx] || '';

            if (name) {
                // Shadow
                ctx.shadowColor = 'rgba(0,0,0,0.5)';
                ctx.shadowBlur = 15;
                ctx.shadowOffsetY = 6;
                drawJersey(ctx, px, py - 6, 85, accent, '#000', 3.5);
                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;
                ctx.shadowOffsetY = 0;
            } else {
                drawJersey(ctx, px, py - 6, 85, 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.25)', 2.5);
            }

            // Position label inside jersey
            ctx.font = 'bold 22px Outfit, Arial, sans-serif';
            ctx.fillStyle = name ? '#000' : 'rgba(255,255,255,0.6)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(slot.pos, px, py - 2);

            // Player name below jersey
            if (name) {
                const displayName = name.length > 14 ? name.substring(0, 13) + '…' : name;
                const textW = ctx.measureText(displayName).width + 24;
                ctx.font = 'bold 22px Outfit, Arial, sans-serif';
                // Background pill
                ctx.fillStyle = 'rgba(0,0,0,0.85)';
                const rx = px - textW / 2, ry = py + 35;
                ctx.beginPath();
                ctx.roundRect(rx, ry, textW, 30, 8);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.textBaseline = 'top';
                ctx.fillText(displayName, px, ry + 4);
            }
        });

        // Footer
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, H - 40, W, 40);
        ctx.font = '14px Outfit, Arial, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText(`📅 ${new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`, W / 2, H - 20);

        return canvas;
    };

    window.downloadLineupImage = function () {
        const canvas = window.generateLineupImage();
        canvas.toBlob(blob => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `alineacion_${new Date().toISOString().slice(0, 10)}.png`;
            a.click();
            URL.revokeObjectURL(url);
            window.showToast('Imagen descargada', 'success');
        }, 'image/png');
    };

    window.shareLineupImageWhatsApp = function () {
        const canvas = window.generateLineupImage();
        canvas.toBlob(async blob => {
            // Try native share API (mobile)
            if (navigator.share && navigator.canShare) {
                const file = new File([blob], 'alineacion.png', { type: 'image/png' });
                const shareData = { files: [file], title: 'Alineación', text: '⚽ Alineación del equipo' };
                if (navigator.canShare(shareData)) {
                    try {
                        await navigator.share(shareData);
                        return;
                    } catch (e) {
                        if (e.name === 'AbortError') return; // User cancelled
                    }
                }
            }
            // Fallback: download image + show instructions
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `alineacion_${new Date().toISOString().slice(0, 10)}.png`;
            a.click();
            URL.revokeObjectURL(url);
            window.showToast('Imagen descargada — compártela en WhatsApp', 'info');
        }, 'image/png');
    };

    window.updateLineupPreview = function () {
        const preview = getEl('lineupPreview');
        if (!preview) return;
        const hasPlayers = Object.values(lineupSelections).some(v => v);
        if (!hasPlayers) {
            preview.textContent = 'Selecciona jugadores para ver la vista previa...';
            return;
        }
        // Render canvas inside preview
        const canvas = window.generateLineupImage();
        canvas.style.cssText = 'width: 100%; max-width: 400px; border-radius: 10px; display: block; margin: 0 auto;';
        preview.innerHTML = '';
        preview.appendChild(canvas);
    };

    // Wire up buttons
    const shareWABtn = getEl('shareLineupWhatsAppBtn');
    const copyLineupBtn = getEl('copyLineupBtn');
    const clearLineupBtn = getEl('clearLineupBtn');
    const lineupFormSelect = getEl('lineupFormationSelect');

    if (shareWABtn) shareWABtn.onclick = window.shareLineupImageWhatsApp;
    if (copyLineupBtn) copyLineupBtn.onclick = window.downloadLineupImage;
    if (clearLineupBtn) clearLineupBtn.onclick = () => {
        lineupSelections = {};
        window.renderAlineacion();
        window.showToast('Alineación limpiada', 'info');
    };
    if (lineupFormSelect) lineupFormSelect.onchange = () => {
        lineupSelections = {};
        window.renderAlineacion();
    };

    // --- Simulation ---
    // --- Simulation / Plays Module ---

    // Toggle Sidebar Tabs
    window.switchBuilderTab = function (tab) {
        document.querySelectorAll('.sidebar-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.sidebar-content').forEach(c => c.classList.remove('active', 'hidden'));
        document.querySelectorAll('.sidebar-content').forEach(c => c.classList.add('hidden'));

        const btn = document.querySelector(`.sidebar - tab[onclick *= "${tab}"]`);
        if (btn) btn.classList.add('active');

        const content = getEl(tab === 'players' ? 'builderTabPlayers' : 'builderTabPlays');
        if (content) {
            content.classList.remove('hidden');
            setTimeout(() => content.classList.add('active'), 10);
        }
    };

    // Specific Token Adders
    window.addBallToken = () => window.addPlayerToPitch({ number: '', type: 'ball' });
    window.addConeToken = () => window.addPlayerToPitch({ number: '', type: 'cone' });

    window.addPlayerToPitch = function (player, posX = '50%', posY = '50%', id = null) {
        const pitch = getEl('builderPitch');
        if (!pitch) return;
        const isAdmin = window.isAdminCheck();

        const tokenId = id || Date.now() + Math.random().toString(36).substr(2, 5);
        const token = document.createElement('div');
        token.className = 'pitch-token'; // New Premium Class
        if (player.type === 'ball') token.classList.add('token-ball');
        if (player.type === 'cone') token.classList.add('token-cone');

        token.dataset.id = tokenId;
        token.dataset.num = player.number || '';
        token.dataset.type = player.type || 'player';

        // Inner Content (ROBUST Chapas Structure)
        const inner = document.createElement('div');
        inner.className = 'token-inner';

        if (player.type !== 'ball' && player.type !== 'cone') {
            inner.textContent = player.number || '';
            // Apply team color if available (could extend later)
        }

        token.appendChild(inner);

        token.style.left = posX;
        token.style.top = posY;

        // Intro animation (pop in)
        token.style.transform = 'translate(-50%, -50%) scale(0)';
        setTimeout(() => {
            token.style.transition = 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
            token.style.transform = 'translate(-50%, -50%) scale(1)';
            setTimeout(() => { token.style.transition = 'none'; }, 300); // Remove transition after pop for fluid drag
        }, 10);

        // Dragging Logic
        token.onmousedown = (e) => {
            e.preventDefault();
            e.stopPropagation();
            isDraggingToken = true;
            draggedToken = token;

            const rect = token.getBoundingClientRect();
            dragOffset.x = e.clientX - rect.left - rect.width / 2;
            dragOffset.y = e.clientY - rect.top - rect.height / 2;

            token.style.cursor = 'grabbing';
            token.style.zIndex = '2000';
            token.classList.add('dragging');
        };

        // Double click to remove
        token.ondblclick = async (e) => {
            e.stopPropagation();
            token.style.transform = 'translate(-50%, -50%) scale(0)';
            setTimeout(async () => {
                token.remove();
                await window.saveTactics();
            }, 200);
        };

        pitch.appendChild(token);
    };

    // Global Drag Handlers (Attached once to window)
    // Global Drag Handlers
    window.addEventListener('mousemove', (e) => {
        if (!isDraggingToken || !draggedToken) return;

        const pitch = getEl('builderPitch');
        if (!pitch) return;

        const rect = pitch.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return; // Prevent division by zero

        // Calculate relative position %
        let x = ((e.clientX - dragOffset.x - rect.left) / rect.width) * 100;
        let y = ((e.clientY - dragOffset.y - rect.top) / rect.height) * 100;

        // Strict Clamping 0-100
        x = Math.max(0, Math.min(100, x));
        y = Math.max(0, Math.min(100, y));

        if (isNaN(x) || isNaN(y)) return; // Safety check

        draggedToken.style.left = `${x}% `;
        draggedToken.style.top = `${y}% `;
    });

    window.addEventListener('mouseup', async () => {
        if (isDraggingToken && draggedToken) {
            isDraggingToken = false;
            draggedToken.style.cursor = 'grab';
            draggedToken.style.zIndex = '100';
            draggedToken.style.transform = 'translate(-50%, -50%) scale(1)';
            draggedToken.classList.remove('dragging');

            draggedToken = null;
            window.saveTactics();
        }
    });

    // Save Logic (Modified for Multiple Plays)
    window.saveTactics = async function () {
        const pitch = getEl('builderPitch');
        const tokens = [];
        pitch.querySelectorAll('.pitch-token').forEach(t => {
            tokens.push({
                id: t.dataset.id,
                num: t.dataset.num,
                type: t.dataset.type,
                x: t.style.left,
                y: t.style.top
            });
        });

        // Initialize array if empty
        if (!Array.isArray(tacticsData[currentTeam])) {
            tacticsData[currentTeam] = [];
        }

        // Find or Create Play
        if (!currentPlayId) {
            // If no play selected, save to a default 'Primary' slot
            const defaultPlay = tacticsData[currentTeam].find(p => p.id === 'default');
            if (defaultPlay) {
                defaultPlay.tokens = tokens;
                currentPlayId = 'default';
            } else {
                const newPlay = { id: 'default', name: 'Pizarra Principal', tokens: tokens };
                tacticsData[currentTeam].push(newPlay);
                currentPlayId = 'default';
            }
        } else {
            const playIndex = tacticsData[currentTeam].findIndex(p => p.id === currentPlayId);
            if (playIndex !== -1) {
                tacticsData[currentTeam][playIndex].tokens = tokens;
            }
        }

        await saveData();
    };

    // Save New Play Button Handler
    if (getEl('saveNewPlayBtn')) {
        getEl('saveNewPlayBtn').onclick = async () => {
            const name = getEl('newPlayName').value.trim();
            if (!name) return alert('Ponle un nombre a la jugada.');

            // Create copy of current board state
            const pitch = getEl('builderPitch');
            const tokens = [];
            pitch.querySelectorAll('.pitch-token').forEach(t => {
                tokens.push({
                    id: t.dataset.id,
                    num: t.dataset.num,
                    type: t.dataset.type,
                    x: t.style.left,
                    y: t.style.top
                });
            });

            const newPlay = { id: Date.now().toString(), name: name, tokens: tokens };

            if (!Array.isArray(tacticsData[currentTeam])) tacticsData[currentTeam] = [];
            tacticsData[currentTeam].push(newPlay);

            currentPlayId = newPlay.id;
            getEl('newPlayName').value = '';
            await saveData();
            renderSimulacion(); // Refresh list
            alert('Jugada guardada!');
        };
    }

    window.loadPlay = function (playId) {
        currentPlayId = playId;
        renderSimulacion(); // Re-render everything
    };

    window.deletePlay = async function (e, playId) {
        e.stopPropagation(); // prevent load
        if (!confirm('¿Borrar esta jugada?')) return;

        tacticsData[currentTeam] = tacticsData[currentTeam].filter(p => p.id !== playId);
        if (currentPlayId === playId) currentPlayId = null; // Reset if deleting current
        await saveData();
        renderSimulacion();
    };

    window.clearTactics = async function () {
        if (!confirm('¿Limpiar pizarra?')) return;
        getEl('builderPitch').querySelectorAll('.pitch-token').forEach(t => t.remove());
        await window.saveTactics();
    }

    window.downloadTacticsImage = function () {
        const pitch = getEl('builderPitch');
        html2canvas(pitch, { backgroundColor: '#1e1e1e' }).then(canvas => {
            const link = document.createElement('a');
            link.download = `pizarra_${currentTeam}_${Date.now()}.png`;
            link.href = canvas.toDataURL();
            link.click();
        });
    };

    function renderSimulacion() {
        const builderList = getEl('builderPlayerList');
        const savedList = getEl('savedPlaysList');
        const pitch = getEl('builderPitch');
        const isAdmin = window.isAdminCheck();

        // 1. Render Player List (Sidebar) - Available for all users
        if (builderList) {
            builderList.innerHTML = '';
            const squad = savedSquadData[currentTeam] || [];

            if (squad.length > 0) {
                squad.forEach(p => {
                    const card = document.createElement('div');
                    card.className = 'builder-card'; // Wrapper
                    card.dataset.name = p.name; // For tooltip
                    card.title = p.name; // Tooltip on hover

                    // Inner "Chapa" look similar to pitch tokens
                    card.innerHTML = `<div class="card-inner">${p.number}</div>`;

                    card.onclick = () => window.addPlayerToPitch(p);
                    builderList.appendChild(card);
                });
            } else {
                builderList.innerHTML = `<p style="opacity:0.5; text-align:center; padding:20px;">No hay jugadores en la plantilla</p>`;
            }
        }

        // 2. Render Saved Plays List
        if (savedList) {
            savedList.innerHTML = '';
            const plays = Array.isArray(tacticsData[currentTeam]) ? tacticsData[currentTeam] : [];

            plays.forEach(p => {
                const item = document.createElement('div');
                item.className = `saved-play-item ${p.id === currentPlayId ? 'active' : ''}`;
                item.onclick = () => window.loadPlay(p.id);

                let deleteBtn = '';
                if (isAdmin) {
                    deleteBtn = `<i class="ph-bold ph-trash text-red" onclick="window.deletePlay(event, '${p.id}')" style="padding:5px; cursor:pointer;"></i>`;
                }

                item.innerHTML = `
                    <div>
                        <span class="play-name">${p.name}</span>
                        <span class="play-date">${new Date(parseInt(p.id) || Date.now()).toLocaleDateString()}</span>
                    </div>
                    ${deleteBtn}
                `;
                savedList.appendChild(item);
            });
        }

        // 3. Render Pitch Content
        // Determine which tokens to show
        let tokensToShow = [];
        if (currentPlayId) {
            const play = (tacticsData[currentTeam] || []).find(p => p.id === currentPlayId);
            if (play) {
                tokensToShow = play.tokens || [];
                if (getEl('currentPlayTitle')) getEl('currentPlayTitle').textContent = play.name;
            }
        } else {
            // Fallback or empty
            if (getEl('currentPlayTitle')) getEl('currentPlayTitle').textContent = 'Selecciona una jugada';
        }

        pitch.querySelectorAll('.pitch-token').forEach(t => t.remove());
        tokensToShow.forEach(t => {
            window.addPlayerToPitch({ number: t.num, type: t.type }, t.x, t.y, t.id);
        });
    }

    // Dedicated polling already handled by global interval above
    /*
    setInterval(async () => {
        if (currentView === 'simulacion' && !window.isAdminCheck()) {
            await syncData(); // This updates tacticsData and calls renderApp -> renderSimulacion
        }
    }, 3000);
    */

    // --- Lineup Selection ---
    window.initializeLineup = function (f, savedLineup) {
        if (!pitchContainer) return;
        pitchContainer.innerHTML = '';
        const posArr = formations[f] || formations['4-3-3'];

        // If savedLineup is provided (from editing), use it. Otherwise check currentLineup.
        const lineupToUse = savedLineup || currentLineup;

        // Create a map of position -> name from saved lineup for quick lookup
        const savedPositions = {};
        if (lineupToUse && lineupToUse.length > 0) {
            lineupToUse.forEach(p => {
                if (p && p.pos && p.name) {
                    savedPositions[p.pos] = p.name;
                }
            });
        }

        // Rebuild currentLineup with all 11 positions, filling in names from saved data
        currentLineup = posArr.map(p => ({
            pos: p.n,
            name: savedPositions[p.n] || ''
        }));

        posArr.forEach((p, idx) => {
            const div = document.createElement('div');
            div.className = 'pitch-player';
            div.style.top = `${p.t}%`;
            div.style.left = `${p.l}%`;
            const dot = document.createElement('div');
            dot.className = 'player-dot';
            dot.textContent = p.n;
            const nameLabel = document.createElement('div');
            nameLabel.className = 'player-name-label';
            nameLabel.textContent = currentLineup[idx]?.name || 'Seleccionar';
            div.appendChild(dot);
            div.appendChild(nameLabel);
            div.onclick = () => window.showPlayerSelectionModal(idx, nameLabel);
            pitchContainer.appendChild(div);
        });
    };

    window.showPlayerSelectionModal = function (idx, label) {
        const modal = getEl('playerSelectModal');
        const list = getEl('playerSelectList');
        list.innerHTML = '<div class="selection-item clear" onclick="window.selectPlayerForLineup(' + idx + ', \'\', \'Seleccionar\')">Vacío</div>';
        (savedSquadData[currentTeam] || []).forEach(p => {
            const div = document.createElement('div'); div.className = 'selection-item';
            div.innerHTML = `<strong>${p.number}</strong> ${p.name}`;
            div.onclick = () => window.selectPlayerForLineup(idx, p.name, label);
            list.appendChild(div);
        });
        modal.classList.remove('hidden');
    };

    window.selectPlayerForLineup = function (idx, name, label) {
        currentLineup[idx].name = name;
        if (typeof label === 'object') label.textContent = name || 'Seleccionar';
        getEl('playerSelectModal').classList.add('hidden');

        // Refresh stats list to move player to "Titulares" vs "Reservas"
        // Preserve current input values
        if (typeof window.getMatchStatsFromDOM === 'function') {
            const currentStats = window.getMatchStatsFromDOM();
            populateMatchPlayerStats(currentStats);
        }
    };

    // --- Calendar ---
    window.addCalendarEvent = async function (e) {
        e.preventDefault();
        const date = calDateInput.value;
        const time = calTimeInput.value; // Capturar hora
        const opponent = window.sanitize(calOpponentInput.value.trim());
        const phone = window.sanitize(calPhoneInput ? calPhoneInput.value.trim() : '');

        if (!date || !opponent) return;

        if (!calendarData[currentTeam]) calendarData[currentTeam] = [];
        calendarData[currentTeam].push({ id: Date.now(), date, time, opponent, phone });

        // Optimistic UI: Render and Close first
        calendarForm.reset();
        calendarModal.classList.add('hidden');
        renderCalendar();
        window.showToast('Evento creado. Guardando...', 'info');

        // Background Sync
        (async () => {
            try {
                // 1. Save Data
                await saveData();

                // 2. Send Notification
                console.log("Intentando enviar notificación a Discord...");
                await window.sendMatchNotification({ rival: opponent, fecha: date, hora: time });

                window.showToast('Evento guardado y notificado', 'success');
            } catch (e) {
                console.error(e);
                window.showToast('Error al guardar evento en servidor', 'error');
            }
        })();
    };

    window.sendMatchNotification = async function (matchData) {
        try {
            console.log("📡 Enviando notificación...", matchData);
            // IMPORTANTE: Usamos la API para no exponer el Webhook en el navegador y evitar bloqueos de CORS
            await fetch('/api/notify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    rival: matchData.rival || matchData.opponent,
                    fecha: matchData.fecha || matchData.date
                })
            });
            console.log("✅ Proceso de notificación finalizado");
        } catch (e) {
            console.error("❌ Error en la comunicación con la API de notificación:", e);
        }
    };
    if (calendarForm) calendarForm.onsubmit = window.addCalendarEvent;

    window.deleteCalendarEvent = async function (id) {
        if (confirm('¿Borrar evento?')) {
            calendarData[currentTeam] = (calendarData[currentTeam] || []).filter(e => e.id !== id);
            await saveData();
            renderCalendar();
            getEl('calendarDetailModal').classList.add('hidden');
        }
    };
    // Ensure global access
    window.deleteCalendarEvent = deleteCalendarEvent;
    window.deleteCalendarEvent = deleteCalendarEvent;

    window.showEventDetails = function (event) {
        const modal = getEl('calendarDetailModal');
        const content = getEl('eventDetailBody');

        content.innerHTML = `
            <div style="text-align:center; padding-bottom:15px; border-bottom:1px solid var(--card-border); margin-bottom:15px;">
                <h2 style="font-size:24px; color:var(--primary-accent); margin-bottom:5px;">⚽ ${event.opponent}</h2>
                <div style="display:flex; justify-content:center; gap:15px; color:white; font-size:14px; opacity:0.8;">
                    <span><i class="ph ph-calendar"></i> ${event.date}</span>
                    ${event.time ? `<span><i class="ph ph-clock"></i> ${event.time}</span>` : ''}
                </div>
            </div>
                    <div style="display:grid; gap:12px;">
                        <div class="glass-panel" style="padding:15px; display:flex; align-items:center; gap:12px;">
                            <i class="ph-duotone ph-phone" style="font-size:20px; color:var(--primary-accent);"></i>
                            <div>
                                <p style="font-size:10px; color:var(--text-muted); text-transform:uppercase;">Teléfono Contacto</p>
                                <p>${event.phone || 'No disponible'}</p>
                            </div>
                        </div>
                        ${event.phone ? `
                <a href="https://wa.me/${event.phone.replace(/\s+/g, '').replace(/^\+/, '')}" target="_blank" class="action-btn primary" style="justify-content:center; background:#25D366; border-color:#25D366;">
                    <i class="ph ph-whatsapp-logo"></i> Whatsapp
                </a>` : ''}
                        <button onclick="window.deleteCalendarEvent(${event.id})" class="action-btn secondary small admin-only" style="margin-top:10px; color:#ff4757; border-color:#ff4757;">
                            <i class="ph ph-trash"></i> Eliminar Evento
                        </button>
                    </div>
                `;
        // Ensure admin buttons are visible if user is admin
        updateAuthUI();
        modal.classList.remove('hidden');
    };

    // Close Detail Modal Handler
    if (getEl('closeCalendarDetailBtn')) getEl('closeCalendarDetailBtn').onclick = () => getEl('calendarDetailModal').classList.add('hidden');

    function renderCalendar() {
        if (!getEl('calendarGrid')) return;
        const calendarGrid = getEl('calendarGrid');
        const monthYearDisplay = getEl('currentMonthLabel');

        calendarGrid.innerHTML = '';

        const year = calendarCurrentDate.getFullYear();
        const month = calendarCurrentDate.getMonth();

        const monthNames = CalendarEngine ? CalendarEngine.MONTH_NAMES : ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        const dayNames = CalendarEngine ? CalendarEngine.DAY_NAMES : ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
        const fullDayNames = CalendarEngine ? CalendarEngine.FULL_DAY_NAMES : ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        monthYearDisplay.textContent = `${monthNames[month]} ${year}`;

        const events = calendarData[currentTeam] || [];
        const today = new Date();
        const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
        const todayDate = today.getDate();

        let eventsThisMonth = [];
        let eventsByDay = {};

        if (CalendarEngine) {
            eventsThisMonth = CalendarEngine.getEventsForMonth(events, year, month);
            if (eventsThisMonth.length > 0) {
                eventsByDay = CalendarEngine.groupEventsByDay(eventsThisMonth);
            }
        } else {
            // Fallback Legacy Logic
            eventsThisMonth = events.filter(e => {
                const eDate = new Date(e.date);
                return eDate.getMonth() === month && eDate.getFullYear() === year;
            }).sort((a, b) => new Date(a.date) - new Date(b.date));

            if (eventsThisMonth.length > 0) {
                eventsThisMonth.forEach(event => {
                    const eDate = new Date(event.date);
                    const day = eDate.getDate();
                    if (!eventsByDay[day]) eventsByDay[day] = [];
                    eventsByDay[day].push(event);
                });
            }
        }

        if (eventsThisMonth.length === 0) {
            calendarGrid.innerHTML = `
                <div class="calendar-empty-state">
                    <i class="ph-duotone ph-calendar-blank"></i>
                    <p>No hay partidos programados este mes</p>
                    <small>Usa las flechas para navegar a otros meses</small>
                </div>
            `;
            return;
        }

        // Render only days with events as compact cards
        Object.keys(eventsByDay).sort((a, b) => parseInt(a) - parseInt(b)).forEach(day => {
            const d = parseInt(day);
            const currentDayDate = new Date(year, month, d);
            const dayOfWeek = currentDayDate.getDay();
            const dayName = dayNames[dayOfWeek];
            const fullDayName = fullDayNames[dayOfWeek];
            const isToday = isCurrentMonth && d === todayDate;

            const card = document.createElement('div');
            card.className = `calendar-event-card${isToday ? ' today' : ''}`;

            let eventsHtml = '';
            eventsByDay[day].forEach(event => {
                const timeStr = event.time || '--:--';
                eventsHtml += `
                    <div class="event-item" onclick="window.showEventDetails(${JSON.stringify(event).replace(/"/g, '&quot;')})">
                        <span class="event-time">${timeStr}</span>
                        <span class="event-vs">vs ${event.opponent}</span>
                        <i class="ph-bold ph-caret-right event-arrow"></i>
                    </div>
                `;
            });

            card.innerHTML = `
                <div class="event-card-date">
                    <span class="event-day-num">${d}</span>
                    <span class="event-day-name">${dayName}</span>
                </div>
                <div class="event-card-events">
                    ${eventsHtml}
                </div>
            `;
            calendarGrid.appendChild(card);
        });
    }

    window.clearCurrentMonth = async function () {
        if (!window.isCurrentTeamAdmin) return alert('Solo admins');
        const monthLabel = getEl('currentMonthLabel').textContent;
        if (confirm(`¿Borrar TODOS los eventos de ${monthLabel}?`)) {
            const year = calendarCurrentDate.getFullYear();
            const month = calendarCurrentDate.getMonth();

            calendarData[currentTeam] = (calendarData[currentTeam] || []).filter(e => {
                const eDate = new Date(e.date);
                return !(eDate.getMonth() === month && eDate.getFullYear() === year);
            });

            await saveData();
            renderCalendar();
        }
    };

    // --- Scouting Module ---
    window.addRival = async function (e) {
        e.preventDefault();
        const name = getEl('rivalName').value.trim();
        const danger = getEl('rivalDanger').value;
        const style = getEl('rivalStyle').value.trim();
        const keyPlayer = getEl('rivalKeyPlayer').value.trim();
        const analysis = getEl('rivalAnalysis').value.trim();

        if (!name) return;

        if (!rivalsData[currentTeam]) rivalsData[currentTeam] = [];
        rivalsData[currentTeam].push({
            id: Date.now(),
            name,
            danger,
            style,
            keyPlayer,
            analysis
        });

        await saveData();
        getEl('scoutingForm').reset();
        renderScouting();
    };
    if (getEl('scoutingForm')) getEl('scoutingForm').onsubmit = window.addRival;

    window.deleteRival = async function (id) {
        if (confirm('¿Eliminar informe de rival?')) {
            rivalsData[currentTeam] = rivalsData[currentTeam].filter(r => r.id !== id);
            await saveData();
            renderScouting();
        }
    };

    window.renderScouting = function () {
        const grid = getEl('rivalsGrid');
        if (!grid) return;
        grid.innerHTML = '';

        const filterName = getEl('rivalSearch').value.toLowerCase();
        const filterDanger = getEl('dangerFilter').value;

        const rivals = rivalsData[currentTeam] || [];
        const filtered = rivals.filter(r => {
            const matchesName = r.name.toLowerCase().includes(filterName);
            const matchesDanger = filterDanger === 'all' || r.danger === filterDanger;
            return matchesName && matchesDanger;
        });

        if (filtered.length === 0) {
            grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:rgba(255,255,255,0.5); padding:40px;">No se encontraron rivales.</div>';
            return;
        }

        filtered.forEach(r => {
            const dangerColor = r.danger === 'Alto' ? '#ff4757' : (r.danger === 'Medio' ? '#ffa502' : '#2ed573');
            const card = document.createElement('div');
            card.className = 'glass-panel';
            card.style.position = 'relative';
            card.style.overflow = 'hidden';
            card.style.transition = 'transform 0.2s';
            card.onmouseover = () => card.style.transform = 'translateY(-5px)';
            card.onmouseout = () => card.style.transform = 'translateY(0)';

            card.innerHTML = `
                    <div style="position:absolute; top:0; left:0; width:4px; height:100%; background:${dangerColor}"></div>
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:15px; padding-left:10px;">
                    <h3 style="margin:0; font-size:18px;">${r.name}</h3>
                    <span style="background:${dangerColor}20; color:${dangerColor}; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:800; text-transform:uppercase; border:1px solid ${dangerColor}40;">
                        ${r.danger}
                    </span>
                </div>
                
                <div style="display:grid; gap:10px; font-size:13px; color:var(--text-muted); padding-left:10px;">
                    ${r.style ? `<div><i class="ph-duotone ph-strategy" style="color:var(--primary-accent); margin-right:5px;"></i> ${r.style}</div>` : ''}
                    ${r.keyPlayer ? `<div><i class="ph-duotone ph-user-focus" style="color:#ffa502; margin-right:5px;"></i> Clave: <strong style="color:#fff">${r.keyPlayer}</strong></div>` : ''}
                </div>

                ${r.analysis ? `
                    <div style="margin-top:15px; padding:10px; background:rgba(0,0,0,0.2); border-radius:8px; border:1px solid rgba(255,255,255,0.05); padding-left:10px;">
                        <div style="font-size:11px; text-transform:uppercase; color:var(--text-muted); margin-bottom:5px; font-weight:700;">Análisis Táctico</div>
                        <p style="font-size:13px; line-height:1.4; color:rgba(255,255,255,0.8); white-space:pre-wrap;">${r.analysis}</p>
                    </div>
                ` : ''
                }

                <button onclick="window.deleteRival(${r.id})" class="admin-only hidden action-btn secondary small"
                    style="margin-top:15px; width:100%; border-color:#ff475750; color:#ff4757;">
                    <i class="ph ph-trash"></i> Eliminar
                </button>
                `;
            grid.appendChild(card);
        });
        updateAuthUI();
    };

    if (getEl('rivalSearch')) getEl('rivalSearch').addEventListener('input', renderScouting);
    if (getEl('dangerFilter')) getEl('dangerFilter').addEventListener('change', renderScouting);
    window.renderCalendar = renderCalendar;

    window.prevMonth = function () {
        calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() - 1);
        renderCalendar();
    };

    window.nextMonth = function () {
        calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() + 1);
        renderCalendar();
    };

    // --- Media Tools ---
    window.switchPhotocallSubView = function (view) {
        document.querySelectorAll('.photocall-sub-view').forEach(s => s.classList.add('hidden'));
        getEl('photocallHero').classList.remove('hidden');
        if (view === 'gallery') getEl('photocallGallery').classList.remove('hidden');
        else if (view === 'tools') getEl('photocallTools').classList.remove('hidden');
    };

    window.openMediaTool = function (id) {
        document.querySelectorAll('.photocall-sub-view').forEach(s => s.classList.add('hidden'));
        getEl('photocallHero').classList.add('hidden');
        getEl('tool-' + id).classList.remove('hidden');
    };

    window.openMediaHub = function () {
        // Return to the tools selection menu
        window.switchPhotocallSubView('tools');
    };

    // Filter Logic
    let currentGalleryFilter = 'TODO';

    function renderPhotocall() {
        const grid = getEl('photoGrid');
        if (!grid) return;
        grid.innerHTML = '';

        const allData = photocallData[currentTeam] || [];

        // Filter Data
        const filteredData = currentGalleryFilter === 'TODO'
            ? allData
            : allData.filter(p => (p.tag || 'OTROS').toUpperCase() === currentGalleryFilter);

        if (filteredData.length === 0) {
            grid.innerHTML = '<div class="empty-gallery-state"><i class="ph ph-image"></i><p>No hay contenido en esta categoría.</p></div>';
            return;
        }

        filteredData.forEach(p => {
            // Find original index
            const originalIdx = allData.indexOf(p);

            const item = document.createElement('div');
            item.className = 'gallery-item';

            // Simplified structure as requested by user
            item.innerHTML = `
                    <img src="${p.url}" alt="${p.title || 'Foto'}" loading="lazy">
                        `;

            // Click to open lightbox
            item.onclick = () => {
                const lightbox = document.getElementById('lightboxModal');
                const lightboxImg = document.getElementById('lightboxImage');
                if (lightbox && lightboxImg) {
                    lightboxImg.src = p.url;
                    lightbox.classList.remove('hidden');
                    lightbox.style.display = 'flex'; // Ensure flex for centering
                }
            };

            grid.appendChild(item);
        });

        updateAuthUI();
        setupFilters();
    }

    function setupFilters() {
        const btns = document.querySelectorAll('.fc-filter-btn');
        btns.forEach(btn => {
            btn.onclick = () => {
                // Update active state
                btns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // Update State & Render
                currentGalleryFilter = btn.dataset.filter;
                renderPhotocall();
            };
        });
    }

    // Close Lightbox Logic
    const closeBtn = document.getElementById('closeLightboxBtn');
    if (closeBtn) {
        closeBtn.onclick = () => {
            const modal = document.getElementById('lightboxModal');
            modal.classList.add('hidden');
            modal.style.display = 'none';
        };
    }

    // Close on background click
    const galleryLbModal = document.getElementById('lightboxModal');
    if (galleryLbModal) {
        galleryLbModal.onclick = (e) => {
            if (e.target === galleryLbModal) {
                galleryLbModal.classList.add('hidden');
                galleryLbModal.style.display = 'none';
            }
        }
    }

    // Photo Upload with Category Selection
    const photoUpload = getEl('photoUpload');
    let pendingPhotoData = null; // Store the uploaded photo data temporarily

    if (photoUpload) {
        photoUpload.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (re) => {
                // Store the photo data
                pendingPhotoData = re.target.result;

                // Show preview
                const previewImg = getEl('photoPreviewImg');
                if (previewImg) {
                    previewImg.src = pendingPhotoData;
                    previewImg.style.display = 'block';
                }

                // Reset form
                const titleInput = getEl('photoTitleInput');
                if (titleInput) titleInput.value = '';
                const categorySelect = getEl('photoCategorySelect');
                if (categorySelect) categorySelect.value = 'MOMENTO';

                // Show modal
                const modal = getEl('photoUploadModal');
                if (modal) modal.classList.remove('hidden');
            };
            reader.readAsDataURL(file);

            // Reset input to allow same file selection again
            e.target.value = '';
        };
    }

    // Photo Upload Form Submit
    const photoUploadForm = getEl('photoUploadForm');
    if (photoUploadForm) {
        photoUploadForm.onsubmit = async (e) => {
            e.preventDefault();

            if (!pendingPhotoData) return;

            const title = getEl('photoTitleInput')?.value || 'Nuevo Recuerdo';
            const category = getEl('photoCategorySelect')?.value || 'MOMENTO';

            const newPhoto = {
                url: pendingPhotoData,
                title: title,
                date: new Date().toLocaleDateString(),
                tag: category
            };

            photocallData[currentTeam].push(newPhoto);
            await saveData();
            renderPhotocall();

            // Close modal and reset
            getEl('photoUploadModal')?.classList.add('hidden');
            pendingPhotoData = null;
            getEl('photoPreviewImg').style.display = 'none';
        };
    }

    window.deletePhoto = function (idx) {
        if (!window.isAdminCheck()) return alert('Solo administradores pueden borrar fotos.');
        if (!confirm('¿Borrar esta foto?')) return;
        photocallData[currentTeam].splice(idx, 1);
        saveData();
        renderPhotocall();
    };

    // --- TOTW Save & Preview ---
    // TOTW Preview Logic
    const totwInputs = ['futName', 'futRating', 'futPos', 'futImg', 'futPac', 'futSho', 'futPas', 'futDri', 'futDef', 'futPhy'];
    totwInputs.forEach(id => {
        const inp = getEl(id);
        if (inp) {
            inp.oninput = () => {
                if (id === 'futImg') {
                    const img = getEl('cardImg');
                    if (img) img.src = inp.value || 'https://fifastatic.fifaindex.com/FIFA23/players/177003.png';
                } else {
                    const targetId = 'card' + id.replace('fut', '');
                    const targetEl = getEl(targetId);
                    if (targetEl) targetEl.textContent = inp.value;
                }
            };
        }
    });

    const saveTotwBtn = getEl('saveTotwBtn');
    if (saveTotwBtn) {
        saveTotwBtn.onclick = () => {
            const node = getEl('futCardNode');
            if (!node) return;
            html2canvas(node, { useCORS: true }).then(canvas => {
                const link = document.createElement('a');
                link.download = 'fut-card.jpg';
                link.href = canvas.toDataURL('image/jpeg', 0.9);
                link.click();
            }).catch(err => alert("Error al generar la carta: " + err));
        };
    }

    // Matchday Creator
    // Matchday Preview Logic
    const mdInputs = ['mdRival', 'mdComp', 'mdTime', 'mdPlayerImg'];
    mdInputs.forEach(id => {
        const inp = getEl(id);
        if (inp) {
            inp.oninput = () => {
                if (id === 'mdPlayerImg') {
                    const img = getEl('mdPreviewImg');
                    if (img) img.src = inp.value;
                } else if (id === 'mdComp') {
                    const compDisp = getEl('mdCompDisplay');
                    if (compDisp) compDisp.textContent = inp.value;
                } else if (id === 'mdRival') {
                    const rivalDisp = getEl('mdRivalDisplay');
                    if (rivalDisp) rivalDisp.textContent = inp.value;
                } else if (id === 'mdTime') {
                    const timeDisp = getEl('mdTimeDisplay');
                    if (timeDisp) timeDisp.textContent = inp.value;
                }
            };
        }
    });

    const mdBgUpload = getEl('mdBgUpload');
    if (mdBgUpload) {
        mdBgUpload.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (re) => {
                    const mCanvas = getEl('matchdayCanvas');
                    if (mCanvas) mCanvas.querySelector('.matchday-canvas').style.backgroundImage = `url(${re.target.result})`;
                };
                reader.readAsDataURL(file);
            }
        };
    }

    const exportMatchdayBtn = getEl('exportMatchdayBtn');
    if (exportMatchdayBtn) {
        exportMatchdayBtn.onclick = () => {
            const node = getEl('matchdayExportNode');
            if (!node) return;
            html2canvas(node, { useCORS: true, backgroundColor: null }).then(canvas => {
                const link = document.createElement('a');
                link.download = 'matchday.jpg';
                link.href = canvas.toDataURL('image/jpeg', 0.9);
                link.click();
            }).catch(err => alert("Error al exportar Matchday: " + err));
        };
    }

    // --- Settings & Password Management ---
    async function renderSettings() {
        const resetList = getEl('userResetList');
        if (!resetList) return;

        if (!window.isAdminCheck()) {
            const adminSection = getEl('adminSettingsSection');
            if (adminSection) adminSection.classList.add('hidden');
            return;
        }

        resetList.innerHTML = '<p style="padding:10px; opacity:0.5;">Cargando jugadores...</p>';

        try {
            const res = await fetch(`/ api / club / ${window.currentClubId}/users`);
            const users = await res.json();

            resetList.innerHTML = '';
            if (users.length === 0) {
                resetList.innerHTML = '<p style="padding:10px; opacity:0.5;">No hay jugadores registrados.</p>';
            } else {
                users.forEach(u => {
                    const div = document.createElement('div');
                    div.className = 'user-entry';
                    div.innerHTML = `
                        <span><strong>${u.username}</strong></span>
                        <div style="display:flex; gap:10px;">
                            <button class="action-btn secondary small" onclick="window.resetUserPassword('${u.username}')">
                                <i class="ph ph-password"></i> Resetear
                            </button>
                            <button class="action-btn secondary small" style="color:#ff4757" onclick="window.deleteUser('${u.username}')">
                                <i class="ph ph-trash"></i>
                            </button>
                        </div>
                    `;
                    resetList.appendChild(div);
                });
            }
        } catch (e) {
            console.error(e);
            resetList.innerHTML = '<p style="color:#ff4757; padding:10px;">Error al cargar jugadores.</p>';
        }
    }

    // Modal Form Handler for Password (Unifying with Backend API)
    const passForm = getEl('changePassForm');
    if (passForm) {
        passForm.onsubmit = async (e) => {
            e.preventDefault();
            const oldPass = getEl('pOldPass').value;
            const newPass = getEl('pNewPass').value;

            if (newPass.length < 6) { alert('La contraseña debe tener al menos 6 caracteres'); return; }

            try {
                const res = await fetch('/api/auth/change-password', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username: currentUser,
                        oldPassword: oldPass,
                        newPassword: newPass,
                        slug: TEAM_SLUG
                    })
                });

                const data = await res.json();
                if (res.ok) {
                    window.showToast('Contraseña actualizada correctamente', 'success');
                    passForm.reset();
                    getEl('passwordModal').classList.add('hidden');
                } else {
                    window.showToast('Error: ' + (data.error || 'No se pudo actualizar'), 'error');
                }
            } catch (err) {
                console.error('Password update error:', err.message);
                window.showToast('Error de conexión', 'error');
            }
        };
    }

    window.resetUserPassword = async function (username) {
        const newPass = prompt(`Introduce la nueva contraseña para ${username}:`, '123456');
        if (newPass) {
            const idx = registeredUsers.findIndex(u => u.user === username);
            if (idx !== -1) {
                registeredUsers[idx].pass = newPass;
                await saveData();
                window.showToast(`Contraseña de ${username} actualizada`, 'success');
                renderSettings();
            }
        }
    };

    window.deleteUser = async function (username) {
        if (!confirm(`¿Eliminar permanentemente a ${username}?`)) return;

        try {
            // Try server API first
            const res = await fetch('/api/auth/user', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'x-team-slug': TEAM_SLUG,
                    'x-admin-password': localStorage.getItem(`adminPass_${TEAM_SLUG}`)
                },
                body: JSON.stringify({ slug: TEAM_SLUG, username })
            });

            if (res.ok) {
                alert(`Usuario ${username} eliminado.`);
                // Reload user list from server
                if (window.currentClubId) {
                    try {
                        const usersRes = await fetch(`/api/club/${window.currentClubId}/users`);
                        if (usersRes.ok) {
                            const users = await usersRes.json();
                            // Update local cache
                            registeredUsers = users.map(u => ({ user: u.username, username: u.username, id: u.id }));
                        }
                    } catch (e) { console.error('Error reloading users:', e); }
                }
                renderSettings();
            } else {
                const err = await res.json().catch(() => ({ error: 'Error desconocido' }));
                alert(`Error: ${err.error || 'No se pudo eliminar'}`);
            }
        } catch (e) {
            console.error('Delete user error:', e);
            alert('Error de conexión al eliminar usuario');
        }
    };

    // --- Navigation ---
    window.switchView = function (id) {
        // Alias Mapping for robustness
        const aliases = { 'squad': 'plantilla' };
        const realId = aliases[id] || id;

        currentView = realId; // Use real ID for logic
        localStorage.setItem('lastView', realId); // Persistence

        // Hide ALL view containers
        views.forEach(v => v.classList.add('hidden'));

        // Ensure specific tool views are also closed if they are not the target
        if (realId !== 'photocall') {
            document.querySelectorAll('.media-tool-section').forEach(el => el.classList.add('hidden'));
        }

        const targetView = getEl(realId + 'View');
        if (targetView) targetView.classList.remove('hidden');

        subNavBtns.forEach(b => {
            if (!b.dataset.view) return; // Skip external links (e.g. War Room)
            const view = b.dataset.view;
            let isMatch = view === realId || aliases[view] === realId;

            // SPECIAL CASE: Only highlight 'perfil' tab if viewing own profile
            if (view === 'perfil' && realId === 'perfil') {
                const target = currentProfileUser || (currentUser && !currentUser.includes('admin') ? currentUser : null);
                if (target !== currentUser) isMatch = false;
            }

            b.classList.toggle('active', isMatch);
        });

        if (realId === 'calendar' || realId === 'calendario') window.renderCalendar();
        if (realId === 'album') window.initAlbum(); // Add Album Init
        if (realId === 'alineacion' && typeof window.renderAlineacion === 'function') window.renderAlineacion();
        if (id === 'simulacion') window.renderSimulacion(); // Create logic if missing
        if (id === 'tacticas') {
            window.renderTacticsBoard(); // Initialize players on field
            window.startLiveTacticsPolling(); // Start live sync for players
        } else {
            window.stopLiveTacticsPolling(); // Stop polling when leaving tactics
        }

        // NEW: Auto-load History and API Matches when entering 'matches' view
        if (realId === 'matches') {
            if (typeof window.loadSavedHistory === 'function') window.loadSavedHistory();
            if (typeof window.fetchProClubsMatches === 'function') {
                const list = document.getElementById('proClubsMatchesList');
                if (list && (list.innerHTML.includes('Cargando') || list.innerHTML.includes('Esperando') || list.innerHTML.trim() === '')) {
                    window.fetchProClubsMatches();
                }
            }
        }

        window.renderApp();
    }
    subNavBtns.forEach(b => {
        if (!b.dataset.view) return; // Skip assigning router clicks to external links
        b.onclick = () => {
            const target = b.dataset.view;
            // If clicking 'perfil' tab directly, reset to own profile
            if (target === 'perfil') {
                currentProfileUser = null;
            }
            window.switchView(target);
        };
    });

    // --- Admin Notifications (Number requests) ---
    window.loadNumberRequests = async function() {
        if (!window.currentClubId || !window.isAdminCheck()) return;
        
        try {
            const res = await fetch(`/api/club/${window.currentClubId}/number-requests`);
            if (!res.ok) return;
            
            const reqs = await res.json();
            const pendingReqs = reqs.filter(r => r.status === 'pending');
            
            const badge = getEl('adminNotifBadge');
            if (badge) {
                if (pendingReqs.length > 0) {
                    badge.classList.remove('hidden');
                    badge.textContent = pendingReqs.length;
                } else {
                    badge.classList.add('hidden');
                }
            }
            
            // Render modal content
            const container = getEl('numberRequestsListContainer');
            if (container) {
                if (pendingReqs.length === 0) {
                    container.innerHTML = '<div class="empty-state">No hay solicitudes pendientes.</div>';
                } else {
                    container.innerHTML = pendingReqs.map(r => `
                        <div style="background: rgba(255,255,255,0.05); padding: 15px; border-radius: 10px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">
                            <div>
                                <strong style="font-size: 1.1rem; color: #fff;">${r.player}</strong>
                                <div style="color: var(--primary-accent); font-weight: bold; font-size: 0.9rem; margin-top: 4px;">
                                    Desea el dorsal: <span style="font-size: 1.2rem;">#${r.number}</span>
                                </div>
                                <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 4px;">
                                    Fecha: ${new Date(r.timestamp).toLocaleString()}
                                </div>
                            </div>
                            <div style="display: flex; gap: 8px;">
                                <button onclick="window.resolveNumberRequest('${r.player}', ${r.number}, true, this)" class="action-btn success small circle" style="background: rgba(0,255,136,0.2); border-color: #00ff88; color: #00ff88;">
                                    <i class="ph-bold ph-check"></i>
                                </button>
                                <button onclick="window.resolveNumberRequest('${r.player}', ${r.number}, false, this)" class="action-btn secondary small circle" style="background: rgba(255,60,60,0.2); border-color: #ff3c3c; color: #ff3c3c;">
                                    <i class="ph-bold ph-x"></i>
                                </button>
                            </div>
                        </div>
                    `).join('');
                }
            }
        } catch (e) {
            console.error('Error loading number requests', e);
        }
    };

    const adminNotifBtn = getEl('adminNotifBtn');
    if (adminNotifBtn) {
        adminNotifBtn.onclick = () => {
            getEl('numberRequestsModal').classList.remove('hidden');
            if (window.loadNumberRequests) window.loadNumberRequests();
        };
    }

    window.resolveNumberRequest = async function(player, number, accept, btnEl) {
        if (!confirm(`¿${accept ? 'Aprobar' : 'Rechazar'} el dorsal #${number} para ${player}?`)) return;
        
        // Optmistic UI hide
        if (btnEl) {
            const row = btnEl.closest('div[style*="background"]');
            if (row) {
                row.remove();
            }
        }

        try {
            // Re-post to backend to update notification status
            const resolveRes = await fetch(`/api/club/${window.currentClubId}/number-request/resolve`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ player, accept })
            });
            if (!resolveRes.ok) throw new Error('Error guardando la resolución');

            if (accept) {
                // Update Squad
                let playerObjToSave = null;
                for (let tm in savedSquadData) {
                    const p = savedSquadData[tm].find(x => x.name === player);
                    if (p) {
                        p.number = number;
                        p.dorsal = number.toString();
                        playerObjToSave = p;
                        break;
                    }
                }
                
                // Update Profile
                if (!userProfiles[player]) userProfiles[player] = {};
                userProfiles[player].seasonNumber = number;
                
                // Save specific player to DB
                if (playerObjToSave && window.savePlayerToDB) {
                    await window.savePlayerToDB(playerObjToSave);
                } else {
                    // Fallback to full post
                    await fetch('/api/players', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ club_id: window.currentClubId, player: playerObjToSave })
                    });
                }
                
                window.showToast('Dorsal aprobado y plantilla actualizada', 'success');
            } else {
                window.showToast('Solicitud rechazada', 'success');
            }
            
            // Background refresh to true state without blocking the user
            if (window.loadNumberRequests) window.loadNumberRequests();
            if (currentView === 'plantilla' && window.renderSquad) window.renderSquad();
            
        } catch (e) {
            window.showToast('Error resolviendo solicitud', 'error');
            console.error(e);
        }
    };
    tabBtns.forEach(b => b.onclick = () => {
        tabBtns.forEach(x => x.classList.remove('active')); b.classList.add('active');
        currentTeam = b.dataset.team; renderApp();
    });

    if (mobileModeBtn) {
        mobileModeBtn.onclick = () => {
            document.body.classList.toggle('mobile-simulation-mode');
            const isMob = document.body.classList.contains('mobile-simulation-mode');
            const icon = mobileModeBtn.querySelector('i');
            if (icon) icon.className = isMob ? 'ph-duotone ph-laptop' : 'ph-duotone ph-rocket-launch';
            setTimeout(() => { if (currentView === 'tactics') window.initWhiteboard(); }, 150);
        };
    }
























    window.changeProfilePhoto = function (e) {
        const file = e.target.files[0];
        if (!file) return;

        // Validate Size (Max 2MB)
        if (file.size > 2 * 1024 * 1024) {
            alert("La imagen es demasiado grande. Máximo 2MB.");
            return;
        }

        const reader = new FileReader();
        reader.onload = async (re) => {
            if (!userProfiles[currentUser]) userProfiles[currentUser] = {};
            userProfiles[currentUser].photo = re.target.result;
            await saveData();
            window.renderPerfil();
            alert("Foto actualizada correctamente.");
        };
        reader.onerror = (err) => alert("Error al leer el archivo: " + err);
        reader.readAsDataURL(file);
    };

    // --- Photocall Subviews Logic ---
    window.switchPhotocallSubView = function (view) {
        console.log("Switching photocall subview to:", view);
    };
    if (getEl('photocallToolsBtn')) getEl('photocallToolsBtn').onclick = () => {
        alert('Herramientas de prensa activadas');
    };

    window.updateProfileColor = async function (color, save = true) {
        const card = getEl('playerProfileCard');
        if (card) {
            card.style.borderColor = color.includes('--') ? `var(${color})` : color;
            const highlightColor = color.includes('--') ? `var(${color})` : color;
            getEl('profName').style.color = highlightColor;

            if (save) {
                if (!userProfiles[currentUser]) userProfiles[currentUser] = {};
                userProfiles[currentUser].color = color;
                await saveData();
            }
        }
    };

    // --- App Render ---
    window.renderApp = function () {
        const tm = matches.filter(m => (m.teamId || 'main') === currentTeam);

        // Stop live tactics polling when leaving tacticas view
        if (currentView !== 'tacticas' && window.stopLiveTacticsPolling) {
            window.stopLiveTacticsPolling();
        }

        if (currentView === 'home') { window.renderLiveHub(); window.renderNews(); } // Added News Render
        else if (currentView === 'matches') { renderMatches(tm); updateStatsSummary(tm); }
        else if (currentView === 'plantilla') renderSquad();
        else if (currentView === 'stats') renderStats();
        else if (currentView === 'attendance') renderAttendance();
        else if (currentView === 'calendario') renderCalendar();
        else if (currentView === 'photocall') renderPhotocall();
        else if (currentView === 'training') renderTraining();
        else if (currentView === 'scouting') renderScouting();
        else if (currentView === 'perfil') renderPerfil();
        else if (currentView === 'ajustes') renderSettings();
        else if (currentView === 'simulacion') renderSimulacion(); // Added
        else if (currentView === 'tacticas') {
            // Render the tactics board and start live polling for non-admins
            if (window.renderTacticsBoard) window.renderTacticsBoard();
            if (window.startLiveTacticsPolling) window.startLiveTacticsPolling();
        }
        updateAuthUI();
        window.renderLiveHub(); // Added Live Hub Render
    }


    // Init Event Listeners for Calendar (Missing in previous update)
    const prevMonthBtn = getEl('prevMonthBtn');
    const nextMonthBtn = getEl('nextMonthBtn');
    if (prevMonthBtn) prevMonthBtn.onclick = window.prevMonth;
    if (nextMonthBtn) nextMonthBtn.onclick = window.nextMonth;

    // Modal Listeners
    if (loginBtn) loginBtn.onclick = () => loginModal.classList.remove('hidden');
    if (signupBtn) signupBtn.onclick = () => signupModal.classList.remove('hidden');
    if (addSquadPlayerBtn) addSquadPlayerBtn.onclick = () => { editingPlayerId = null; playerForm.reset(); playerModal.classList.remove('hidden'); };
    if (addCalendarEventBtn) addCalendarEventBtn.onclick = () => calendarModal.classList.remove('hidden');

    document.querySelectorAll('.close-btn, .modal-volver, #cancelMatchBtn, #closeShareBtn').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
        };
    });

    if (formationSelect) formationSelect.onchange = () => window.initializeLineup(formationSelect.value);

    // --- Tactics / Simulation Logic (Moved Inside) ---
    let tacticsPollingInterval = null;

    function createTacticPiece(id, x, y, number) {
        const el = document.createElement('div');
        el.className = 'builder-player';
        if (number === '' || number === null) el.classList.add('token-ball');
        el.style.left = x + '%';
        el.style.top = y + '%';
        el.style.transition = 'left 0.3s ease, top 0.3s ease';
        el.textContent = number;
        el.dataset.id = id;

        // Admin Drag Logic
        let isDragging = false;
        const board = getEl('builderPitch');

        const moveAt = (clientX, clientY) => {
            const rect = board.getBoundingClientRect();
            let nx = ((clientX - rect.left) / rect.width) * 100;
            let ny = ((clientY - rect.top) / rect.height) * 100;
            nx = Math.max(0, Math.min(95, nx));
            ny = Math.max(0, Math.min(95, ny));
            el.style.left = nx + '%';
            el.style.top = ny + '%';
        };

        const onDragStart = (e) => {
            // Unrestricted drag
            isDragging = true;
            el.classList.add('dragging'); // Lock updates
            el.style.transition = 'none';
        };

        const onDragMove = (e) => {
            if (!isDragging) return;
            const clientX = e.clientX || (e.touches && e.touches[0].clientX);
            const clientY = e.clientY || (e.touches && e.touches[0].clientY);
            moveAt(clientX, clientY);
            if (e.touches) e.preventDefault();
        };

        const onDragEnd = async () => {
            if (isDragging) {
                isDragging = false;
                el.classList.remove('dragging'); // Unlock
                el.style.transition = 'left 0.3s ease, top 0.3s ease';
                if (!tacticsData[currentTeam]) tacticsData[currentTeam] = [];
                const pieceData = tacticsData[currentTeam].find(x => x.id === id);
                if (pieceData) {
                    pieceData.x = parseFloat(el.style.left);
                    pieceData.y = parseFloat(el.style.top);
                    await saveData();
                }
            }
        };

        el.onmousedown = onDragStart;
        window.addEventListener('mousemove', onDragMove);
        window.addEventListener('mouseup', onDragEnd);

        el.addEventListener('touchstart', onDragStart, { passive: false });
        window.addEventListener('touchmove', onDragMove, { passive: false });
        window.addEventListener('touchend', onDragEnd);

        el.ondblclick = async () => {
            // Unrestricted delete
            if (confirm('¿Quitar ficha?')) {
                tacticsData[currentTeam] = tacticsData[currentTeam].filter(x => x.id !== id);
                el.remove();
                await saveData();
            }
        };

        return el;
    }


    // Duplicate renderAttendance removed - using the one defined earlier in the file

    // ... (Profile Logic) ...

    window.refreshTacticsPositions = async function () {
        if (window.isAdminCheck()) return;
        try {
            const response = await fetch(API_URL);
            const allData = await response.json();
            const serverTactics = allData.tactics[currentTeam] || [];
            tacticsData[currentTeam] = serverTactics;
            const board = getEl('builderPitch');
            if (!board) return;

            // Only update if not currently interacting
            // We use a global flag or check elements
            serverTactics.forEach(p => {
                const el = board.querySelector(`[data-id="${p.id}"]`);
                if (el) {
                    // Check if dragging
                    if (!el.classList.contains('dragging')) {
                        el.style.left = p.x + '%';
                        el.style.top = p.y + '%';
                        // Safety: ensure transition is active if not dragging
                        el.style.transition = 'left 0.3s ease, top 0.3s ease';
                    }
                } else {
                    const newPiece = createTacticPiece(p.id, p.x, p.y, p.number);
                    if (p.type === 'ball') newPiece.classList.add('token-ball');
                    board.appendChild(newPiece);
                }
            });

            Array.from(board.children).forEach(child => {
                if (child.classList.contains('builder-player')) {
                    const idPiece = child.dataset.id;
                    if (!serverTactics.find(p => p.id.toString() === idPiece.toString())) {
                        // Don't remove if dragging (edge case)
                        if (!child.classList.contains('dragging')) child.remove();
                    }
                }
            });
        } catch (e) { console.error("Polling error", e); }
    };

    // --- LIGHTBOX LOGIC ---
    window.openLightbox = function (imgSrc) {
        const modal = getEl('lightboxModal');
        const img = getEl('lightboxImg');
        if (modal && img) {
            img.src = imgSrc;
            modal.classList.remove('hidden');
            modal.style.display = 'flex'; // Force flex
        }
    };

    window.closeLightbox = function () {
        const modal = getEl('lightboxModal');
        if (modal) {
            modal.classList.add('hidden');
            modal.style.display = 'none';
        }
    };

    // Close lightbox on outside click
    const lbModal = getEl('lightboxModal');
    if (lbModal) {
        lbModal.onclick = (e) => {
            if (e.target === lbModal) window.closeLightbox();
        };
    }

    // --- MOBILE CALENDAR INTERACTION ---
    // Delegated listener for calendar events
    document.addEventListener('click', (e) => {
        // Lightbox for Photo Grid
        if (e.target.closest('.photo-card')) {
            const card = e.target.closest('.photo-card');
            const img = card.querySelector('img');
            if (img) window.openLightbox(img.src);
        }

        // Mobile Calendar Expand
        if (window.innerWidth < 768 && e.target.closest('.calendar-event')) {
            const eventCard = e.target.closest('.calendar-event');
            // Toggle expanded class
            // But we need to make sure we aren't clicking a button inside it
            if (!e.target.closest('button')) {
                eventCard.classList.toggle('expanded');
            }
        }
    });

    window.initTacticsBoard = function () {
        const board = getEl('builderPitch');
        if (!board) return;
        board.innerHTML = '<div class="pitch-lines"></div>';
        const data = tacticsData[currentTeam] || [];
        data.forEach(p => {
            const piece = createTacticPiece(p.id, p.x, p.y, p.number);
            if (p.type === 'ball') piece.classList.add('token-ball');
            board.appendChild(piece);
        });
        window.renderBuilderPlayerList();
    };

    window.renderSimulacion = function () {
        const board = getEl('builderPitch');
        if (!board) return;
        if (board.innerHTML.trim() === '' || (board.children.length === 1 && board.querySelector('.pitch-lines'))) {
            window.initTacticsBoard();
        }
        if (tacticsPollingInterval) clearInterval(tacticsPollingInterval);
        if (!window.isAdminCheck()) {
            tacticsPollingInterval = setInterval(window.refreshTacticsPositions, 1000);
        }
    };

    window.renderBuilderPlayerList = function () {
        const list = getEl('builderPlayerList');
        if (!list) return;
        list.innerHTML = '';
        const squad = savedSquadData[currentTeam] || [];
        squad.forEach(p => {
            const card = document.createElement('div');
            card.className = 'builder-card';
            card.innerHTML = `<span>${p.number || '00'}</span><small>${p.name}</small>`;
            card.onclick = () => window.addPlayerToPitch(p);
            list.appendChild(card);
        });
        const info = document.createElement('p');
        info.style.fontSize = '12px'; info.style.color = '#888'; info.style.marginTop = '15px';
        info.textContent = 'Haz clic en un jugador para añadirlo al campo. Arrastra para mover.';
        list.appendChild(info);
    };

    window.addBallToken = async function () {
        // Unrestricted
        if (!tacticsData[currentTeam]) tacticsData[currentTeam] = [];
        const newPiece = { id: Date.now(), x: 50, y: 50, number: '', type: 'ball' };
        tacticsData[currentTeam].push(newPiece);
        await saveData();
        window.initTacticsBoard();
    };

    window.clearTactics = async function () {
        // Unrestricted
        if (confirm('¿Borrar toda la pizarra?')) {
            tacticsData[currentTeam] = [];
            await saveData();
            window.initTacticsBoard();
        }
    };

    window.addPlayerToPitch = async function (player) {
        // Unrestricted
        if (!tacticsData[currentTeam]) tacticsData[currentTeam] = [];
        const newPiece = { id: Date.now(), x: 50, y: 50, number: player.number, type: 'player', name: player.name };
        tacticsData[currentTeam].push(newPiece);
        await saveData();
        window.initTacticsBoard();
    };

    // --- Weekly Attendance Confirmation handled in renderAttendance ---



    // --- FC IQ TACTICS LOGIC ---

    // Roles Definitions
    const FC_ROLES = [
        { code: 'GK', name: 'Portero', icon: 'ph-hands-clapping' },
        { code: 'SW', name: 'Portero Cierre', icon: 'ph-person-simple-run' },
        { code: 'BPD', name: 'Defensa con Toque', icon: 'ph-article' },
        { code: 'CD', name: 'Defensa Central', icon: 'ph-shield' },
        { code: 'WB', name: 'Carrilero', icon: 'ph-arrow-up-right' },
        { code: 'IWB', name: 'Carrilero Invertido', icon: 'ph-arrow-elbow-left-up' },
        { code: 'DLP', name: 'Pivote Organizador', icon: 'ph-vinyl-record' },
        { code: 'BBM', name: 'Todoterreno', icon: 'ph-arrows-left-right' },
        { code: 'HB', name: 'Medio Cierre', icon: 'ph-anchor' },
        { code: 'CM', name: 'Mediocentro', icon: 'ph-crosshair' },
        { code: 'AM', name: 'Mediapunta', icon: 'ph-lightning' },
        { code: 'W', name: 'Extremo', icon: 'ph-airplane-tilt' },
        { code: 'IW', name: 'Extremo Invertido', icon: 'ph-arrow-elbow-right-up' },
        { code: 'SS', name: 'Segundo Delantero', icon: 'ph-ghost' },
        { code: 'F9', name: 'Falso 9', icon: 'ph-mask-happy' },
        { code: 'TM', name: 'Hombre Objetivo', icon: 'ph-target' },
        { code: 'AF', name: 'Delantero Avanzado', icon: 'ph-sword' },
        { code: 'PF', name: 'Delantero Presionante', icon: 'ph-paw-print' }
    ];

    window.getDefaultTactics = function () {
        return window.getFormation('4-3-3');
    };

    window.TACTICAL_FORMATIONS = {
        '4-3-3': [
            { id: 1, x: 50, y: 90, role: 'GK', number: 1 },
            { id: 2, x: 15, y: 75, role: 'WB', number: 3 },
            { id: 3, x: 38, y: 75, role: 'CD', number: 4 },
            { id: 4, x: 62, y: 75, role: 'CD', number: 5 },
            { id: 5, x: 85, y: 75, role: 'WB', number: 2 },
            { id: 6, x: 50, y: 60, role: 'DLP', number: 6 },
            { id: 7, x: 35, y: 45, role: 'BBM', number: 8 },
            { id: 8, x: 65, y: 45, role: 'AM', number: 10 },
            { id: 9, x: 15, y: 25, role: 'IW', number: 11 },
            { id: 10, x: 85, y: 25, role: 'W', number: 7 },
            { id: 11, x: 50, y: 15, role: 'F9', number: 9 }
        ],
        '4-4-2': [
            { id: 1, x: 50, y: 90, role: 'GK', number: 1 },
            { id: 2, x: 15, y: 75, role: 'WB', number: 3 },
            { id: 3, x: 38, y: 75, role: 'CD', number: 4 },
            { id: 4, x: 62, y: 75, role: 'CD', number: 5 },
            { id: 5, x: 85, y: 75, role: 'WB', number: 2 },
            { id: 6, x: 15, y: 50, role: 'W', number: 11 },
            { id: 7, x: 38, y: 50, role: 'CM', number: 8 },
            { id: 8, x: 62, y: 50, role: 'CM', number: 6 },
            { id: 9, x: 85, y: 50, role: 'W', number: 7 },
            { id: 10, x: 35, y: 20, role: 'AF', number: 9 },
            { id: 11, x: 65, y: 20, role: 'TM', number: 19 }
        ],
        '4-2-3-1': [
            { id: 1, x: 50, y: 90, role: 'GK', number: 1 },
            { id: 2, x: 15, y: 75, role: 'WB', number: 3 },
            { id: 3, x: 38, y: 75, role: 'CD', number: 4 },
            { id: 4, x: 62, y: 75, role: 'CD', number: 5 },
            { id: 5, x: 85, y: 75, role: 'WB', number: 2 },
            { id: 6, x: 35, y: 60, role: 'DLP', number: 6 },
            { id: 7, x: 65, y: 60, role: 'BBM', number: 8 },
            { id: 8, x: 50, y: 40, role: 'AM', number: 10 },
            { id: 9, x: 15, y: 40, role: 'IW', number: 11 },
            { id: 10, x: 85, y: 40, role: 'W', number: 7 },
            { id: 11, x: 50, y: 15, role: 'AF', number: 9 }
        ],
        '5-3-2': [
            { id: 1, x: 50, y: 90, role: 'GK', number: 1 },
            { id: 2, x: 10, y: 65, role: 'WB', number: 3 },
            { id: 3, x: 30, y: 75, role: 'CD', number: 4 },
            { id: 4, x: 50, y: 78, role: 'SW', number: 5 },
            { id: 5, x: 70, y: 75, role: 'CD', number: 2 },
            { id: 6, x: 90, y: 65, role: 'WB', number: 12 },
            { id: 7, x: 35, y: 50, role: 'CM', number: 8 },
            { id: 8, x: 50, y: 50, role: 'CM', number: 6 },
            { id: 9, x: 65, y: 50, role: 'CM', number: 10 },
            { id: 10, x: 35, y: 20, role: 'AF', number: 9 },
            { id: 11, x: 65, y: 20, role: 'AF', number: 19 }
        ],
        '3-5-2': [
            { id: 1, x: 50, y: 90, role: 'GK', number: 1 },
            { id: 2, x: 30, y: 75, role: 'CD', number: 4 },
            { id: 3, x: 50, y: 78, role: 'CD', number: 5 },
            { id: 4, x: 70, y: 75, role: 'CD', number: 2 },
            { id: 5, x: 10, y: 50, role: 'W', number: 3 },
            { id: 6, x: 90, y: 50, role: 'W', number: 7 },
            { id: 7, x: 35, y: 55, role: 'DLP', number: 6 },
            { id: 8, x: 65, y: 55, role: 'BBM', number: 8 },
            { id: 9, x: 50, y: 40, role: 'AM', number: 10 },
            { id: 10, x: 35, y: 20, role: 'AF', number: 9 },
            { id: 11, x: 65, y: 20, role: 'TM', number: 19 }
        ]
    };

    window.getFormation = function (name) {
        // Return deep copy to prevent reference issues
        return JSON.parse(JSON.stringify(window.TACTICAL_FORMATIONS[name] || window.TACTICAL_FORMATIONS['4-3-3']));
    };

    window.applyFormation = function (name) {
        const formationTemplate = window.getFormation(name); // Deep copy of template
        const squad = savedSquadData[currentTeam] || []; // Get current squad

        // Merge Squad into Formation
        // We map the first 11 squad players to the 11 formation slots
        formationTemplate.forEach((slot, index) => {
            if (squad[index]) {
                const player = squad[index];
                slot.name = player.name; // Sync Name
                slot.number = player.number || slot.number; // Sync Number
                slot.playerId = player.id; // Store Reference
                // slot.role is kept from template default, or could be inferred
            } else {
                slot.name = 'Vacante';
            }
        });

        tacticsData[currentTeam] = formationTemplate;
        window.renderTacticsBoard();
        console.log(`Applied formation ${name} with ${squad.length} players linked.`);
    };

    window.renderTacticsBoard = function () {
        const container = getEl('tacticalPlayersLayer');
        if (!container) return;
        container.innerHTML = '';

        // Get Current Team Data
        let teamTactics = tacticsData[currentTeam];

        // Auto-init if empty using current squad
        if (!teamTactics || teamTactics.length === 0) {
            window.applyFormation('4-3-3');
            teamTactics = tacticsData[currentTeam];
        }

        teamTactics.forEach(p => {
            const el = document.createElement('div');
            el.className = `tactical-player ${p.role ? 'has-role' : ''}`;
            el.style.left = `${p.x}%`;
            el.style.top = `${p.y}%`;
            el.dataset.id = p.id;

            // Find Icon
            const roleDef = FC_ROLES.find(r => r.code === p.role) || { icon: 'ph-circle', name: '' };

            // Format Name (First word or Initial. Lastname)
            let displayName = p.name || '';
            if (displayName.includes(' ')) {
                const parts = displayName.split(' ');
                displayName = parts[0][0] + '. ' + parts[parts.length - 1];
            }
            if (displayName.length > 10) displayName = displayName.substring(0, 8) + '..';

            el.innerHTML = `
                <div class="tp-ring">
                    <span style="font-size:16px;">${p.number}</span>
                    <div class="tp-role-icon"><i class="ph-bold ${roleDef.icon}"></i></div>
                    <div class="tp-role-label">${p.role || ''}</div>
                </div>
                <!-- Name Label Below Token -->
                <div style="position:absolute; bottom:-35px; width:120px; left:50%; transform:translateX(-50%); text-align:center;">
                    <span style="background:rgba(0,0,0,0.7); color:white; padding:2px 6px; border-radius:4px; font-size:11px; font-weight:bold; white-space:nowrap;">
                        ${displayName}
                    </span>
                </div>
            `;

            // Drag Events
            el.onmousedown = (e) => startDrag(e, el, p);
            el.ontouchstart = (e) => startDrag(e, el, p);

            // Click for Menu
            el.onclick = (e) => {
                if (window.didDrag) return;
                openRoleMenu(p, el);
            };

            container.appendChild(el);
        });
    };

    let activeDrag = null;
    let dragData = null;
    window.didDrag = false;

    function startDrag(e, el, data) {
        if (e.target.closest('.role-menu')) return; // Ignore if menu

        e.preventDefault(); // Prevent scroll/selection
        window.didDrag = false;
        activeDrag = el;
        dragData = data;

        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        // Calculate offset (cursor vs element center)
        const rect = el.getBoundingClientRect();
        window.dragOffset = {
            x: clientX - rect.left - (rect.width / 2),
            y: clientY - rect.top - (rect.height / 2)
        };

        const startX = clientX;
        const startY = clientY;

        const onMove = (em) => {
            if (!activeDrag) return;
            const cx = em.touches ? em.touches[0].clientX : em.clientX;
            const cy = em.touches ? em.touches[0].clientY : em.clientY;

            // Simple Drag Threshold
            if (Math.abs(cx - startX) > 5 || Math.abs(cy - startY) > 5) window.didDrag = true;

            const pitch = getEl('tacticalPlayersLayer');
            const pRect = pitch.getBoundingClientRect();

            // Calculate Percentage (0-100) relative to pitch
            let newX = ((cx - pRect.left) / pRect.width) * 100;
            let newY = ((cy - pRect.top) / pRect.height) * 100;

            // Clamp
            newX = Math.max(0, Math.min(100, newX));
            newY = Math.max(0, Math.min(100, newY));

            activeDrag.style.left = `${newX}%`;
            activeDrag.style.top = `${newY}%`;

            // Update Data Live (Optimistic)
            dragData.x = newX;
            dragData.y = newY;
        };

        const onUp = async () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            document.removeEventListener('touchmove', onMove);
            document.removeEventListener('touchend', onUp);
            activeDrag = null;

            // Broadcast live position update (admin only)
            if (window.isAdminCheck && window.isAdminCheck() && dragData) {
                // Try Supabase Realtime first (instant)
                if (window.broadcastTacticsUpdate) {
                    await window.broadcastTacticsUpdate();
                }

                // Also save to API for persistence
                try {
                    await fetch('/api/live-tactics', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            team: currentTeam,
                            positions: tacticsData[currentTeam]
                        })
                    });
                    console.log('Live tactics saved to API');
                } catch (err) {
                    console.warn('Could not save live tactics:', err);
                }
            }

            dragData = null;
        };

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
        document.addEventListener('touchmove', onMove, { passive: false });
        document.addEventListener('touchend', onUp);
    }

    // --- LIVE TACTICS POLLING (for non-admins) ---
    let liveTacticsInterval = null;

    window.startLiveTacticsPolling = function () {
        // Only poll if NOT admin (admins are broadcasters)
        if (window.isAdminCheck && window.isAdminCheck()) {
            console.log('Admin mode: not polling, broadcasting instead');
            return;
        }

        // Start polling for live tactics updates
        if (liveTacticsInterval) clearInterval(liveTacticsInterval);

        liveTacticsInterval = setInterval(async () => {
            try {
                const res = await fetch(`/api/live-tactics?team=${currentTeam}`);
                const data = await res.json();

                if (data.positions && data.positions.length > 0) {
                    tacticsData[currentTeam] = data.positions;
                    window.renderTacticsBoard();
                }
            } catch (err) {
                // Silent fail - network issues should not spam console
            }
        }, 1000); // Poll every 1 second

        console.log('📡 Live tactics polling started');
    };

    window.stopLiveTacticsPolling = function () {
        if (liveTacticsInterval) {
            clearInterval(liveTacticsInterval);
            liveTacticsInterval = null;
            console.log('📡 Live tactics polling stopped');
        }
    };

    function openRoleMenu(playerData, el) {
        const menu = getEl('roleSelectorMenu');
        const list = getEl('roleOptionsList');

        // Populate
        list.innerHTML = '';
        FC_ROLES.forEach(role => {
            const btn = document.createElement('button');
            btn.className = `role-btn ${playerData.role === role.code ? 'active' : ''}`;
            btn.innerHTML = `<span>${role.name}</span> <span style="opacity:0.6; font-size:10px;">${role.code}</span>`;
            btn.onclick = () => {
                playerData.role = role.code;
                window.renderTacticsBoard(); // Re-render to update icon
                menu.classList.add('hidden');
            };
            list.appendChild(btn);
        });

        // Position Menu near player
        // Simple strategy: Center of screen or fixed offset? 
        // Let's use absolute positioning relative to view container
        const rect = el.getBoundingClientRect();
        const viewRect = getEl('tacticasView').getBoundingClientRect();

        // Calculate relative position
        let top = rect.bottom - viewRect.top + 10;
        let left = rect.left - viewRect.left - 80; // slightly centered

        // Bounds Check
        if (left < 10) left = 10;
        if (left + 200 > viewRect.width) left = viewRect.width - 210;

        menu.style.top = `${top}px`;
        menu.style.left = `${left}px`;
        menu.classList.remove('hidden');
    }

    // --- TACTICS LIBRARY LOGIC ---
    let tacticsLibrary = [];

    window.renderLibrary = function () {
        const list = getEl('tacticsLibraryList');
        if (!list) return;
        list.innerHTML = '';

        if (tacticsLibrary.length === 0) {
            list.innerHTML = '<div class="empty-msg">No hay jugadas guardadas</div>';
            return;
        }

        tacticsLibrary.forEach((play, idx) => {
            const item = document.createElement('div');
            item.className = 'library-item';
            item.innerHTML = `
                <div style="display:flex; flex-direction:column;">
                    <span>${play.name}</span>
                    <small style="font-size:10px; color:#888;">${play.date}</small>
                </div>
                <button class="delete-btn" onclick="event.stopPropagation(); window.deletePlay(${idx})"><i class="ph-bold ph-trash"></i></button>
            `;
            item.onclick = () => {
                if (confirm(`¿Cargar jugada "${play.name}"?`)) {
                    tacticsData[currentTeam] = JSON.parse(JSON.stringify(play.data)); // Deep copy restore
                    window.renderTacticsBoard();
                }
            };
            list.appendChild(item);
        });
    };

    window.deletePlay = async function (idx) {
        if (confirm('¿Eliminar esta jugada?')) {
            tacticsLibrary.splice(idx, 1);
            await saveData();
            window.renderLibrary();
        }
    };

    if (getEl('toggleLibraryBtn')) {
        getEl('toggleLibraryBtn').onclick = () => {
            const panel = getEl('tacticsLibraryPanel');
            panel.classList.toggle('hidden');
            if (!panel.classList.contains('hidden')) {
                window.renderLibrary();
            }
        };
    }

    // Prevent clicks inside the panel from closing it
    if (getEl('tacticsLibraryPanel')) {
        getEl('tacticsLibraryPanel').onclick = (e) => {
            e.stopPropagation();
        };
    }

    if (getEl('closeLibraryBtn')) {
        getEl('closeLibraryBtn').onclick = () => getEl('tacticsLibraryPanel').classList.add('hidden');
    }

    // --- DRAGGABLE LIBRARY PANEL (ADMIN ONLY) ---
    const libraryPanel = getEl('tacticsLibraryPanel');
    if (libraryPanel) {
        let isDragging = false;
        let dragOffsetX = 0;
        let dragOffsetY = 0;

        const onDragStart = (e) => {
            // Only allow admins to drag
            if (!window.isAdminCheck || !window.isAdminCheck()) return;

            // Only start drag from the header (h4)
            if (!e.target.closest('h4')) return;

            // Now we know we're dragging, prevent default
            e.preventDefault();
            e.stopPropagation();

            isDragging = true;

            // Get the parent container for relative positioning
            const parentRect = libraryPanel.parentElement.getBoundingClientRect();
            const panelRect = libraryPanel.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;

            // Convert current position to left/top if using right positioning
            if (!libraryPanel.style.left || libraryPanel.style.left === 'auto') {
                libraryPanel.style.left = (panelRect.left - parentRect.left) + 'px';
                libraryPanel.style.right = 'auto';
            }
            if (!libraryPanel.style.top || libraryPanel.style.top === 'auto') {
                libraryPanel.style.top = (panelRect.top - parentRect.top) + 'px';
            }

            dragOffsetX = clientX - panelRect.left;
            dragOffsetY = clientY - panelRect.top;

            libraryPanel.style.cursor = 'grabbing';
            libraryPanel.classList.add('is-dragging');
        };

        const onDragMove = (e) => {
            if (!isDragging) return;
            e.preventDefault();

            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;

            // Get the parent container for relative positioning
            const parentRect = libraryPanel.parentElement.getBoundingClientRect();

            // Calculate new position relative to parent
            let newLeft = clientX - parentRect.left - dragOffsetX;
            let newTop = clientY - parentRect.top - dragOffsetY;

            // Clamp to keep panel visible
            newLeft = Math.max(0, Math.min(parentRect.width - 100, newLeft));
            newTop = Math.max(0, Math.min(parentRect.height - 50, newTop));

            libraryPanel.style.left = newLeft + 'px';
            libraryPanel.style.top = newTop + 'px';
            libraryPanel.style.right = 'auto';
        };

        const onDragEnd = () => {
            if (isDragging) {
                isDragging = false;
                libraryPanel.style.cursor = '';
                libraryPanel.classList.remove('is-dragging');
            }
        };

        libraryPanel.addEventListener('mousedown', onDragStart);
        libraryPanel.addEventListener('touchstart', onDragStart, { passive: false });
        document.addEventListener('mousemove', onDragMove);
        document.addEventListener('touchmove', onDragMove, { passive: false });
        document.addEventListener('mouseup', onDragEnd);
        document.addEventListener('touchend', onDragEnd);

        // Set cursor style on header for admins
        const header = libraryPanel.querySelector('h4');
        if (header) {
            header.style.cursor = 'grab';
        }
    }

    if (getEl('saveTacticsBtn')) {
        getEl('saveTacticsBtn').onclick = async () => {
            const name = prompt("Nombre de la jugada:");
            if (!name) return;

            const tacticObj = {
                name: name,
                formation: getEl('tacticalFormationSelect')?.value || 'Libre',
                tokens: tacticsData[currentTeam] // Current snapshot
            };

            try {
                const res = await fetch('/api/tactics', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        club_id: window.currentClubId,
                        tactic: tacticObj
                    })
                });

                if (res.ok) {
                    // Refresh library
                    const tacticsRes = await fetch(`/api/club/${window.currentClubId}/tactics`);
                    if (tacticsRes.ok) {
                        const rawTactics = await tacticsRes.json();
                        // Map database fields to frontend format
                        window.tacticsLibrary = rawTactics.map(t => ({
                            id: t.id,
                            name: t.name,
                            date: new Date(t.created_at).toLocaleDateString(),
                            data: t.tokens
                        }));
                        window.renderLibrary();
                        alert('Jugada guardada en Biblioteca.');
                    }
                } else {
                    alert("Error al guardar táctica");
                }
            } catch (e) {
                console.error(e);
                alert("Error de red");
            }
        };
    }

    // Original Formation Logic...
    if (getEl('tacticalFormationSelect')) {
        getEl('tacticalFormationSelect').onchange = async (e) => {
            if (confirm('¿Cambiar formación? Se perderán las posiciones actuales.')) {
                window.applyFormation(e.target.value);

                // Broadcast formation change to Live API
                try {
                    await fetch('/api/live-tactics', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            team: currentTeam,
                            positions: tacticsData[currentTeam]
                        })
                    });
                } catch (err) { console.error('Error Syncing Formation:', err); }

            } else {
                e.target.value = '4-3-3';
            }
        };
    }

    if (getEl('resetTacticsBtn')) {
        getEl('resetTacticsBtn').onclick = async () => {
            if (confirm('¿Reiniciar a la formación por defecto (4-3-3)?')) {
                window.applyFormation('4-3-3');
                if (getEl('tacticalFormationSelect')) getEl('tacticalFormationSelect').value = '4-3-3';
                await saveData(); // Save the reset to persist on reload

                // Broadcast reset to Live API so other users see it instantly
                try {
                    await fetch('/api/live-tactics', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            team: currentTeam,
                            positions: tacticsData[currentTeam]
                        })
                    });
                } catch (e) { console.error('Error Syncing Reset:', e); }
            }
        };
    }

    // Load State Extension
    // Need to hook into existing loadState to read library
    // Since loadState is defined earlier, we must rely on 'data' being global or accessible?
    // Actually, I need to update loadState function to read tacticsLib.
    // I can do this by handling it in the initial sync block or creating a restore helper.
    // For now, let's assume 'data' contains it.
    // I will modify loadState in previous chunk logic if possible, or just add a global init.
    // Wait, loadState calls 'checkAndInitTactic'.
    // Let's modify the loadState logic via a separate tool or assume it loads into a global config.
    // Actually, 'tacticsLibrary' needs to be populated from 'savedData'.
    // I will write a small init shim here.


    // --- STICKER ALBUM LOGIC ---
    // NOTE: window.stickersDB is populated by loadStateSaaS from server data.
    // We define defaultStickers as a fallback, but always read from window.stickersDB.
    const defaultStickers = [
        { id: "s_001", name: "Escudo Club", type: "Special", rarity: "holographic", image: "https://placehold.co/300x400/FFD700/000000?text=ESCUDO", number: 1, section: "CD Real Sport" },
        { id: "s_002", name: "Estadio", type: "Special", rarity: "gold", image: "https://placehold.co/300x400/008000/FFFFFF?text=ESTADIO", number: 2, section: "CD Real Sport" },
        { id: "p_001", name: "Capitán", type: "Player", rarity: "gold", image: "https://placehold.co/300x400/0000FF/FFFFFF?text=CAPITAN", number: 3, section: "CD Real Sport" },
        { id: "p_002", name: "Portero Top", type: "Player", rarity: "silver", image: "https://placehold.co/300x400/808080/FFFFFF?text=GK", number: 4, section: "CD Real Sport" },
        { id: "p_003", name: "Goleador", type: "Player", rarity: "holographic", image: "https://placehold.co/300x400/FF00FF/FFFFFF?text=GOLEADOR", number: 5, section: "CD Real Sport" },
        { id: "p_004", name: "Defensa Muro", type: "Player", rarity: "bronze", image: "https://placehold.co/300x400/A52A2A/FFFFFF?text=DEF", number: 6, section: "CD Real Sport" },
        { id: "m_001", name: "Gol del Ascenso", type: "Moment", rarity: "holographic", image: "https://placehold.co/300x400/000/fff?text=MOMENTO", number: 7, section: "Momentos" },
        { id: "m_002", name: "Paradón Final", type: "Moment", rarity: "gold", image: "https://placehold.co/300x400/000/fff?text=PARADON", number: 8, section: "Momentos" }
    ];

    // Helper function to get stickers - always returns fresh data from window.stickersDB
    // Note: We only initialize with defaults if stickersDB doesn't exist at all (undefined)
    // An empty array means all stickers were deleted intentionally
    function getStickersDB() {
        if (window.stickersDB === undefined) {
            window.stickersDB = defaultStickers;
        }
        return window.stickersDB || [];
    }

    // -- Functions --
    window.initAlbum = (targetUser = null) => {
        const albumGrid = getEl('mainTeamGrid');
        const momentsGrid = getEl('momentsGrid');
        if (!albumGrid || !momentsGrid) return;

        // Determine which user's album to show
        const albumOwner = targetUser || window.viewingAlbumUser || currentUser;
        window.viewingAlbumUser = albumOwner; // Store for persistence

        // Show "back to profile" button if viewing someone else's
        const backBtn = getEl('albumBackBtn');
        if (backBtn) {
            if (albumOwner && albumOwner !== currentUser) {
                backBtn.style.display = 'flex';
                backBtn.onclick = () => {
                    window.viewingAlbumUser = null;
                    if (window.viewPlayerProfile) window.viewPlayerProfile(albumOwner);
                    else window.switchView('perfil');
                };
            } else {
                backBtn.style.display = 'none';
            }
        }

        // Update header/title if elements exist
        const albumTitle = getEl('albumOwnerTitle');
        if (albumTitle) {
            albumTitle.textContent = (albumOwner === currentUser) ? 'Mi Álbum' : `Álbum de ${albumOwner}`;
        }

        // Hide personal actions for visitors
        const openPackBtn = getEl('openPackBtn');
        const coinContainer = getEl('coinDisplayContainer');
        if (albumOwner && albumOwner !== currentUser) {
            if (openPackBtn) openPackBtn.style.display = 'none';
            if (coinContainer) coinContainer.style.display = 'none';
        } else {
            if (openPackBtn) openPackBtn.style.display = '';
            if (coinContainer) coinContainer.style.display = '';
            window.updateCoinDisplay();
        }

        // Ensure collections object exists in global data
        if (!window.savedData) window.savedData = {};
        if (!window.savedData.collections) window.savedData.collections = {};

        const albumUser = albumOwner;
        let myCollection = window.savedData.collections[albumUser] || {};

        // Admin Override: If admin, they virtually "own" everything for distribution purposes or viewing?
        // "Administradores tienen todos los cromos y pueden repartir"
        // Let's make Admins see quantity 1 for all if not in their collection, or just special UI
        const isAdmin = window.isAdminCheck();

        albumGrid.innerHTML = '';
        momentsGrid.innerHTML = '';

        let totalStickers = getStickersDB().length;
        let ownedCount = 0;
        let duplicatesCount = 0;

        getStickersDB().forEach(sticker => {
            let count = myCollection[sticker.id] || 0;

            // Admin "God Mode": Visually possess all for interface consistency, but track real count for stats?
            // Actually, better to just let Admin see everything unlocked.
            const isUnlocked = count > 0 || isAdmin;

            if (count > 0) ownedCount++;
            if (count > 1) duplicatesCount += (count - 1);

            const slot = document.createElement('div');
            // If Admin, show as 'holographic' or base rarity to look nice, even if count 0
            const rarityClass = isUnlocked ? sticker.rarity : 'empty';
            slot.className = `sticker-slot ${rarityClass} ${sticker.rarity}`;
            slot.dataset.number = sticker.number;

            if (isUnlocked) {
                // Render Sticker with lazy loading
                slot.innerHTML = `
                    <img src="${sticker.image}" 
                         class="sticker-img" 
                         alt="${sticker.name}" 
                         loading="lazy" 
                         decoding="async"
                         onerror="this.src='https://placehold.co/300x400?text=Error'">
                    <div class="sticker-info">
                        <span class="sticker-name">${sticker.name}</span>
                    </div>
                    ${count > 1 ? `<div class="sticker-count">+${count - 1}</div>` : ''}
                `;

                // Add Click-to-Zoom
                slot.style.cursor = 'pointer';
                slot.onclick = () => window.openZoomModal(sticker);

            } else {
                // Render Silhouette (no image needed)
                slot.innerHTML = `
                    <div style="font-size:3rem; opacity:0.1; font-weight:bold;">${sticker.number}</div>
                `;
            }

            // Admin Edit Button
            if (window.isAdminCheck()) {
                const editBtn = document.createElement('button');
                editBtn.className = 'action-btn secondary small';
                editBtn.innerHTML = '<i class="ph-bold ph-pencil-simple"></i>';
                editBtn.style.cssText = 'position:absolute; top:2px; right:2px; z-index:10; padding:2px; width:20px; height:20px; min-width:unset;';
                editBtn.onclick = (e) => {
                    e.stopPropagation();
                    window.editSticker(sticker.id);
                };
                slot.appendChild(editBtn);

                // Admin DELETE Button
                const deleteBtn = document.createElement('button');
                deleteBtn.className = 'action-btn secondary small';
                deleteBtn.innerHTML = '<i class="ph-bold ph-trash"></i>';
                deleteBtn.style.cssText = 'position:absolute; top:2px; left:2px; z-index:10; padding:2px; width:20px; height:20px; min-width:unset; color:#ff4757;';
                deleteBtn.title = "Eliminar cromo";
                deleteBtn.onclick = (e) => {
                    e.stopPropagation();
                    window.deleteSticker(sticker.id);
                };
                slot.appendChild(deleteBtn);

                // Admin GIFT Button
                const giftBtn = document.createElement('button');
                giftBtn.className = 'action-btn primary small';
                giftBtn.innerHTML = '<i class="ph-bold ph-gift"></i>';
                giftBtn.style.cssText = 'position:absolute; bottom:2px; right:2px; z-index:10; padding:2px; width:20px; height:20px; min-width:unset; font-size:12px;';
                giftBtn.title = "Regalar cromo a jugador";
                giftBtn.onclick = (e) => {
                    e.stopPropagation(); // prevent modal opening
                    window.openGiftModal(sticker);
                };
                slot.appendChild(giftBtn);
            }

            if (sticker.section === "Momentos") {
                momentsGrid.appendChild(slot);
            } else {
                albumGrid.appendChild(slot);
            }
        });

        // Update Stats (If Admin, show "Visual Total"?)
        // If Admin, they see 100% unlocked, so count should reflect that? Or show 0/0?
        // Let's show real stats for Admin's personal collection, even if they see all unlocked.

        getEl('albumTotalCount').innerText = `${ownedCount}/${totalStickers}`;
        getEl('albumProgress').innerText = Math.floor((ownedCount / totalStickers) * 100) + '%';
        getEl('albumDuplicates').innerText = duplicatesCount;

        // Update Sport Coins Display
        window.updateCoinDisplay();

        // Check Daily Pack Availability
        checkDailyPack();
        if (window.updateCoinDisplay) window.updateCoinDisplay();
    };

    // --- GIFTING LOGIC ---
    window.openGiftModal = (sticker) => {
        // Create dynamic modal for user selection if not exists
        let modal = getEl('giftStickerModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'giftStickerModal';
            modal.className = 'modal-overlay hidden';
            modal.innerHTML = `
                <div class="modal-content glass-panel" style="max-width:400px;">
                    <div class="modal-header">
                        <h3><i class="ph-bold ph-gift"></i> Regalar Cromo</h3>
                        <button onclick="document.getElementById('giftStickerModal').classList.add('hidden')" class="close-btn"><i class="ph-bold ph-x"></i></button>
                    </div>
                    <div style="margin-top:20px; text-align:center;">
                        <img id="giftStickerImg" src="" style="width:100px; height:auto; margin-bottom:10px;">
                        <h4 id="giftStickerName"></h4>
                        <p style="opacity:0.7; font-size:12px; margin-bottom:20px;">Selecciona el jugador que recibirá este cromo:</p>
                        
                        <div id="giftUserList" style="text-align:left; max-height:200px; overflow-y:auto; display:flex; flex-direction:column; gap:5px;">
                            <!-- Users injected here -->
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        getEl('giftStickerImg').src = sticker.image;
        getEl('giftStickerName').innerText = sticker.name;

        const list = getEl('giftUserList');
        list.innerHTML = '';

        // Populate with Registered Users
        // Use local scope 'registeredUsers' if available, or window.savedData.users
        const users = (typeof registeredUsers !== 'undefined' && registeredUsers.length > 0) ? registeredUsers : (window.savedData && window.savedData.users ? window.savedData.users : []);

        if (users.length === 0) {
            // Fallback: Try to build from collections keys if users list missing
            if (window.savedData && window.savedData.collections) {
                const keys = Object.keys(window.savedData.collections);
                keys.forEach(k => users.findIndex(u => u.username === k) === -1 && users.push({ username: k }));
            }

            // Populate from Squad Data (Main & Academy) as requested
            if (savedSquadData) {
                ['main', 'academy'].forEach(team => {
                    if (savedSquadData[team]) {
                        savedSquadData[team].forEach(p => {
                            if (p.name && users.findIndex(u => u.username === p.name) === -1) {
                                users.push({ username: p.name });
                            }
                        });
                    }
                });
            }
        }

        if (users.length === 0) {
            list.innerHTML = '<p style="text-align:center; opacity:0.5;">No hay usuarios registrados</p>';
        }

        users.forEach(u => {
            const row = document.createElement('button');
            row.className = 'library-item'; // reuse style
            row.style.justifyContent = 'space-between';
            row.innerHTML = `
                <span>${u.username}</span>
                <i class="ph-bold ph-paper-plane-right"></i>
            `;
            row.onclick = () => window.sendGift(sticker, u.username);
            list.appendChild(row);
        });

        modal.classList.remove('hidden');
    };

    window.sendGift = async (sticker, targetUsername) => {
        if (!confirm(`¿Enviar "${sticker.name}" a ${targetUsername}?`)) return;

        if (!window.savedData.collections[targetUsername]) {
            window.savedData.collections[targetUsername] = {};
        }

        const userCol = window.savedData.collections[targetUsername];
        userCol[sticker.id] = (userCol[sticker.id] || 0) + 1;

        await saveData();
        alert(`¡Cromo enviado exitosamente a ${targetUsername}!`);
        getEl('giftStickerModal').classList.add('hidden');
    };

    // --- ZOOM LOGIC ---
    window.openZoomModal = (sticker) => {
        const modal = getEl('stickerZoomModal');
        const img = getEl('zoomedStickerImg');
        const name = getEl('zoomedStickerName');
        const rarity = getEl('zoomedStickerRarity');

        if (!modal || !img) return;

        img.src = sticker.image;
        name.innerText = sticker.name;
        rarity.innerText = sticker.rarity.toUpperCase();

        // Rarity Colors
        let color = '#fff';
        if (sticker.rarity === 'bronze') color = '#cd7f32';
        if (sticker.rarity === 'silver') color = '#c0c0c0';
        if (sticker.rarity === 'gold') color = '#ffd700';
        if (sticker.rarity === 'holographic') color = '#00ffff';

        name.style.color = color;
        img.style.boxShadow = `0 0 50px ${color}80`; // 50% opacity hex

        modal.classList.remove('hidden');
        setTimeout(() => modal.firstElementChild.style.transform = 'scale(1)', 10);
    };

    // Close Zoom on background click
    if (getEl('stickerZoomModal')) {
        getEl('stickerZoomModal').onclick = (e) => {
            if (e.target === getEl('stickerZoomModal')) {
                getEl('stickerZoomModal').firstElementChild.style.transform = 'scale(0.8)';
                setTimeout(() => getEl('stickerZoomModal').classList.add('hidden'), 200);
            }
        };
    }


    // --- ADMIN STICKER LOGIC ---
    if (getEl('addStickerBtn')) {
        getEl('addStickerBtn').onclick = () => {
            // Auto-increment number suggestion before opening
            const maxNum = getStickersDB().reduce((max, s) => Math.max(max, s.number || 0), 0);
            window.openNewSticker(); // Opens modal and hides album
            getEl('stkNumber').value = maxNum + 1;
        };
    }

    // Image Upload Handler -- NEW
    if (getEl('stkImageUpload')) {
        getEl('stkImageUpload').onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;

            if (file.size > 2 * 1024 * 1024) {
                alert("La imagen es demasiado grande. Máximo 2MB.");
                return;
            }

            const reader = new FileReader();
            reader.onload = (re) => {
                getEl('stkImage').value = re.target.result; // Set Base64 to Input
                window.previewStickerImg(); // Update Preview
            };
            reader.onerror = (err) => alert("Error al leer archivo.");
            reader.readAsDataURL(file);
        };
    }

    // --- STICKER EDITOR OPEN/CLOSE HELPERS (hide album while editing) ---
    window.openStickerEditor = () => {
        // Hide album content while editing using the hidden class for consistency
        const albumContent = getEl('albumView');
        if (albumContent) albumContent.classList.add('hidden');
        // Show modal
        getEl('stickerAdminModal').classList.remove('hidden');
    };

    window.closeStickerEditor = () => {
        // Hide modal
        getEl('stickerAdminModal').classList.add('hidden');
        // Re-show album view properly (using switchView instead of display manipulation)
        if (window.switchView) {
            window.switchView('album');
        } else {
            // Fallback: restore album content manually
            const albumContent = getEl('albumView');
            if (albumContent) albumContent.classList.remove('hidden');
        }
        // Re-render album to show changes
        window.initAlbum();
    };

    window.openNewSticker = () => {
        // Reset form for new sticker
        getEl('stkId').value = '';
        getEl('stkName').value = '';
        getEl('stkNumber').value = '';
        getEl('stkType').value = 'player';
        getEl('stkRarity').value = 'common';
        getEl('stkSection').value = 'CD Real Sport';
        getEl('stkImage').value = '';
        getEl('deleteStickerBtn').classList.add('hidden');
        getEl('stkPreview').innerHTML = '<span style="font-size:10px; opacity:0.5;">Preview</span>';
        window.openStickerEditor(); // Opens modal and hides album
    };

    window.editSticker = (id) => {
        const s = (window.stickersDB || []).find(st => st.id === id);
        if (!s) return;
        getEl('stkId').value = s.id;
        getEl('stkName').value = s.name;
        getEl('stkNumber').value = s.number;
        getEl('stkType').value = s.type;
        getEl('stkRarity').value = s.rarity;
        getEl('stkSection').value = s.section || 'CD Real Sport';
        getEl('stkImage').value = s.image;

        getEl('deleteStickerBtn').classList.remove('hidden');
        getEl('deleteStickerBtn').onclick = () => window.deleteSticker(s.id); // Bind delete action
        window.openStickerEditor(); // Opens modal and hides album
        window.previewStickerImg();
    };

    window.deleteSticker = async (id) => {
        if (!confirm("¿Seguro que quieres eliminar este cromo? Esto lo borrará de TODOS los usuarios.")) return;

        try {
            const res = await fetch(`/api/club/${window.currentClubId}/sticker/${id}`, {
                method: 'DELETE'
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Error al eliminar');
            }

            // Update local state to match server
            if (!window.stickersDB) window.stickersDB = [];
            window.stickersDB = window.stickersDB.filter(s => s.id !== id);

            // Remove from ALL collections locally
            if (window.savedData && window.savedData.collections) {
                Object.keys(window.savedData.collections).forEach(uid => {
                    if (window.savedData.collections[uid][id]) {
                        delete window.savedData.collections[uid][id];
                    }
                });
            }

            window.closeStickerEditor();
            window.initAlbum();
            window.showToast('Cromo eliminado permanentemente', 'success');

        } catch (err) {
            console.error('Delete sticker error:', err.message);
            window.showToast('Error al eliminar el cromo: ' + err.message, 'error');
        }
    };

    window.previewStickerImg = () => {
        const url = getEl('stkImage').value;
        const div = getEl('stkPreview');
        if (url) {
            div.innerHTML = `<img src="${url}" style="height:100px; width:auto;">`;
        } else {
            div.innerHTML = '<span style="opacity:0.5; font-size:12px;">Vista Previa</span>';
        }
    };

    // Save sticker (create or update)
    window.saveSticker = async () => {
        const id = getEl('stkId').value;
        const name = getEl('stkName').value.trim();
        const number = parseInt(getEl('stkNumber').value) || 0;
        const type = getEl('stkType').value;
        const rarity = getEl('stkRarity').value;
        const section = getEl('stkSection').value;
        const image = getEl('stkImage').value;

        if (!name) {
            window.showToast('Por favor, introduce un nombre para el cromo.', 'warning');
            return;
        }

        const stickerData = { name, number, type, rarity, section, image };
        if (id) stickerData.id = id; // Include ID for updates

        try {
            // Use dedicated POST endpoint for guaranteed persistence
            const res = await fetch(`/api/club/${window.currentClubId}/sticker`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sticker: stickerData })
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Error al guardar');
            }

            const result = await res.json();

            // Update local state
            if (!window.stickersDB) window.stickersDB = [];
            if (id) {
                const idx = window.stickersDB.findIndex(s => s.id === id);
                if (idx !== -1) {
                    window.stickersDB[idx] = result.sticker;
                }
            } else {
                window.stickersDB.push(result.sticker);
            }

            window.closeStickerEditor();
            window.initAlbum();
            window.showToast(id ? 'Cromo actualizado correctamente' : 'Cromo creado correctamente', 'success');

        } catch (e) {
            console.error('Sticker save error:', e.message);
            window.showToast('Error al guardar el cromo: ' + e.message, 'error');
        }
    };

    // --- SPORT COINS HELPERS ---
    window.getUserCoins = (username) => {
        if (!username) return 0;
        if (!window.savedData) window.savedData = {};
        if (!window.savedData.coins) window.savedData.coins = {};
        return window.savedData.coins[username] || 0;
    };

    window.setUserCoins = (username, amount) => {
        if (!username) return;
        if (!window.savedData) window.savedData = {};
        if (!window.savedData.coins) window.savedData.coins = {};
        window.savedData.coins[username] = Math.max(0, amount); // Never negative
    };

    window.updateCoinDisplay = () => {
        const display = getEl('coinBalanceDisplay');
        const container = getEl('coinDisplayContainer');

        if (container) {
            // Hide for admins OR if viewing someone else's album
            const isVisitor = window.viewingAlbumUser && window.viewingAlbumUser !== currentUser;

            if (window.isAdminCheck() || isVisitor) {
                container.style.display = 'none';
            } else {
                container.style.display = ''; // Restore default (CSS handles it)
            }
        }

        if (display) {
            display.innerText = `${window.getUserCoins(currentUser)} SC`;
        }
    };

    window.adminAddCoins = async (username, amount) => {
        const current = window.getUserCoins(username);
        window.setUserCoins(username, current + amount);
        await saveData();
        window.renderUsersAdmin();
        alert(`Se han añadido ${amount} Sport Coins a ${username}. Total: ${current + amount} SC`);
    };


    window.saveUserChanges = async () => {
        const newName = getEl('editUsername').value.trim();
        const newPass = getEl('editPassword').value.trim();
        const originalName = getEl('editOriginalUsername').value;

        if (!newName) return alert("El nombre es obligatorio");

        // Use the closure variable to ensure consistency
        const idx = registeredUsers.findIndex(u => (u.user || u.username) === originalName);
        if (idx === -1) return;

        // Check duplication if name changed
        if (newName !== originalName && registeredUsers.find(u => (u.user || u.username) === newName)) {
            return alert("Este nombre de usuario ya existe.");
        }

        // Update User Object - Standardizing on .user
        registeredUsers[idx].user = newName;
        if (registeredUsers[idx].username) delete registeredUsers[idx].username;
        if (newPass) registeredUsers[idx].pass = newPass;

        // Sync globals
        window.registeredUsers = registeredUsers;

        // MIGRATE DATA IF NAME CHANGED
        if (newName !== originalName) {
            if (window.savedData && window.savedData.collections && window.savedData.collections[originalName]) {
                window.savedData.collections[newName] = window.savedData.collections[originalName];
                delete window.savedData.collections[originalName];
            }
            if (userProfiles[originalName]) {
                userProfiles[newName] = userProfiles[originalName];
                delete userProfiles[originalName];
            }
        }

        await saveData();
        getEl('userEditModal').classList.add('hidden');
        window.renderUsersAdmin();
        alert("Usuario actualizado correctamente.");
    };



    if (getEl('stickerForm')) {
        getEl('stickerForm').onsubmit = async (e) => {
            e.preventDefault();
            const id = getEl('stkId').value;
            const stickerData = {
                id: id || 's_' + Date.now(),
                name: getEl('stkName').value,
                number: parseInt(getEl('stkNumber').value),
                type: getEl('stkType').value,
                rarity: getEl('stkRarity').value,
                section: getEl('stkSection').value,
                image: getEl('stkImage').value || 'https://via.placeholder.com/150?text=NO+IMG'
            };

            if (id) {
                // Edit
                const idx = window.stickersDB.findIndex(s => s.id === id);
                if (idx !== -1) window.stickersDB[idx] = stickerData;
            } else {
                // New
                window.stickersDB.push(stickerData);
            }

            window.stickersDB.sort((a, b) => a.number - b.number);
            await saveData();
            window.closeStickerEditor(); // Closes modal and restores album
        };
    }

    if (getEl('deleteStickerBtn')) {
        getEl('deleteStickerBtn').onclick = async () => {
            if (confirm('¿Eliminar este cromo permanentemente?')) {
                const id = getEl('stkId').value;
                window.stickersDB = window.stickersDB.filter(s => s.id !== id);
                await saveData();
                window.closeStickerEditor(); // Closes modal and restores album
            }
        };
    }

    window.checkDailyPack = () => {
        // Needs Attendance Check logic (mocked for now as 'Presente')
        // In real impl, check if user is in 'attendanceList' today with status 'P'
        const today = new Date().toLocaleDateString();
        const packBadge = getEl('packBadge');
        if (!packBadge) return; // Defensive

        // Multi-tenant safe check
        const userLastPack = (window.savedData && window.savedData.lastDailyPack && window.savedData.lastDailyPack[currentUser])
            ? window.savedData.lastDailyPack[currentUser]
            : '';

        const hasClaimed = userLastPack === today;

        // Mock Attendance Check (assume true for admin/demo)
        const isPresent = true;

        if (isPresent && !hasClaimed) {
            // Don't show badge - user can still open packs for coins
            // packBadge.classList.remove('hidden');
            // packBadge.innerText = "1";
            getEl('openPackBtn').disabled = false;
        } else {
            packBadge.classList.add('hidden');
            // optional: disable button or show 0
        }
    };

    window.openPack = () => {
        const PACK_COST = 500; // Sport Coins
        const isAdmin = window.isAdminCheck();

        // Admins have INFINITE coins - skip check
        if (!isAdmin) {
            const userCoins = window.getUserCoins(currentUser);
            if (userCoins < PACK_COST) {
                return alert(`No tienes suficientes Sport Coins. Necesitas ${PACK_COST} SC (tienes ${userCoins} SC).`);
            }
            // Deduct coins (only for non-admins)
            window.setUserCoins(currentUser, userCoins - PACK_COST);
            window.updateCoinDisplay();
        }

        const modal = getEl('packOpeningModal');
        const envelope = getEl('packEnvelope');
        const packBg = envelope.querySelector('.pack-envelope');
        const openBtn = getEl('openPackBtn');
        const openedContainer = getEl('openedStickers');
        const closeBtn = getEl('closePackBtn');

        modal.classList.remove('hidden');
        openedContainer.innerHTML = '';
        openedContainer.classList.remove('visible');
        closeBtn.classList.add('hidden');
        envelope.classList.remove('hidden');
        packBg.classList.remove('opening'); // Reset anim

        // Trigger Animation
        setTimeout(() => {
            packBg.classList.add('opening');

            // Generate Drops
            const drops = [];
            for (let i = 0; i < 3; i++) {
                drops.push(pickRandomSticker());
            }

            // Save Drops
            drops.forEach(s => {
                // Ensure collection exists
                if (!window.savedData.collections[currentUser]) window.savedData.collections[currentUser] = {};
                const userCol = window.savedData.collections[currentUser];
                userCol[s.id] = (userCol[s.id] || 0) + 1;
            });

            // Persist (User Specific)
            const today = new Date().toLocaleDateString();

            if (!window.savedData.lastDailyPack) window.savedData.lastDailyPack = {};
            window.savedData.lastDailyPack[currentUser] = today;

            // localStorage backup (optional)
            localStorage.setItem(`lastDailyPack_${currentUser}`, today);
            saveData().then(() => window.initAlbum()); // Save to DB and refresh UI

            // Audio Effect (Optional)
            // const audio = new Audio('open_pack.mp3'); audio.play();

            // Reveal Stickers after burst
            setTimeout(() => {
                envelope.classList.add('hidden'); // Hide envelope
                renderDrops(drops);
            }, 1000);

        }, 500);
    };

    function pickRandomSticker() {
        const rand = Math.random() * 100;
        let rarity = 'bronze';
        // LOWERED PROBABILITIES
        if (rand > 99.5) rarity = 'holographic'; // 0.5%
        else if (rand > 97) rarity = 'gold'; // 2.5%
        else if (rand > 85) rarity = 'silver'; // 12%
        // else bronze 85%

        // Filter DB by rarity
        const allStickers = getStickersDB();
        const pool = allStickers.filter(s => s.rarity === rarity);
        // Fallback if no pool
        const finalPool = pool.length > 0 ? pool : allStickers;
        return finalPool[Math.floor(Math.random() * finalPool.length)];
    }
    function renderDrops(drops) {
        const container = getEl('openedStickers');
        container.innerHTML = '';

        drops.forEach((sticker, index) => {
            const card = document.createElement('div');
            card.className = `sticker-slot ${sticker.rarity} new-sticker-anim`;
            card.style.animationDelay = `${index * 0.2}s`;
            card.innerHTML = `
                <img src="${sticker.image}" class="sticker-img">
                <div class="sticker-info"><span class="sticker-name">${sticker.name}</span></div>
                <div style="position:absolute; top:-10px; left:50%; transform:translateX(-50%); background:#0f0; color:#000; font-size:10px; padding:2px 5px; border-radius:4px;">¡NUEVO!</div>
           `;
            container.appendChild(card);
        });

        container.classList.add('visible');
        getEl('closePackBtn').classList.remove('hidden');
        initAlbum(); // Refresh background stats
    }

    // Listeners
    if (getEl('openPackBtn')) {
        getEl('openPackBtn').onclick = window.openPack;
    }
    if (getEl('closePackBtn')) {
        getEl('closePackBtn').onclick = () => {
            getEl('packOpeningModal').classList.add('hidden');
        };
    }
    if (getEl('swapDuplicatesBtn')) {
        getEl('swapDuplicatesBtn').onclick = () => {
            alert("Funcionalidad de mercado en desarrollo by Viken.");
        };
    }

    // Auto-init if viewing album
    // Hook into switchView or just run initAlbum check periodically?
    // Better: Add to click listener for navigation


    // --- NAVIGATION HOOK ---
    document.body.addEventListener('click', (e) => {
        const btn = e.target.closest('.sub-nav-btn');
        if (btn && btn.dataset.view === 'album') {
            window.initAlbum();
        }
    });

    // Auto-load if refresh on album
    const currentUrlParams = new URLSearchParams(window.location.search);
    // OR just check hidden state potentially if reload keeps state
    // For now simple check:
    setTimeout(() => {
        if (!getEl('albumView').classList.contains('hidden')) {
            window.initAlbum();
        }
    }, 500);

    // Init Logic
    console.log("Attaching listeners...");
    // await syncData(); REPLACE WITH SaaS Init
    if (typeof window.initSaaS === 'function') {
        await window.initSaaS();
    } else {
        console.error("Critical: initSaaS not defined");
    }
    updateTeamBranding(); // Initialize header branding

    // Sync Tabs with URL/currentTeam
    document.querySelectorAll('.tab-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.team === currentTeam);
    });
    const last = localStorage.getItem('lastView');
    if (last && getEl(last + 'View')) switchView(last);
    else renderApp();
});

// --- Super Admin Logic (SaaS) ---
document.addEventListener('DOMContentLoaded', () => {
    const saForm = document.getElementById('createTeamForm');

    // Slug preview updater
    const slugInput = document.getElementById('sa_teamSlug');
    const slugPreview = document.getElementById('slugPreview');
    if (slugInput && slugPreview) {
        slugInput.oninput = () => {
            slugPreview.textContent = slugInput.value.toLowerCase() || 'tu-slug';
        };
    }

    if (saForm) {
        saForm.onsubmit = async (e) => {
            e.preventDefault();
            const name = document.getElementById('sa_teamName').value;
            const slug = document.getElementById('sa_teamSlug').value.toLowerCase();
            const password = document.getElementById('sa_adminPass').value;
            const superSecret = document.getElementById('sa_superSecret').value;
            const msg = document.getElementById('sa_message');

            try {
                const res = await fetch('/api/admin/create-team', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, slug, password, superSecret })
                });
                const data = await res.json();

                if (data.success) {
                    msg.innerHTML = `<span style="color:#2ecc71">✅ Equipo creado! Url: <a href="/?equipo=${slug}" style="color:white; text-decoration:underline;">/?equipo=${slug}</a></span>`;
                    msg.classList.remove('hidden');
                    saForm.reset();
                    window.renderSATeamList(); // Refresh team list
                } else {
                    msg.textContent = `❌ Error: ${data.error}`;
                    msg.style.color = '#ff4757';
                    msg.classList.remove('hidden');
                }
            } catch (err) {
                msg.textContent = `❌ Error de conexión`;
                msg.style.color = '#ff4757';
                msg.classList.remove('hidden');
            }
        };
    }

    // Shortcut: Ctrl + Alt + S opens Super Admin
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 's') {
            window.openSuperAdmin();
        }
    });

    // Ensure Profile Button resets view to self (Fix for "My Profile" not showing self after viewing others)
    const myProfileBtns = document.querySelectorAll('button[data-view="perfil"]');
    myProfileBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            currentProfileUser = null; // Reset to self
        });
    });

});

// Tab switching for Super Admin
window.switchSATab = function (tab) {
    const teamsTab = document.getElementById('saTeamsTab');
    const createTab = document.getElementById('saCreateTab');
    const usersTab = document.getElementById('saUsersTab');
    const tabs = document.querySelectorAll('.sa-tab');

    tabs.forEach(t => {
        t.style.color = 'rgba(255,255,255,0.5)';
        t.style.borderBottomColor = 'transparent';
    });

    const activeTab = document.querySelector(`.sa-tab[data-tab="${tab}"]`);
    if (activeTab) {
        activeTab.style.color = 'white';
        activeTab.style.borderBottomColor = 'var(--primary-accent)';
    }

    if (tab === 'teams') {
        teamsTab.classList.remove('hidden');
        createTab.classList.add('hidden');
        if (usersTab) usersTab.classList.add('hidden');
        window.renderSATeamList();
    } else if (tab === 'users') {
        teamsTab.classList.add('hidden');
        createTab.classList.add('hidden');
        if (usersTab) usersTab.classList.remove('hidden');
        window.renderSAUsersList();
    } else {
        teamsTab.classList.add('hidden');
        createTab.classList.remove('hidden');
        if (usersTab) usersTab.classList.add('hidden');
    }
};

// Render Users List (Super Admin - Neon DB Version)
window.renderSAUsersList = async function () {
    const list = document.getElementById('saUsersList');
    const searchInput = document.getElementById('saUserSearch');
    const search = searchInput ? searchInput.value.toLowerCase() : '';
    if (!list) return;

    list.innerHTML = '<div style="text-align:center; padding:20px; color:#aaa;"><i class="ph-bold ph-spinner" style="animation: spin 1s linear infinite;"></i> Cargando usuarios...</div>';

    try {
        const response = await fetch('/api/admin/users');
        const users = await response.json();

        const filtered = users.filter(u =>
            (u.username || '').toLowerCase().includes(search) ||
            (u.club_name || '').toLowerCase().includes(search)
        );

        if (filtered.length === 0) {
            list.innerHTML = '<div style="text-align:center; color:#ccc; padding:20px;">No hay usuarios registrados</div>';
            return;
        }

        list.innerHTML = '';
        filtered.forEach(u => {
            const card = document.createElement('div');
            card.className = 'sa-user-card glass-panel';
            card.style.display = 'flex';
            card.style.flexDirection = 'column';
            card.style.padding = '12px';
            card.style.gap = '10px';
            card.style.border = '1px solid rgba(255,255,255,0.05)';

            card.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <div class="user-avatar-sm" style="width:35px; height:35px; background:var(--primary-accent); border-radius:50%; display:flex; align-items:center; justify-content:center;">
                            <i class="ph-bold ph-user" style="color:white;"></i>
                        </div>
                        <div>
                            <div style="font-weight:bold; color:white; font-size:14px;">${u.username}</div>
                            <div style="font-size:11px; color:#aaa;">Equipo: <span style="color:var(--primary-accent)">${u.club_name}</span></div>
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <div style="font-size:14px; color:#f1c40f; font-weight:bold; display:flex; align-items:center; gap:4px; justify-content:flex-end;">
                            <i class="ph-fill ph-coins"></i> ${u.sport_coins || 0}
                        </div>
                        <div style="font-size:10px; color:#666;">Sport Coins</div>
                    </div>
                </div>
                
                <div style="display:flex; align-items:center; gap:8px; background:rgba(255,255,255,0.03); padding:8px; border-radius:8px;">
                    <span style="font-size:11px; color:#aaa; flex-shrink:0;">Dar Monedas:</span>
                    <input type="number" id="coinsInput_${u.id}" value="100" class="glass-input" style="width:70px; padding:4px 8px; font-size:12px; height:28px;">
                    <button onclick="window.giveSportCoins('${u.id}')" class="action-btn success small" style="height:28px; padding:0 10px; font-size:11px;">
                        <i class="ph-bold ph-plus"></i> Dar
                    </button>
                    <div style="margin-left:auto; display:flex; gap:5px;">
                        <button onclick="window.editUserPassword('${u.id}', '${u.username}')" class="action-btn secondary small circle" style="color:#00d2ff; border-color:rgba(0,210,255,0.3);"><i class="ph-bold ph-pencil"></i></button>
                        ${!u.is_admin ? `<button onclick="window.deleteUserById('${u.id}', '${u.username}')" class="action-btn secondary small circle" style="color:#ff4757; border-color:rgba(255,71,87,0.3);"><i class="ph-bold ph-trash"></i></button>` : ''}
                    </div>
                </div>
            `;
            list.appendChild(card);
        });
    } catch (err) {
        console.error('Error loading users:', err);
        list.innerHTML = '<div style="text-align:center; color:#ff4757; padding:20px;">Error al conectar con la DB</div>';
    }
};

window.giveSportCoins = async function (userId) {
    const input = document.getElementById(`coinsInput_${userId}`);
    const amount = parseInt(input.value);
    if (isNaN(amount) || amount === 0) return;

    try {
        const res = await fetch(`/api/admin/users/${userId}/coins`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount })
        });
        if (res.ok) {
            window.renderSAUsersList();
        } else {
            alert('Error al actualizar monedas');
        }
    } catch (err) {
        console.error(err);
        alert('Error de conexión');
    }
};

window.editUserPassword = async function (userId, username) {
    const newPass = prompt(`Nueva contraseña para ${username}:`);
    if (!newPass) return;

    try {
        const res = await fetch(`/api/auth/reset-password`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId, // We can add userId support to this endpoint or use username + club context
                username,
                newPassword: newPass,
                // We'll update the endpoint to use ID if provided
                useId: true
            })
        });
        if (res.ok) alert('Contraseña actualizada');
        else alert('Error al actualizar');
    } catch (err) {
        console.error(err);
        alert('Error de conexión');
    }
};

window.deleteUserById = async function (userId, username) {
    if (!confirm(`¿Eliminar permanentemente a ${username}?`)) return;

    try {
        const saToken = sessionStorage.getItem('saToken');
        const res = await fetch(`/api/admin/users/${userId}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'x-sa-token': saToken || ''
            }
        });
        if (res.ok) {
            window.showToast('Usuario eliminado correctamente', 'success');
            window.renderSAUsersList();
        } else {
            const data = await res.json();
            window.showToast('Error al eliminar: ' + (data.error || 'Error desconocido'), 'error');
        }
    } catch (err) {
        console.error('User delete error:', err.message);
        window.showToast('Error de conexión', 'error');
    }
};

// --- DATA RESCUE TOOL ---
window.rescueLegacyData = function () {
    if (!confirm("¿Intentar recuperar datos antiguos de 'Real Sport Academy'? Esto podría sobrescribir los datos actuales si están vacíos.")) return;

    const legacy = localStorage.getItem('fifaAppData_academy');
    if (legacy) {
        localStorage.setItem('fifaAppData_main', legacy);
        // Also fix registered users if missing
        const legacyUsers = localStorage.getItem('registeredUsers'); // Assume legacy users were global? No, appData contained them usually or separate key.
        // Actually registeredUsers was separate.

        loadState(JSON.parse(legacy));
        alert("✅ Datos recuperados. Recargando...");
        window.location.reload();
    } else {
        alert("❌ No hay datos antiguos guardados en este navegador.");
    }
};


// Search Listener
if (document.getElementById('saUserSearch')) {
    document.getElementById('saUserSearch').oninput = window.renderSAUsersList;
}

window.editUser = async function (username) {
    const user = registeredUsers.find(u => (u.user || u.username) === username);
    if (!user) return;

    const newPass = prompt(`Editar contraseña para ${username}: `, user.pass);
    if (newPass !== null && newPass.trim() !== '') {
        user.pass = newPass;
        await saveData();
        window.renderSAUsersList();
        alert('Contraseña actualizada');
    }
};

window.deleteUser = async function (username) {
    if (confirm(`¿Seguro que quieres eliminar a ${username}?`)) {
        const idx = registeredUsers.findIndex(u => (u.user || u.username) === username);
        if (idx !== -1) {
            registeredUsers.splice(idx, 1);
            await saveData();
            window.renderSAUsersList();
        }
    }
};

// Render team list for Super Admin (fetches from server)
window.renderSATeamList = async function () {
    const list = document.getElementById('saTeamsList');
    const noTeams = document.getElementById('saNoTeams');
    if (!list) return;

    // Show loading
    list.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--text-muted);"><i class="ph-bold ph-spinner" style="animation: spin 1s linear infinite;"></i> Cargando equipos...</div>';

    try {
        const saToken = sessionStorage.getItem('saToken') || localStorage.getItem('saToken');
        const response = await fetch('/api/admin/teams', {
            headers: {
                'x-sa-token': saToken || ''
            }
        });
        const data = await response.json();

        // Server returns array directly
        const teams = Array.isArray(data) ? data : (data.teams || []);

        if (teams.length === 0) {
            list.innerHTML = '';
            noTeams?.classList.remove('hidden');
            return;
        }

        noTeams?.classList.add('hidden');
        list.innerHTML = '';

        teams.forEach(team => {
            const card = document.createElement('div');
            card.style.cssText = 'display: flex; align-items: center; gap: 15px; padding: 15px; background: rgba(0,0,0,0.2); border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); margin-bottom: 10px;';

            const isBuiltIn = team.slug === 'main' || team.slug === 'CDSports';

            card.innerHTML = `
                <div style="width: 45px; height: 45px; border-radius: 10px; background: linear-gradient(135deg, ${isBuiltIn ? 'var(--primary-accent)' : '#7c3aed'}, #0066ff); display: flex; align-items: center; justify-content: center;">
                    <i class="ph-bold ph-${isBuiltIn ? 'shield' : 'users'}" style="font-size: 20px; color: white;"></i>
                </div>
                <div style="flex: 1; min-width: 0;">
                    <div style="font-weight: 600; color: white; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${team.name || team.slug}</div>
                    <div style="font-size: 11px; color: var(--text-muted);">/?equipo=${team.slug}</div>
                </div>
                <div style="display: flex; gap: 6px; flex-shrink: 0;">
                    <button onclick="window.editTeam('${team.slug}', '${team.name || team.slug}')" class="icon-btn" title="Editar" style="width: 32px; height: 32px; background: rgba(255,255,255,0.1); border: none; border-radius: 8px; color: white; cursor: pointer;">
                        <i class="ph-bold ph-pencil"></i>
                    </button>
                    ${!isBuiltIn ? `
                    <button onclick="window.deleteTeam('${team.slug}')" class="icon-btn" title="Eliminar" style="width: 32px; height: 32px; background: rgba(255,71,87,0.2); border: none; border-radius: 8px; color: #ff4757; cursor: pointer;">
                        <i class="ph-bold ph-trash"></i>
                    </button>` : ''}
                    <a href="/?equipo=${team.slug}" class="action-btn secondary small" style="padding: 6px 12px; text-decoration: none;">
                        <i class="ph-bold ph-arrow-right"></i>
                    </a>
                </div>
`;
            list.appendChild(card);
        });
    } catch (err) {
        console.error('Error loading teams:', err);
        list.innerHTML = '<div style="text-align: center; padding: 20px; color: #ff4757;"><i class="ph-bold ph-warning"></i> Error al cargar equipos</div>';
    }
};

// Edit team
window.editTeam = function (slug, currentName) {
    const newName = prompt('Nuevo nombre del equipo:', currentName);
    if (!newName || newName === currentName) return;

    const newPassword = prompt('Nueva contraseña (dejar vacío para mantener actual):');

    const token = sessionStorage.getItem('saToken');

    fetch(`/api/admin/teams/${slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, password: newPassword || undefined, token })
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                alert('✅ Equipo actualizado');
                window.renderSATeamList();
            } else {
                alert('❌ Error: ' + (data.error || 'No se pudo actualizar'));
            }
        })
        .catch(err => alert('❌ Error de conexión'));
};

// DIRECT PASSWORD CHANGE - doesn't depend on team list loading
window.changeMainAdminPassword = async function () {
    const newPass = document.getElementById('saNewAdminPass')?.value;
    if (!newPass || newPass.trim() === '') {
        alert('❌ Por favor, introduce una nueva contraseña');
        return;
    }

    const token = sessionStorage.getItem('saToken');
    if (!token) {
        alert('❌ No estás autenticado en Super Admin');
        return;
    }

    try {
        const res = await fetch('/api/admin/teams/main', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: newPass, token })
        });

        const data = await res.json();
        if (data.success) {
            alert('✅ Contraseña del admin principal actualizada a: ' + newPass);
            document.getElementById('saNewAdminPass').value = '';
        } else {
            alert('❌ Error: ' + (data.error || 'No se pudo actualizar'));
        }
    } catch (err) {
        console.error('Password change error:', err);
        alert('❌ Error de conexión al servidor');
    }
};

// Delete team
window.deleteTeam = function (slug) {
    if (!confirm(`¿Estás seguro de eliminar el equipo "${slug}" ? Esta acción no se puede deshacer.`)) return;

    const token = sessionStorage.getItem('saToken');

    fetch(`/api/admin/teams/${slug}`, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json',
            'x-sa-token': token
        }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                alert('✅ Equipo eliminado');
                window.renderSATeamList();
            } else {
                alert('❌ Error: ' + (data.error || 'No se pudo eliminar'));
            }
        })
        .catch(err => alert('❌ Error de conexión'));
};

// Render users list for Super Admin (fetches from server)
window.renderSAUsersList = async function () {
    const list = document.getElementById('saUsersList');
    if (!list) return;

    // Show loading
    list.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--text-muted);"><i class="ph-bold ph-spinner" style="animation: spin 1s linear infinite;"></i> Cargando usuarios...</div>';

    try {
        const saToken = localStorage.getItem('saToken') || sessionStorage.getItem('saToken');
        const response = await fetch('/api/admin/users', {
            headers: {
                'x-sa-token': saToken || ''
            }
        });
        const data = await response.json();

        // Server returns array directly
        const users = Array.isArray(data) ? data : (data.users || []);

        if (users.length === 0) {
            list.innerHTML = '<div style="text-align: center; padding: 30px; color: var(--text-muted);"><i class="ph-duotone ph-user-list" style="font-size: 2rem; opacity: 0.3; display: block; margin-bottom: 10px;"></i>No hay usuarios registrados</div>';
            return;
        }

        list.innerHTML = '';

        users.forEach(user => {
            const card = document.createElement('div');
            card.style.cssText = 'display: flex; align-items: center; gap: 12px; padding: 12px; background: rgba(0,0,0,0.2); border-radius: 10px; border: 1px solid rgba(255,255,255,0.08);';

            card.innerHTML = `
                <div style="width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, var(--primary-accent), #0066ff); display: flex; align-items: center; justify-content: center;">
                    <i class="ph-bold ph-user" style="font-size: 16px; color: white;"></i>
                </div>
                <div style="flex: 1; min-width: 0;">
                    <div style="font-weight: 600; color: white; font-size: 14px;">${user.username}</div>
                    <div style="font-size: 11px; color: var(--text-muted);">${user.club_name || user.slug || 'Sin club'}</div>
                </div>
                <button onclick="window.editUser('${user.username}')" class="icon-btn" title="Editar" style="width: 28px; height: 28px; background: rgba(255,255,255,0.1); border: none; border-radius: 6px; color: #fff; cursor: pointer;">
                    <i class="ph-bold ph-pencil" style="font-size: 12px;"></i>
                </button>
                <button onclick="window.deleteUser('${user.username}')" class="icon-btn" title="Eliminar" style="width: 28px; height: 28px; background: rgba(255,71,87,0.2); border: none; border-radius: 6px; color: #ff4757; cursor: pointer;">
                    <i class="ph-bold ph-trash" style="font-size: 12px;"></i>
                </button>
            `;
            list.appendChild(card);
        });
    } catch (err) {
        console.error('Error loading users:', err);
        list.innerHTML = '<div style="text-align: center; padding: 20px; color: #ff4757;"><i class="ph-bold ph-warning"></i> Error al conectar con la DB</div>';
    }
};

// Enhanced open Super Admin
window.openSuperAdmin = function () {
    const panel = document.getElementById('superAdminPanel');
    if (panel) {
        panel.classList.remove('hidden');
        // Reset to login screen (security)
        document.getElementById('saLoginScreen')?.classList.remove('hidden');
        document.getElementById('saMainContent')?.classList.add('hidden');
        document.getElementById('saPasswordInput').value = '';
        document.getElementById('saLoginError')?.classList.add('hidden');
    }
};

// Close Super Admin and reset state
window.closeSuperAdmin = function () {
    const panel = document.getElementById('superAdminPanel');
    if (panel) {
        panel.classList.add('hidden');
        // Reset state for security
        document.getElementById('saLoginScreen')?.classList.remove('hidden');
        document.getElementById('saMainContent')?.classList.add('hidden');
        document.getElementById('saPasswordInput').value = '';
    }
};

// Switch Super Admin tabs
window.switchSATab = function (tabName) {
    // Hide all tabs
    document.getElementById('saTeamsTab')?.classList.add('hidden');
    document.getElementById('saUsersTab')?.classList.add('hidden');
    document.getElementById('saCreateTab')?.classList.add('hidden');

    // Reset tab button styles
    document.querySelectorAll('.sa-tab').forEach(btn => {
        btn.style.color = 'rgba(255,255,255,0.5)';
        btn.style.borderBottom = '2px solid transparent';
    });

    // Show selected tab and update button style
    const activeBtn = document.querySelector(`.sa-tab[data-tab="${tabName}"]`);
    if (activeBtn) {
        activeBtn.style.color = '#fff';
        activeBtn.style.borderBottom = '2px solid var(--primary-accent)';
    }

    if (tabName === 'teams') {
        document.getElementById('saTeamsTab')?.classList.remove('hidden');
        window.renderSATeamList();
    } else if (tabName === 'users') {
        document.getElementById('saUsersTab')?.classList.remove('hidden');
        window.renderSAUsersList();
    } else if (tabName === 'create') {
        document.getElementById('saCreateTab')?.classList.remove('hidden');
    }
};

// Verify Super Admin Password (Server-Side)
window.verifySuperAdminPass = async function (e) {
    e.preventDefault();
    const inputPass = document.getElementById('saPasswordInput').value;
    const errorDiv = document.getElementById('saLoginError');
    const submitBtn = document.querySelector('#saLoginForm button[type="submit"]');

    // Show loading state
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="ph-bold ph-spinner"></i> Verificando...';
    }

    try {
        const response = await fetch('/api/auth/super-admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: inputPass })
        });

        const data = await response.json();

        if (data.success) {
            // Authentication successful
            document.getElementById('saLoginScreen')?.classList.add('hidden');
            document.getElementById('saMainContent')?.classList.remove('hidden');
            window.switchSATab('teams');
            errorDiv?.classList.add('hidden');
            // Store token for session (optional for future API calls)
            sessionStorage.setItem('saToken', data.token);
        } else {
            // Wrong password
            errorDiv?.classList.remove('hidden');
            document.getElementById('saPasswordInput').value = '';
            document.getElementById('saPasswordInput').focus();
        }
    } catch (err) {
        console.error('Super Admin auth error:', err);
        errorDiv.innerHTML = '<i class="ph-bold ph-warning"></i> Error de conexión';
        errorDiv?.classList.remove('hidden');
    } finally {
        // Reset button
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="ph-bold ph-sign-in"></i> Acceder';
        }
    }
    return false;
};
// --- ADMIN LOGIC PATCH (Ensuring Availability) ---
window.isAdminCheck = function () {
    const user = JSON.parse(localStorage.getItem(`proClubsUser_${TEAM_SLUG}`));
    const pass = localStorage.getItem(`adminPass_${TEAM_SLUG}`);
    const sa = localStorage.getItem('saToken');
    return user === 'admin' && (pass || sa);
};

window.checkAdminVisibility = function () {
    const isAdmin = window.isAdminCheck();
    // Toggle Admin-Only Elements
    document.querySelectorAll('.admin-only').forEach(el => {
        if (isAdmin) el.classList.remove('hidden');
        else el.classList.add('hidden');
    });

    // Toggle Auth-Only Elements (if needed)
    document.querySelectorAll('.auth-only').forEach(el => {
        const isLogged = window.currentUser || JSON.parse(localStorage.getItem(`proClubsUser_${TEAM_SLUG}`));
        if (isLogged) el.classList.remove('hidden');
        else el.classList.add('hidden');
    });
};

// Ensure Super Admin Shortcut is Active
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        console.log("Super Admin Shortcut Triggered");
        if (typeof window.openSuperAdmin === 'function') {
            window.openSuperAdmin();
        } else {
            console.error("openSuperAdmin function missing");
            // Fallback
            const panel = document.getElementById('superAdminPanel');
            if (panel) panel.classList.remove('hidden');
        }
    }
});

// Run visibility check on load/update
window.checkAdminVisibility();

// --- SUPER ADMIN PANEL FUNCTIONS ---
window.openSuperAdmin = function () {
    const panel = document.getElementById('superAdminPanel');
    if (panel) {
        panel.classList.remove('hidden');
        // Reset to login screen
        document.getElementById('saLoginScreen')?.classList.remove('hidden');
        document.getElementById('saMainContent')?.classList.add('hidden');
        document.getElementById('saPasswordInput').value = '';
        document.getElementById('saLoginError')?.classList.add('hidden');
    }
};

window.closeSuperAdmin = function () {
    const panel = document.getElementById('superAdminPanel');
    if (panel) panel.classList.add('hidden');
};

window.switchSATab = function (tab) {
    // Update tabs visual
    document.querySelectorAll('.sa-tab').forEach(t => {
        t.style.color = 'rgba(255,255,255,0.5)';
        t.style.borderBottom = '2px solid transparent';
    });
    const activeTab = document.querySelector(`.sa-tab[data-tab="${tab}"]`);
    if (activeTab) {
        activeTab.style.color = 'white';
        activeTab.style.borderBottom = '2px solid var(--primary-accent)';
    }

    // Hide all tabs content
    document.getElementById('saTeamsTab')?.classList.add('hidden');
    document.getElementById('saUsersTab')?.classList.add('hidden');
    document.getElementById('saCreateTab')?.classList.add('hidden');

    // Show selected
    const tabEl = document.getElementById(`sa${tab.charAt(0).toUpperCase() + tab.slice(1)}Tab`);
    if (tabEl) tabEl.classList.remove('hidden');

    // Load data based on tab
    if (tab === 'teams') {
        window.loadSATeams();
    } else if (tab === 'users') {
        window.loadSAUsers();
    }
};

window.loadSATeams = async function () {
    const container = document.getElementById('saTeamsList');
    const noTeams = document.getElementById('saNoTeams');
    if (!container) return;

    container.innerHTML = '<div style="text-align:center; padding:20px; color:#888;"><i class="ph-bold ph-spinner" style="animation: spin 1s linear infinite;"></i> Cargando equipos...</div>';

    try {
        const token = sessionStorage.getItem('saToken');
        const res = await fetch('/api/admin/teams', {
            headers: { 'X-SA-Token': token }
        });

        if (!res.ok) throw new Error('Error loading teams');

        const teams = await res.json();

        if (teams.length === 0) {
            container.innerHTML = '';
            noTeams?.classList.remove('hidden');
            return;
        }

        noTeams?.classList.add('hidden');
        const defaultLogo = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        container.innerHTML = teams.map(team => `
            <div class="sa-team-card" style="background: rgba(255,255,255,0.05); padding: 15px; border-radius: 12px; display: flex; align-items: center; gap: 15px; border: 1px solid rgba(255,255,255,0.1);">
                <div style="width: 50px; height: 50px; border-radius: 10px; background: ${team.logo_url ? 'url(' + team.logo_url + ') center/cover' : '#333'}; display:flex; align-items:center; justify-content:center;">
                    ${!team.logo_url ? '<i class="ph-bold ph-shield" style="color:#666;"></i>' : ''}
                </div>
                <div style="flex: 1;">
                    <div style="font-weight: 600; color: #fff;">${team.name}</div>
                    <div style="font-size: 12px; color: #888;">/?equipo=${team.slug}</div>
                </div>
                <button onclick="window.location.href='/?equipo=${team.slug}'" class="action-btn secondary small" title="Ir al equipo">
                    <i class="ph-bold ph-arrow-right"></i>
                </button>
            </div>
        `).join('');
    } catch (e) {
        console.error('Load teams error:', e);
        container.innerHTML = '<div style="text-align:center; padding:20px; color:#ff4757;"><i class="ph-bold ph-warning"></i> Error cargando equipos</div>';
    }
};

window.loadSAUsers = async function () {
    const container = document.getElementById('saUsersList');
    if (!container) return;

    container.innerHTML = '<div style="text-align:center; padding:20px; color:#888;"><i class="ph-bold ph-spinner" style="animation: spin 1s linear infinite;"></i> Cargando usuarios...</div>';

    try {
        const token = sessionStorage.getItem('saToken');
        const res = await fetch('/api/admin/users', {
            headers: { 'X-SA-Token': token }
        });

        if (!res.ok) throw new Error('Error loading users');

        const users = await res.json();

        if (users.length === 0) {
            container.innerHTML = '<div style="text-align:center; padding:30px; color:#888;"><i class="ph-duotone ph-users" style="font-size:2rem; opacity:0.3;"></i><p>No hay usuarios registrados</p></div>';
            return;
        }

        container.innerHTML = users.map(user => `
            <div class="sa-user-card" data-username="${user.username}" style="background: rgba(255,255,255,0.05); padding: 15px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1);">
                <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 10px;">
                    <div style="width: 40px; height: 40px; background: linear-gradient(135deg, var(--primary-accent), #00b8ff); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; color: #000;">
                        ${user.username.charAt(0).toUpperCase()}
                    </div>
                    <div style="flex: 1;">
                        <div style="font-weight: 600; color: #fff;">${user.username}</div>
                        <div style="font-size: 11px; color: #888;">${user.club_name || 'Sin club'}</div>
                    </div>
                </div>
                <div style="display: flex; gap: 8px;">
                    <input type="password" id="newPass_${user.username}" placeholder="Nueva contraseña..." 
                           style="flex: 1; padding: 8px 12px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff; font-size: 13px;">
                    <button onclick="window.resetUserPassword('${user.username}', '${user.club_id}')" 
                            class="action-btn primary small" title="Cambiar contraseña">
                        <i class="ph-bold ph-key"></i>
                    </button>
                    <button onclick="window.deleteUser('${user.id}', '${user.username}')" 
                            class="action-btn secondary small" style="border-color: #ff4757; color: #ff4757;" title="Eliminar usuario">
                        <i class="ph-bold ph-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');

        // Setup search filter
        const searchInput = document.getElementById('saUserSearch');
        if (searchInput) {
            searchInput.oninput = () => {
                const query = searchInput.value.toLowerCase();
                document.querySelectorAll('.sa-user-card').forEach(card => {
                    const username = card.dataset.username.toLowerCase();
                    card.style.display = username.includes(query) ? 'block' : 'none';
                });
            };
        }
    } catch (e) {
        console.error('Load users error:', e);
        container.innerHTML = '<div style="text-align:center; padding:20px; color:#ff4757;"><i class="ph-bold ph-warning"></i> Error cargando usuarios</div>';
    }
};

window.resetUserPassword = async function (username, clubId) {
    const passInput = document.getElementById(`newPass_${username}`);
    const newPassword = passInput?.value?.trim();

    if (!newPassword || newPassword.length < 6) {
        window.showToast('La contraseña debe tener al menos 6 caracteres', 'error');
        return;
    }

    try {
        const token = sessionStorage.getItem('saToken');
        const res = await fetch(`/ api / admin / users / ${encodeURIComponent(username)} / reset - password`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-SA-Token': token
            },
            body: JSON.stringify({ newPassword, clubId })
        });

        const data = await res.json();

        if (res.ok && data.success) {
            window.showToast(`Contraseña de ${username} actualizada`, 'success');
            passInput.value = '';
        } else {
            window.showToast(data.error || 'Error al cambiar contraseña', 'error');
        }
    } catch (e) {
        console.error('Reset password error:', e);
        window.showToast('Error de conexión', 'error');
    }
};

window.deleteUser = async function (userId, username) {
    if (!confirm(`¿Eliminar al usuario "${username}" ? Esta acción no se puede deshacer.`)) return;

    try {
        const token = sessionStorage.getItem('saToken');
        const res = await fetch(`/ api / admin / users / ${userId}`, {
            method: 'DELETE',
            headers: { 'X-SA-Token': token }
        });

        if (res.ok) {
            window.showToast(`Usuario ${username} eliminado`, 'success');
            window.loadSAUsers(); // Refresh list
        } else {
            const data = await res.json();
            window.showToast(data.error || 'Error al eliminar usuario', 'error');
        }
    } catch (e) {
        console.error('Delete user error:', e);
        window.showToast('Error de conexión', 'error');
    }
};

window.changeMainAdminPassword = async function () {
    const passInput = document.getElementById('saNewAdminPass');
    const newPassword = passInput?.value?.trim();

    if (!newPassword || newPassword.length < 6) {
        window.showToast('La contraseña debe tener al menos 6 caracteres', 'error');
        return;
    }

    try {
        const token = sessionStorage.getItem('saToken');
        const res = await fetch(`/ api / admin / teams / main`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'X-SA-Token': token
            },
            body: JSON.stringify({ password: newPassword, name: undefined })
        });

        if (res.ok) {
            window.showToast('Contraseña de admin actualizada', 'success');
            passInput.value = '';
        } else {
            window.showToast('Error al cambiar contraseña', 'error');
        }
    } catch (e) {
        console.error('Change admin password error:', e);
        window.showToast('Error de conexión', 'error');
    }
};

// Init Super Admin Panel logic if not already bound
if (!window.superAdminBound) {
    window.superAdminBound = true;

    // Create team form handler
    const saForm = document.getElementById('createTeamForm');
    if (saForm) {
        saForm.onsubmit = async (e) => {
            e.preventDefault();

            const name = document.getElementById('sa_teamName')?.value?.trim();
            const slug = document.getElementById('sa_teamSlug')?.value?.trim();
            const password = document.getElementById('sa_adminPass')?.value;
            const superSecret = document.getElementById('sa_superSecret')?.value;
            const msgEl = document.getElementById('sa_message');

            if (!name || !slug || !password || !superSecret) {
                if (msgEl) {
                    msgEl.innerHTML = '<span style="color:#ff4757;">Completa todos los campos</span>';
                    msgEl.classList.remove('hidden');
                }
                return;
            }

            try {
                const res = await fetch('/api/admin/create-team', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, slug, password, superSecret })
                });

                const data = await res.json();

                if (res.ok && data.success) {
                    if (msgEl) {
                        msgEl.innerHTML = `< span style = "color:#00ff88;" >¡Equipo creado! < a href = "/?equipo=${slug}" style = "color:#00b8ff;" > Ir al equipo</a ></span > `;
                        msgEl.classList.remove('hidden');
                    }
                    saForm.reset();
                } else {
                    if (msgEl) {
                        msgEl.innerHTML = `< span style = "color:#ff4757;" > ${data.error || 'Error creando equipo'}</span > `;
                        msgEl.classList.remove('hidden');
                    }
                }
            } catch (e) {
                console.error('Create team error:', e);
                if (msgEl) {
                    msgEl.innerHTML = '<span style="color:#ff4757;">Error de conexión</span>';
                    msgEl.classList.remove('hidden');
                }
            }
        };
    }

    // Slug preview
    const slugInput = document.getElementById('sa_teamSlug');
    const slugPreview = document.getElementById('slugPreview');
    if (slugInput && slugPreview) {
        slugInput.oninput = () => {
            slugPreview.textContent = slugInput.value || 'tu-slug';
        };
    }
}



// --- APPENDED FIX ---
// --- PERSISTENT HISTORY LOGIC ---

async function loadSavedHistory() {
    const container = document.getElementById('saved-container') || createSavedContainer();

    try {
        const res = await fetch('/api/history');
        const history = await res.json();

        const list = container.querySelector('.saved-list');
        list.innerHTML = '';

        if (history.length === 0) {
            list.innerHTML = '<p style="opacity:0.5; font-size:0.9rem; text-align:center; padding:10px;">No hay partidos guardados.</p>';
            return;
        }

        history.forEach(m => {
            // EA Data Extraction (Same logic)
            const myClubId = "893";
            const clubKeys = Object.keys(m.clubs || {});
            const myClubKey = clubKeys.find(k => k === myClubId) || clubKeys[0];
            const opponentKey = clubKeys.find(k => k !== myClubId) || clubKeys[1];
            const myClubData = m.clubs[myClubKey];
            const opponentData = m.clubs[opponentKey];

            if (!myClubData || !opponentData) return;

            const myScore = parseInt(myClubData.score);
            const opScore = parseInt(opponentData.score);
            const opponentName = opponentData.details?.name || opponentData.name || 'Rival';

            let resultClass = 'draw';
            if (myScore > opScore) resultClass = 'win';
            if (myScore < opScore) resultClass = 'loss';

            const item = document.createElement('div');
            item.className = `match-history-item ${resultClass}`;
            item.style.borderLeft = "4px solid #gold"; // Distinguish saved

            item.innerHTML = `
                <div class="match-info">
                    <div class="opponent-name">${opponentName} <i class="ph-fill ph-star" style="color:gold; font-size:0.8em;" title="Guardado"></i></div>
                    <div class="match-date">${new Date(m.timestamp * 1000).toLocaleDateString()}</div>
                </div>
                 <div class="match-actions" style="margin-right: 15px;">
                    <button onclick="deleteMatch('${m.matchId}')" class="btn-icon" title="Eliminar" style="background: rgba(255,50,50,0.2); border:none; color:#ffaaaa; padding:5px 10px; border-radius:5px; cursor:pointer;">
                        <i class="ph-duotone ph-trash"></i>
                    </button>
                </div>
                <div class="match-score">
                    <span class="score-own">${myScore}</span>
                    <span class="score-divider">-</span>
                    <span class="score-opp">${opScore}</span>
                </div>
            `;
            list.appendChild(item);
        });

    } catch (e) {
        console.error('Error loading history:', e);
    }
}

function createSavedContainer() {
    const parent = document.getElementById('historial-list').parentNode;
    const div = document.createElement('div');
    div.id = 'saved-container';
    div.style.marginTop = '30px';
    div.style.borderTop = '1px solid rgba(255,255,255,0.1)';
    div.style.paddingTop = '20px';

    div.innerHTML = `
        <h4 style="margin-bottom: 15px; color: #bfff00; display:flex; align-items:center; gap:8px;">
            <i class="ph-duotone ph-archive"></i> Historial de Competición (Guardado)
        </h4>
        <div class="saved-list"></div>
    `;

    parent.appendChild(div);
    return div;
}

window.saveMatch = async function (btn, matchJsonStr) {
    // Decode if needed (though passed raw string usually fine, but quote replacement happened)
    // Actually the string passed in HTML attr needs to be parsed
    try {
        // We replaced " with &quot; in HTML, browser decodes it back when passing to function?
        // Let's rely on standard JSON.parse. If 'matchJsonStr' comes from string interrupt, it might be tricky.
        // Better approach: Assign data to element
    } catch (e) { }

    // Cleaner approach: parse the string
    const match = JSON.parse(matchJsonStr); // Logic handled in append

    btn.innerHTML = '<i class="ph-duotone ph-spinner ph-spin"></i>';

    const res = await fetch('/api/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(match)
    });

    if (res.ok) {
        btn.innerHTML = '<i class="ph-fill ph-check"></i>';
        btn.style.color = '#4effbf';
        loadSavedHistory();
    } else {
        alert('Error al guardar');
        btn.innerHTML = '<i class="ph-duotone ph-floppy-disk"></i>';
    }
}

window.deleteMatch = async function (id) {
    if (!confirm('¿Borrar este partido del historial guardado?')) return;

    await fetch('/api/history/' + id, { method: 'DELETE' });
    loadSavedHistory();
}
