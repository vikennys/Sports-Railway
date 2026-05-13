import express from 'express';
import pg from 'pg';
import bcrypt from 'bcrypt';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { body, param, validationResult } from 'express-validator';
import helmet from 'helmet';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// JWT Secret (for Super Admin tokens)
const JWT_SECRET = process.env.JWT_SECRET || process.env.SUPER_ADMIN_PASSWORD || 'dev-secret-change-in-prod';

// In-memory cache for sync timestamps to reduce DB load
const syncCache = new Map();

// CORS Configuration - Allow same-origin and Railway domains
app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (same-origin, mobile apps, curl, etc)
        if (!origin) return callback(null, true);

        // Allow all Railway domains
        if (origin.endsWith('.up.railway.app') || origin.includes('localhost')) {
            return callback(null, true);
        }

        // Check custom allowed origins from env
        const customOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];
        if (customOrigins.includes(origin) || customOrigins.includes('*')) {
            return callback(null, true);
        }

        // Default: allow (since frontend is served from same server)
        return callback(null, true);
    },
    credentials: true
}));

// Rate Limiting for Auth endpoints (prevent brute force)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // 10 attempts per window
    message: { error: 'Demasiados intentos de login. Intenta de nuevo en 15 minutos.' },
    standardHeaders: true,
    legacyHeaders: false
});

// --- PERSISTENCE (JSON DB) ---
const DB_FILE = join(__dirname, 'matches.db.json');

// Helper: Read DB
function readDb() {
    try {
        if (!fs.existsSync(DB_FILE)) return [];
        const data = fs.readFileSync(DB_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (e) {
        console.error('Error reading DB:', e);
        return [];
    }
}

// Helper: Write DB
function writeDb(data) {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (e) {
        console.error('Error writing DB:', e);
        return false;
    }
}

// API: Get Saved History
app.get('/api/history', (req, res) => {
    const history = readDb();
    res.json(history);
});

// API: Save Match
app.post('/api/history', (req, res) => {
    const match = req.body;
    if (!match || !match.matchId) {
        return res.status(400).json({ error: 'Invalid match data' });
    }

    const history = readDb();

    // Deduplicate
    if (history.find(m => m.matchId === match.matchId)) {
        return res.status(409).json({ error: 'Match already saved' });
    }

    history.push(match);
    writeDb(history);
    console.log(`💾 Saved match ${match.matchId} to history`);
    res.json({ success: true, count: history.length });
});

// API: Delete Match
app.delete('/api/history/:id', (req, res) => {
    const { id } = req.params;
    let history = readDb();
    const initialLength = history.length;

    history = history.filter(m => m.matchId !== id);

    if (history.length === initialLength) {
        return res.status(404).json({ error: 'Match not found' });
    }

    writeDb(history);
    console.log(`🗑️ Deleted match ${id}`);
    res.json({ success: true });
});

// Stricter rate limit for password reset
const passwordResetLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // 5 attempts per hour
    message: { error: 'Demasiados intentos. Intenta de nuevo en 1 hora.' }
});

// General API rate limit
const apiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 100, // 100 requests per minute
    message: { error: 'Demasiadas solicitudes. Espera un momento.' }
});

// Middleware
app.set('trust proxy', 1); // Trust first proxy (Railway uses reverse proxy)

// Security Headers (Helmet)
app.use(helmet({
    contentSecurityPolicy: false, // Disable CSP (would break inline scripts)
    crossOriginEmbedderPolicy: false // Allow embedding external content
}));

app.use(express.json({ limit: '50mb' }));
app.use('/api/', apiLimiter); // Apply general limit to all API routes

// Root URL serves main team directly (no redirect needed)
// The frontend script.js defaults TEAM_SLUG to 'main' when no parameter is provided
app.use(express.static(__dirname));

// Verificar DATABASE_URL
const DATABASE_URL = process.env.DATABASE_URL;
console.log('🔍 DATABASE_URL configurada:', DATABASE_URL ? 'SÍ ✅' : 'NO ❌');

if (!DATABASE_URL) {
    console.error('⚠️ ADVERTENCIA: DATABASE_URL no está configurada.');
    console.error('   Ve a Railway → Variables → Añade DATABASE_URL con la URL de tu base de datos PostgreSQL');
}

// Configuración de PostgreSQL
const pool = DATABASE_URL ? new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
}) : null;

// Inicializar tabla Multi-tenant con migración
async function initDB() {
    if (!pool) {
        console.log('⏭️ Base de datos no configurada, usando modo sin persistencia');
        return;
    }
    try {
        // Check if we need to migrate from old schema
        const tableCheck = await pool.query(`
            SELECT column_name FROM information_schema.columns 
            WHERE table_name = 'app_data' AND column_name = 'id'
        `);

        if (tableCheck.rows.length > 0) {
            // Old schema detected - migrate!
            console.log('🔄 Detectado esquema antiguo, migrando...');

            // 1. Get old data
            const oldData = await pool.query('SELECT id, content FROM app_data WHERE id = 1');
            const oldContent = oldData.rows.length > 0 ? oldData.rows[0].content : null;

            // 2. Drop old table
            await pool.query('DROP TABLE app_data');
            console.log('   - Tabla antigua eliminada');

            // 3. Create new table
            await pool.query(`
                CREATE TABLE app_data (
                    team_slug VARCHAR(255) PRIMARY KEY,
                    content JSONB NOT NULL,
                    admin_password TEXT
                )
            `);
            console.log('   - Nueva tabla creada');

            // 4. Insert old data as 'demo' team
            if (oldContent) {
                await pool.query(`
                    INSERT INTO app_data (team_slug, content, admin_password)
                    VALUES ('demo', $1, '1234')
                `, [oldContent]);
                console.log('   - Datos migrados a equipo "demo" con contraseña "1234"');
            }

            console.log('✅ Migración completada!');
        } else {
            // New schema already exists or fresh install
            await pool.query(`
                CREATE TABLE IF NOT EXISTS app_data (
                    team_slug VARCHAR(255) PRIMARY KEY,
                    content JSONB NOT NULL,
                    admin_password TEXT
                )
            `);
            console.log('✅ Tabla app_data verificada (Multi-tenant schema)');
        }

        // --- USERS TABLE ---
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
                username TEXT NOT NULL,
                password TEXT NOT NULL,
                is_admin BOOLEAN DEFAULT false,
                sport_coins INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(club_id, username)
            )
        `);

        // Ensure sport_coins column exists if table was already there
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS sport_coins INTEGER DEFAULT 0`);
        console.log('✅ Tabla users verificada');

        // --- MATCHES TABLE HANDLER ---
        await pool.query(`
            CREATE TABLE IF NOT EXISTS matches (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
                opponent TEXT NOT NULL,
                my_score INTEGER DEFAULT 0,
                opponent_score INTEGER DEFAULT 0,
                date TIMESTAMP,
                status TEXT,
                lineup JSONB,
                stats_log JSONB,
                league TEXT DEFAULT 'VPG',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        // Ensure league column exists (Migration)
        await pool.query(`ALTER TABLE matches ADD COLUMN IF NOT EXISTS league TEXT DEFAULT 'VPG'`);
        console.log('✅ Tabla matches verificada');

    } catch (error) {
        console.error('❌ Error inicializando DB:', error.message);
    }
}

// --- NUEVA API RELACIONAL (SaaS) ---

// Helper: Obtener ID del club por slug
async function getClubId(slug) {
    const res = await pool.query('SELECT id FROM clubs WHERE slug = $1', [slug]);
    return res.rows.length > 0 ? res.rows[0].id : null;
}

// --- VALIDATION HELPER ---
const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    next();
};

// Common validation rules
const authValidation = {
    signup: [
        body('slug').trim().notEmpty().withMessage('Slug requerido').escape(),
        body('user').trim().isLength({ min: 3, max: 30 }).withMessage('Usuario: 3-30 caracteres').escape(),
        body('password').isLength({ min: 6 }).withMessage('Contraseña: mínimo 6 caracteres')
    ],
    login: [
        body('slug').trim().notEmpty().withMessage('Slug requerido').escape(),
        body('password').notEmpty().withMessage('Contraseña requerida')
    ],
    changePassword: [
        body('slug').trim().notEmpty().escape(),
        body('username').trim().notEmpty().escape(),
        body('oldPassword').notEmpty(),
        body('newPassword').isLength({ min: 6 }).withMessage('Nueva contraseña: mínimo 6 caracteres')
    ]
};

// --- AUTH (SaaS) ---
app.post('/api/auth/signup', authLimiter, authValidation.signup, validate, async (req, res) => {
    const { slug, user, password } = req.body;
    try {
        const clubId = await getClubId(slug);
        if (!clubId) return res.status(404).json({ error: 'Club not found' });

        const hashedPassword = await bcrypt.hash(password, 10);
        await pool.query(`
            INSERT INTO users(club_id, username, password)
            VALUES($1, $2, $3)
                `, [clubId, user, hashedPassword]);

        res.json({ success: true });
    } catch (e) {
        if (e.code === '23505') return res.status(400).json({ error: 'Usuario ya existe en este club' });
        res.status(500).json({ error: e.message });
    }
});

// --- SECURITY MIDDLEWARE ---
const MASTER_PASSWORD = process.env.SUPER_ADMIN_PASSWORD;
if (!MASTER_PASSWORD) {
    if (process.env.NODE_ENV === 'production') {
        console.error('❌ CRITICAL: SUPER_ADMIN_PASSWORD environment variable is required in production!');
        console.error('   Go to Railway → Variables → Add SUPER_ADMIN_PASSWORD');
        process.exit(1);
    } else {
        console.warn('⚠️ SUPER_ADMIN_PASSWORD not set - using default for development');
    }
}

async function requireAdmin(req, res, next) {
    // Handle possible duplicate headers (comma-separated)
    let slug = req.headers['x-team-slug'];
    if (slug && slug.includes(',')) slug = slug.split(',')[0].trim();

    const adminPass = req.headers['x-admin-password'];
    const saToken = req.headers['x-sa-token'];

    // 1. Super Admin Bypass (Master Pass or SA Token)
    if (adminPass === MASTER_PASSWORD) {
        return next();
    }

    if (saToken) {
        try {
            const decoded = jwt.verify(saToken, JWT_SECRET);
            if (decoded.role === 'super_admin') {
                return next();
            }
        } catch (e) {
            // Token invalid or expired - continue to normal auth
        }
    }

    if (!slug || !adminPass) {
        return res.status(401).json({ error: 'Faltan credenciales administrativas' });
    }

    try {
        const result = await pool.query('SELECT admin_password FROM clubs WHERE slug = $1', [slug]);
        if (result.rows.length > 0) {
            const validAdminPass = await bcrypt.compare(adminPass, result.rows[0].admin_password);
            if (validAdminPass) {
                return next();
            }
        }
        res.status(403).json({ error: 'No autorizado para este equipo' });
    } catch (e) {
        console.error('Auth error:', e.message);
        res.status(500).json({ error: e.message });
    }
}

// Middleware for Super Admin endpoints
async function requireSuperAdmin(req, res, next) {
    const saToken = req.headers['x-sa-token'];
    const adminPass = req.headers['x-admin-password'];

    // 1. Direct password check (for initial login)
    if (adminPass === MASTER_PASSWORD) {
        return next();
    }

    // 2. JWT Token verification
    if (saToken) {
        try {
            const decoded = jwt.verify(saToken, JWT_SECRET);
            if (decoded.role === 'super_admin') {
                return next();
            }
        } catch (err) {
            // Token expired or invalid
            if (err.name === 'TokenExpiredError') {
                return res.status(401).json({ error: 'Token expirado. Inicia sesión de nuevo.' });
            }
            console.error('JWT verification failed:', err.message);
        }
    }

    return res.status(403).json({ error: 'Super Admin access required' });
}

// User Auth Middleware
async function requireUserAuth(req, res, next) {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Token requerido' });

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // { id, username, club_id, role }
        next();
    } catch (e) {
        return res.status(403).json({ error: 'Token inválido' });
    }
}

// GET /api/init/:slug - Carga inicial (Public + Auth Check)
app.get('/api/init/:slug', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'DB not configured' });
    const { slug } = req.params;

    try {
        const result = await pool.query(`
            SELECT id, slug, name, logo_url, slogan, primary_color, secondary_color, config 
            FROM clubs WHERE slug = $1
            `, [slug]);

        if (result.rows.length > 0) {
            res.json(result.rows[0]);
        } else {
            res.status(404).json({ error: 'Club not found' });
        }
    } catch (e) {
        console.error(`❌ Error / api / init / ${slug}: `, e.message);
        res.status(500).json({ error: e.message });
    }
});

// --- CLUBS ---
// Listar todos los equipos (Super Admin Panel Sidebar)
app.get('/api/admin/teams', requireSuperAdmin, async (req, res) => {
    try {
        const result = await pool.query('SELECT slug, name, logo_url FROM clubs ORDER BY created_at DESC');
        res.json(result.rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Crear nuevo club (Admin global)
app.post('/api/admin/create-team', async (req, res) => {
    // ... (Mantener lógica de protección Super Admin) ...
    const { name, slug, password, superSecret } = req.body;
    const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'VIKE_ADMIN_MASTER';
    if (superSecret !== SUPER_ADMIN_PASSWORD) return res.status(403).json({ error: 'Unauthorized' });

    try {
        // Hash the admin password before storing
        const hashedAdminPass = await bcrypt.hash(password, 10);
        await pool.query(`
            INSERT INTO clubs(slug, name, admin_password) VALUES($1, $2, $3)
            `, [slug, name, hashedAdminPass]);
        res.json({ success: true, slug });
    } catch (e) {
        res.status(400).json({ error: 'Error creating club' });
    }
});

// Edit Team (Super Admin)
app.put('/api/admin/teams/:slug', async (req, res) => {
    const { slug } = req.params;
    const { name, password, token } = req.body;
    // Verify token or password here if needed (skipping strict token check for now as per context)

    try {
        if (password) {
            const hashedAdminPass = await bcrypt.hash(password, 10);
            await pool.query('UPDATE clubs SET name = $1, admin_password = $2 WHERE slug = $3', [name, hashedAdminPass, slug]);
        } else {
            await pool.query('UPDATE clubs SET name = $1 WHERE slug = $2', [name, slug]);
        }
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Delete Team (Super Admin)
app.delete('/api/admin/teams/:slug', requireSuperAdmin, async (req, res) => {
    const { slug } = req.params;
    try {
        await pool.query('DELETE FROM clubs WHERE slug = $1', [slug]);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// List all users (Super Admin)
app.get('/api/admin/users', requireSuperAdmin, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT u.id, u.username, u.club_id, c.slug, c.name as club_name 
            FROM users u 
            LEFT JOIN clubs c ON u.club_id = c.id 
            ORDER BY c.name, u.username
        `);
        res.json(result.rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Reset User Password (Super Admin)
app.post('/api/admin/users/:username/reset-password', requireSuperAdmin, async (req, res) => {
    const { username } = req.params;
    const { newPassword, clubId } = req.body;

    if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
    }

    try {
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        let query = 'UPDATE users SET password = $1 WHERE username = $2';
        let params = [hashedPassword, username];

        // If club_id is provided, make sure we only update for that specific club
        if (clubId) {
            query += ' AND club_id = $3';
            params.push(clubId);
        }

        const result = await pool.query(query, params);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        res.json({ success: true, message: 'Contraseña actualizada correctamente' });
    } catch (e) {
        console.error('Password reset error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// Delete User (Super Admin)
app.delete('/api/admin/users/:userId', requireSuperAdmin, async (req, res) => {
    const { userId } = req.params;

    try {
        const result = await pool.query('DELETE FROM users WHERE id = $1', [userId]);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        res.json({ success: true });
    } catch (e) {
        console.error('Delete user error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// --- ATTENDANCE SYSTEM 2.0 ---

// GET /api/club/:id/attendance - Get only attendance data (for SyncEngine)
app.get('/api/club/:id/attendance', async (req, res) => {
    try {
        const result = await pool.query('SELECT config FROM clubs WHERE id = $1', [req.params.id]);
        const config = result.rows[0]?.config || {};
        res.json(config.attendance || {});
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// PATCH /api/club/:id/attendance - Atomic update for ONE or MULTIPLE player/day (Prevents race conditions)
app.patch('/api/club/:id/attendance', async (req, res) => {
    const { id } = req.params;
    const { team, player, day, value, updates } = req.body;

    let ops = updates;
    if (!ops && player && day) {
        ops = [{ player, day, value }];
    }

    if (!team || !ops || ops.length === 0) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await client.query('SELECT config FROM clubs WHERE id = $1 FOR UPDATE', [id]);
        let config = result.rows[0]?.config || {};
        
        if (!config.attendance) config.attendance = {};
        if (!config.attendance[team]) config.attendance[team] = {};
        
        for (const op of ops) {
            if (!config.attendance[team][op.player]) config.attendance[team][op.player] = {};
            config.attendance[team][op.player][op.day] = op.value;
        }

        // Update sync timestamp in the same transaction
        if (!config.lastUpdates) config.lastUpdates = {};
        const now = Date.now();
        config.lastUpdates['attendance'] = now;

        await client.query('UPDATE clubs SET config = $1::jsonb WHERE id = $2', [JSON.stringify(config), id]);
        await client.query('COMMIT');

        // Update in-memory cache
        let cached = syncCache.get(id) || {};
        cached['attendance'] = now;
        syncCache.set(id, cached);

        res.json({ success: true });
    } catch (e) {
        try { await client.query('ROLLBACK'); } catch(err) {}
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
});

// POST /api/club/:id/attendance/reset - Reset ALL attendance for a team (Admin only)
app.post('/api/club/:id/attendance/reset', requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { team } = req.body;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await client.query('SELECT config FROM clubs WHERE id = $1 FOR UPDATE', [id]);
        let config = result.rows[0]?.config || {};
        
        if (config.attendance && config.attendance[team]) {
            // Clear all players for this team
            for (const player in config.attendance[team]) {
                config.attendance[team][player] = {};
            }
        }

        // Update sync timestamp in the same transaction
        if (!config.lastUpdates) config.lastUpdates = {};
        const now = Date.now();
        config.lastUpdates['attendance'] = now;

        await client.query('UPDATE clubs SET config = $1::jsonb WHERE id = $2', [JSON.stringify(config), id]);
        await client.query('COMMIT');

        // Update in-memory cache
        let cached = syncCache.get(id) || {};
        cached['attendance'] = now;
        syncCache.set(id, cached);

        res.json({ success: true });
    } catch (e) {
        try { await client.query('ROLLBACK'); } catch(err) {}
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
});

// Legacy PUT endpoint (updated to support sync)
app.put('/api/club/:id/attendance', async (req, res) => {
    const { id } = req.params;
    const { attendance } = req.body;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const currentClub = await client.query('SELECT config FROM clubs WHERE id = $1 FOR UPDATE', [id]);
        let currentConfig = currentClub.rows[0]?.config || {};
        if (!currentConfig.attendance) currentConfig.attendance = {};
        for (const team in attendance) {
            if (!currentConfig.attendance[team]) currentConfig.attendance[team] = {};
            for (const player in attendance[team]) {
                currentConfig.attendance[team][player] = attendance[team][player];
            }
        }

        // Update sync timestamp in the same transaction
        if (!currentConfig.lastUpdates) currentConfig.lastUpdates = {};
        const now = Date.now();
        currentConfig.lastUpdates['attendance'] = now;

        await client.query('UPDATE clubs SET config = $1::jsonb WHERE id = $2', [JSON.stringify(currentConfig), id]);
        await client.query('COMMIT');

        // Update in-memory cache
        let cached = syncCache.get(id) || {};
        cached['attendance'] = now;
        syncCache.set(id, cached);

        res.json({ success: true });
    } catch (e) {
        try { await client.query('ROLLBACK'); } catch(err) {}
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
});

// Log Attendance Change (No admin required - players log their own changes)
app.post('/api/club/:id/attendance-history', async (req, res) => {
    const { id } = req.params;
    const { player, team, day, oldValue, newValue, timestamp } = req.body;

    if (!player || !day) {
        return res.status(400).json({ error: 'Player and day required' });
    }

    try {
        await pool.query('BEGIN');
        const currentClub = await pool.query('SELECT config FROM clubs WHERE id = $1 FOR UPDATE', [id]);
        let currentConfig = currentClub.rows[0]?.config || {};

        if (!currentConfig.attendanceHistory) currentConfig.attendanceHistory = [];

        // Add new log entry
        currentConfig.attendanceHistory.unshift({
            player, team, day, oldValue, newValue,
            timestamp: timestamp || new Date().toISOString()
        });

        // Keep max 200 entries
        if (currentConfig.attendanceHistory.length > 200) {
            currentConfig.attendanceHistory = currentConfig.attendanceHistory.slice(0, 200);
        }

        await pool.query(`
            UPDATE clubs 
            SET config = $1::jsonb
            WHERE id = $2
        `, [JSON.stringify(currentConfig), id]);

        await pool.query('COMMIT');
        res.json({ success: true });
    } catch (e) {
        await pool.query('ROLLBACK');
        console.error('Attendance history log error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// Get Attendance History (Admin only)
app.get('/api/club/:id/attendance-history', requireAdmin, async (req, res) => {
    const { id } = req.params;

    try {
        const result = await pool.query('SELECT config FROM clubs WHERE id = $1', [id]);
        const config = result.rows[0]?.config || {};
        res.json(config.attendanceHistory || []);
    } catch (e) {
        console.error('Attendance history fetch error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// Delete Attendance History (Admin only)
app.delete('/api/club/:id/attendance-history', requireAdmin, async (req, res) => {
    const { id } = req.params;

    try {
        const currentClub = await pool.query('SELECT config FROM clubs WHERE id = $1', [id]);
        let currentConfig = currentClub.rows[0]?.config || {};
        currentConfig.attendanceHistory = [];

        await pool.query(`
            UPDATE clubs 
            SET config = $1::jsonb
            WHERE id = $2
        `, [JSON.stringify(currentConfig), id]);

        res.json({ success: true });
    } catch (e) {
        console.error('Delete attendance history error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// Season Number Requests
app.post('/api/club/:id/number-request', async (req, res) => {
    const { id } = req.params;
    const { player, number } = req.body;

    if (!player || !number) {
        return res.status(400).json({ error: 'Player and number required' });
    }

    try {
        await pool.query('BEGIN');
        const currentClub = await pool.query('SELECT config FROM clubs WHERE id = $1 FOR UPDATE', [id]);
        let currentConfig = currentClub.rows[0]?.config || {};

        if (!currentConfig.numberRequests) currentConfig.numberRequests = [];

        // Remove existing request from same player
        currentConfig.numberRequests = currentConfig.numberRequests.filter(r => r.player !== player);

        currentConfig.numberRequests.push({
            player, number, timestamp: new Date().toISOString(), status: 'pending'
        });

        await pool.query(`
            UPDATE clubs 
            SET config = $1::jsonb
            WHERE id = $2
        `, [JSON.stringify(currentConfig), id]);

        await pool.query('COMMIT');
        res.json({ success: true });
    } catch (e) {
        await pool.query('ROLLBACK');
        console.error('Number request error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// Get/Resolve Number Requests (Admin only)
app.get('/api/club/:id/number-requests', requireAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query('SELECT config FROM clubs WHERE id = $1', [id]);
        const config = result.rows[0]?.config || {};
        res.json(config.numberRequests || []);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Resolve Number Request
app.put('/api/club/:id/number-request/resolve', requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { player, accept } = req.body;
    try {
        const result = await pool.query('SELECT config FROM clubs WHERE id = $1', [id]);
        let config = result.rows[0]?.config || {};
        if (config.numberRequests) {
            const idx = config.numberRequests.findIndex(r => r.player === player && r.status === 'pending');
            if (idx !== -1) {
                config.numberRequests[idx].status = accept ? 'approved' : 'rejected';
                await pool.query('UPDATE clubs SET config = $1::jsonb WHERE id = $2', [JSON.stringify(config), id]);
            }
        }
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});


// Update Club Branding
app.put('/api/club/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { name, slogan, logo_url, primary_color, secondary_color, config } = req.body;

    try {
        await pool.query('BEGIN');
        // Use FOR UPDATE to prevent race conditions with the attendance endpoint
        const currentClub = await pool.query('SELECT config FROM clubs WHERE id = $1 FOR UPDATE', [id]);

        if (!currentClub.rows || currentClub.rows.length === 0) {
            await pool.query('ROLLBACK');
            return res.status(404).json({ error: 'Club not found' });
        }

        let currentConfig = currentClub.rows[0].config || {};

        // If new config is provided, merge but REPLACE arrays like stickersDB
        if (config) {
            const newConfig = typeof config === 'string' ? JSON.parse(config) : config;

            // CRITICAL: Strip attendance keys — these are managed exclusively
            // by the dedicated /attendance endpoint to prevent overwrites
            delete newConfig.attendance;
            delete newConfig.attendanceHistory;

            // Replace stickersDB entirely if provided (don't merge arrays)
            if (newConfig.stickersDB !== undefined) {
                currentConfig.stickersDB = newConfig.stickersDB;
                delete newConfig.stickersDB;
            }
            // Replace collections entirely if provided
            if (newConfig.collections !== undefined) {
                currentConfig.collections = newConfig.collections;
                delete newConfig.collections;
            }
            // Merge the rest
            currentConfig = { ...currentConfig, ...newConfig };
        }

        await pool.query(`
            UPDATE clubs 
            SET name = COALESCE(NULLIF($1, ''), name),
            slogan = COALESCE(NULLIF($2, ''), slogan),
            logo_url = COALESCE(NULLIF($3, ''), logo_url),
            primary_color = COALESCE(NULLIF($4, ''), primary_color),
            secondary_color = COALESCE(NULLIF($5, ''), secondary_color),
            config = $6::jsonb
            WHERE id = $7
            `, [name || '', slogan || '', logo_url || '', primary_color || '', secondary_color || '', JSON.stringify(currentConfig), id]);

        await pool.query('COMMIT');
        res.json({ success: true });
    } catch (e) {
        await pool.query('ROLLBACK');
        console.error("Error update club:", e);
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/club/:id/sticker/:stickerId - Delete a specific sticker (Admin only)
app.delete('/api/club/:id/sticker/:stickerId', requireAdmin, async (req, res) => {
    const { id, stickerId } = req.params;

    try {
        // Get current config
        const result = await pool.query('SELECT config FROM clubs WHERE id = $1', [id]);
        if (!result.rows[0]) {
            return res.status(404).json({ error: 'Club not found' });
        }

        let config = result.rows[0].config || {};
        let stickersDB = config.stickersDB || [];

        // Filter out the sticker
        const newStickersDB = stickersDB.filter(s => s.id !== stickerId);

        // Update config with new stickersDB
        config.stickersDB = newStickersDB;

        // Save back to database
        await pool.query('UPDATE clubs SET config = $1::jsonb WHERE id = $2', [JSON.stringify(config), id]);

        res.json({ success: true, remaining: newStickersDB.length });
    } catch (e) {
        console.error('Sticker delete error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/club/:id/sticker - Create or update a sticker (Admin only)
app.post('/api/club/:id/sticker', requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { sticker } = req.body;

    if (!sticker || !sticker.name) {
        return res.status(400).json({ error: 'Sticker data required' });
    }

    try {
        // Get current config
        const result = await pool.query('SELECT config FROM clubs WHERE id = $1', [id]);
        if (!result.rows[0]) {
            return res.status(404).json({ error: 'Club not found' });
        }

        let config = result.rows[0].config || {};
        let stickersDB = config.stickersDB || [];

        if (sticker.id) {
            // Update existing
            const idx = stickersDB.findIndex(s => s.id === sticker.id);
            if (idx !== -1) {
                stickersDB[idx] = { ...stickersDB[idx], ...sticker };
            } else {
                stickersDB.push(sticker);
            }
        } else {
            // Create new
            sticker.id = 'stk_' + Date.now();
            stickersDB.push(sticker);
        }

        // Update config
        config.stickersDB = stickersDB;

        // Save back to database
        await pool.query('UPDATE clubs SET config = $1::jsonb WHERE id = $2', [JSON.stringify(config), id]);

        res.json({ success: true, sticker: sticker, total: stickersDB.length });
    } catch (e) {
        console.error('Sticker save error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// --- USER SYNC ENDPOINT ---
app.post('/api/user/sync', requireUserAuth, async (req, res) => {
    const { collections, coins, lastDailyPack } = req.body;
    const { username, club_id, id: user_id } = req.user;

    try {
        // 1. Update User Coins (Single Source of Truth)
        if (typeof coins === 'number') {
            await pool.query('UPDATE users SET sport_coins = $1 WHERE id = $2', [coins, user_id]);
        }

        // 2. Update Club Config (Collections & Daily Pack)
        // We use JSONB concat to merge or update specific keys for this user
        // Note: syncing to a giant JSONB blob is not ideal for high scale but fits current architecture.

        let updateQuery = 'config';

        // Construct dynamic jsonb update
        // We want to update: config.collections[username], config.coins[username], config.lastDailyPack[username]
        // PostgreSQL jsonb_set is tedious for deep updates if keys don't exist.
        // A simpler approach for this app size: Read config, patch, write back (with lock ideally)
        // OR use robust concat syntax.

        // Use a transaction and lock the row to avoid concurrent overwrite races
        await pool.query('BEGIN');
        const clubRes = await pool.query('SELECT config FROM clubs WHERE id = $1 FOR UPDATE', [club_id]);
        let config = clubRes.rows[0].config || {};

        if (!config.collections) config.collections = {};
        if (collections) config.collections[username] = collections;

        if (!config.coins) config.coins = {};
        if (typeof coins === 'number') config.coins[username] = coins; // Legacy sync

        // New: User-specific Daily Pack tracking
        if (!config.lastDailyPack || typeof config.lastDailyPack === 'string') config.lastDailyPack = {}; // Migrate if string
        if (lastDailyPack) config.lastDailyPack[username] = lastDailyPack;

        await pool.query('UPDATE clubs SET config = $1 WHERE id = $2', [JSON.stringify(config), club_id]);

        await pool.query('COMMIT');
        res.json({ success: true });
    } catch (e) {
        await pool.query('ROLLBACK');
        console.error("Sync Error:", e);
        res.status(500).json({ error: e.message });
    }
});

// In-memory cache for sync timestamps to reduce DB load (Moved to top)

// Helper to update sync timestamps
async function updateSyncTimestamp(clubId, type) {
    try {
        const now = Date.now();

        // 1. Update in-memory cache immediately
        let cached = syncCache.get(clubId) || {};
        cached[type] = now;
        syncCache.set(clubId, cached);

        // 2. Persist to DB with transaction lock
        await pool.query('BEGIN');
        const res = await pool.query('SELECT config FROM clubs WHERE id = $1 FOR UPDATE', [clubId]);
        let config = res.rows[0]?.config || {};
        if (!config.lastUpdates) config.lastUpdates = {};

        config.lastUpdates[type] = now;

        await pool.query('UPDATE clubs SET config = $1 WHERE id = $2', [JSON.stringify(config), clubId]);
        await pool.query('COMMIT');
    } catch (e) {
        await pool.query('ROLLBACK');
        console.error("Error updating sync timestamp:", e);
    }
}

// --- SYNC STATUS ENDPOINT ---
app.get('/api/club/:id/sync/status', async (req, res) => {
    try {
        const clubId = req.params.id;

        // 1. Try serving from RAM cache first
        if (syncCache.has(clubId)) {
            return res.json(syncCache.get(clubId));
        }

        // 2. If not in cache (e.g. after restart), fetch from DB
        const result = await pool.query('SELECT config FROM clubs WHERE id = $1', [clubId]);

        // If club doesn't exist, return empty
        if (result.rows.length === 0) return res.json({ matches: 0, players: 0 });

        const config = result.rows[0]?.config || {};
        const updates = config.lastUpdates || { matches: 0, players: 0 };

        // Populate cache for next time
        syncCache.set(clubId, updates);

        res.json(updates);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- PLAYERS ---
app.get('/api/club/:id/players', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM players WHERE club_id = $1 ORDER BY dorsal ASC', [req.params.id]);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/players', requireAdmin, async (req, res) => {
    const { club_id, player } = req.body; // player object
    try {
        // Upsert (Insert or Update)
        // Check if id is present and looks like a UUID or non-empty string
        if (player.id && String(player.id).length > 5) {
            // Update
            await pool.query(`
                UPDATE players SET name = $1, dorsal = $2, position = $3, image_url = $4, goals = $5, assists = $6, clean_sheets = $7
                WHERE id = $8 AND club_id = $9
            `, [player.name, player.dorsal, player.position, player.image_url, player.goals, player.assists, player.clean_sheets, player.id, club_id]);
        } else {
            // Insert
            await pool.query(`
                INSERT INTO players(club_id, name, dorsal, position, image_url, goals, assists, clean_sheets)
        VALUES($1, $2, $3, $4, $5, $6, $7, $8)
            `, [club_id, player.name, player.dorsal, player.position, player.image_url, player.goals, player.assists, player.clean_sheets]);
        }
        // Notify Sync
        await updateSyncTimestamp(club_id, 'players');

        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/players/:id', requireAdmin, async (req, res) => {
    try {
        // We need club_id to update timestamp. 
        // Ideally pass it in body or url, or fetch it.
        // For efficiency, let's fetch it from the player record before deleting
        const pRes = await pool.query('SELECT club_id FROM players WHERE id = $1', [req.params.id]);
        const club_id = pRes.rows[0]?.club_id;

        await pool.query('DELETE FROM players WHERE id=$1', [req.params.id]);

        if (club_id) await updateSyncTimestamp(club_id, 'players');

        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- MATCHES ---
app.get('/api/club/:id/matches', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM matches WHERE club_id = $1 ORDER BY date DESC', [req.params.id]);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/matches', requireAdmin, async (req, res) => {
    const { club_id, match } = req.body;
    try {
        if (match.id && typeof match.id === 'string' && match.id.length > 20) { // UUID check lazy
            await pool.query(`
                UPDATE matches SET opponent = $1, my_score = $2, opponent_score = $3, date = $4, status = $5, lineup = $6, stats_log = $7, league = $8
                WHERE id = $9
            `, [match.opponent, match.my_score, match.opponent_score, match.date, match.status, JSON.stringify(match.lineup), JSON.stringify(match.stats_log), match.league || 'VPG', match.id]);
        } else {
            await pool.query(`
                INSERT INTO matches(club_id, opponent, my_score, opponent_score, date, status, lineup, stats_log, league)
        VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9)
            `, [club_id, match.opponent, match.my_score, match.opponent_score, match.date, match.status, JSON.stringify(match.lineup), JSON.stringify(match.stats_log), match.league || 'VPG']);
        }

        await updateSyncTimestamp(club_id, 'matches');

        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/matches/:id', requireAdmin, async (req, res) => {
    try {
        const mRes = await pool.query('SELECT club_id FROM matches WHERE id = $1', [req.params.id]);
        const club_id = mRes.rows[0]?.club_id;

        await pool.query('DELETE FROM matches WHERE id=$1', [req.params.id]);

        if (club_id) await updateSyncTimestamp(club_id, 'matches');

        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});


// --- TACTICS ---
app.get('/api/club/:id/tactics', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM tactics WHERE club_id = $1', [req.params.id]);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/tactics', requireAdmin, async (req, res) => {
    const { club_id, tactic } = req.body;
    try {
        await pool.query(`
            INSERT INTO tactics(club_id, name, formation, tokens) VALUES($1, $2, $3, $4)
            `, [club_id, tactic.name, tactic.formation, JSON.stringify(tactic.tokens)]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- AUTH (Updated for Clubs Table) ---
app.post('/api/auth/login', authLimiter, authValidation.login, validate, async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'DB not configured' });
    const { slug, password, user } = req.body; // user is optional for admin login

    // Master Pass
    if (password === MASTER_PASSWORD) return res.json({ success: true, method: 'master' });

    try {
        // 1. Check if it's an Admin Login (only password provided + slug)
        if (!user || user.toLowerCase() === 'admin' || user.toLowerCase() === 'administrador') {
            const result = await pool.query('SELECT admin_password FROM clubs WHERE slug = $1', [slug]);
            if (result.rows.length > 0 && result.rows[0].admin_password) {
                const validAdminPass = await bcrypt.compare(password, result.rows[0].admin_password);
                if (validAdminPass) {
                    return res.json({ success: true, method: 'database', role: 'admin' });
                }
            }
        }

        // 2. Check Player Login (username + password + slug)
        const clubId = await getClubId(slug);
        const userResult = await pool.query(`
            SELECT * FROM users WHERE club_id = $1 AND username = $2
        `, [clubId, user]);

        if (userResult.rows.length > 0) {
            const validPassword = await bcrypt.compare(password, userResult.rows[0].password);
            if (validPassword) {
                const { password: _, ...safeUser } = userResult.rows[0];

                // Generate Player Token
                const token = jwt.sign(
                    {
                        id: safeUser.id,
                        username: safeUser.username,
                        club_id: clubId,
                        role: 'player'
                    },
                    JWT_SECRET,
                    { expiresIn: '30d' }
                );

                res.json({ success: true, method: 'user', role: 'player', data: safeUser, token });
            } else {
                res.status(401).json({ error: 'Credenciales inválidas' });
            }
        } else {
            res.status(401).json({ error: 'Credenciales inválidas' });
        }
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// PUT /api/auth/change-password - Change user password
app.put('/api/auth/change-password', passwordResetLimiter, authValidation.changePassword, validate, async (req, res) => {
    const { username, oldPassword, newPassword, slug } = req.body;
    try {
        const clubId = await getClubId(slug);

        // First verify old password with bcrypt
        const userCheck = await pool.query(
            'SELECT password FROM users WHERE club_id = $1 AND username = $2',
            [clubId, username]
        );
        if (userCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        const validOld = await bcrypt.compare(oldPassword, userCheck.rows[0].password);
        if (!validOld) {
            return res.status(401).json({ error: 'Contraseña actual incorrecta' });
        }

        // Hash new password and update
        const hashedNewPassword = await bcrypt.hash(newPassword, 10);
        await pool.query(`
            UPDATE users SET password = $1 
            WHERE club_id = $2 AND username = $3
        `, [hashedNewPassword, clubId, username]);

        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET /api/club/:id/users - List users for a club
app.get('/api/club/:id/users', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, username, created_at FROM users 
            WHERE club_id = $1
            ORDER BY username ASC
            `, [req.params.id]);
        res.json(result.rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/auth/user - Delete a user
app.delete('/api/auth/user', async (req, res) => {
    const { slug, username } = req.body;
    try {
        const clubId = await getClubId(slug);
        await pool.query('DELETE FROM users WHERE club_id = $1 AND username = $2', [clubId, username]);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// PUT /api/auth/reset-password - Admin reset password
app.put('/api/auth/reset-password', requireAdmin, async (req, res) => {
    const { slug, username, newPassword, userId, useId } = req.body;
    try {
        const hashedNewPassword = await bcrypt.hash(newPassword, 10);
        if (useId && userId) {
            await pool.query('UPDATE users SET password = $1 WHERE id = $2', [hashedNewPassword, userId]);
        } else {
            const clubId = await getClubId(slug);
            await pool.query(`
                UPDATE users SET password = $1 
                WHERE club_id = $2 AND username = $3
            `, [hashedNewPassword, clubId, username]);
        }
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/admin/users/:id - Delete a user (Super Admin)
app.delete('/api/admin/users/:id', requireSuperAdmin, async (req, res) => {
    try {
        await pool.query('DELETE FROM users WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/auth/super-admin - Verificar contraseña de Super Admin
app.post('/api/auth/super-admin', authLimiter, (req, res) => {
    const { password } = req.body;
    if (password === MASTER_PASSWORD) {
        // Generate JWT token with 24h expiration
        const token = jwt.sign(
            { role: 'super_admin', iat: Math.floor(Date.now() / 1000) },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        res.json({ success: true, token });
    } else {
        res.status(401).json({ success: false, error: 'Invalid password' });
    }
});


// GET /api/admin/users - List ALL users across all clubs (Super Admin)
app.get('/api/admin/users', requireSuperAdmin, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT u.id, u.username, u.sport_coins, u.is_admin, c.name as club_name, c.slug as club_slug
            FROM users u
            JOIN clubs c ON u.club_id = c.id
            ORDER BY u.created_at DESC
        `);
        res.json(result.rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// PUT /api/admin/users/:id/coins - Update Sport Coins (Super Admin)
app.put('/api/admin/users/:id/coins', requireSuperAdmin, async (req, res) => {
    const { amount } = req.body;
    try {
        await pool.query('UPDATE users SET sport_coins = sport_coins + $1 WHERE id = $2', [amount, req.params.id]);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/migrate-passwords - Migrate plaintext passwords to bcrypt (Super Admin)
app.post('/api/admin/migrate-passwords', requireSuperAdmin, async (req, res) => {
    try {
        // Get all users with plaintext passwords (not starting with $2b$)
        const result = await pool.query(`
            SELECT id, username, password FROM users 
            WHERE password NOT LIKE '$2b$%' AND password IS NOT NULL
        `);

        const usersToMigrate = result.rows;

        if (usersToMigrate.length === 0) {
            return res.json({ success: true, message: 'All passwords already hashed', migrated: 0 });
        }

        let successCount = 0;
        const errors = [];

        for (const user of usersToMigrate) {
            try {
                const hashedPassword = await bcrypt.hash(user.password, 10);
                await pool.query(
                    'UPDATE users SET password = $1 WHERE id = $2',
                    [hashedPassword, user.id]
                );
                successCount++;
            } catch (err) {
                errors.push({ username: user.username, error: err.message });
            }
        }

        res.json({
            success: true,
            migrated: successCount,
            total: usersToMigrate.length,
            errors: errors.length > 0 ? errors : undefined
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// POST /api/admin/migrate-admin-passwords - Migrate club admin passwords to bcrypt (Super Admin)
app.post('/api/admin/migrate-admin-passwords', requireSuperAdmin, async (req, res) => {
    try {
        // Get all clubs with plaintext passwords (not starting with $2b$)
        const result = await pool.query(`
            SELECT id, slug, admin_password FROM clubs 
            WHERE admin_password NOT LIKE '$2b$%' AND admin_password IS NOT NULL
        `);

        const clubsToMigrate = result.rows;

        if (clubsToMigrate.length === 0) {
            return res.json({ success: true, message: 'All admin passwords already hashed', migrated: 0 });
        }

        let successCount = 0;
        const errors = [];

        for (const club of clubsToMigrate) {
            try {
                const hashedPassword = await bcrypt.hash(club.admin_password, 10);
                await pool.query(
                    'UPDATE clubs SET admin_password = $1 WHERE id = $2',
                    [hashedPassword, club.id]
                );
                successCount++;
            } catch (err) {
                errors.push({ slug: club.slug, error: err.message });
            }
        }

        res.json({
            success: true,
            migrated: successCount,
            total: clubsToMigrate.length,
            errors: errors.length > 0 ? errors : undefined
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// --- PROXY ENDPOINT FOR PRO CLUBS API (Fix CORS & fallback) ---
app.get('/api/proxy/proclubs/matches', async (req, res) => {
    const { clubId, platform, matchType } = req.query;

    if (!clubId || !platform) {
        return res.status(400).json({ error: 'Missing clubId or platform' });
    }

    const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.ea.com/',
        'Origin': 'https://www.ea.com',
        'Accept': 'application/json',
        'Accept-Language': 'en-US,en;q=0.9',
        'Connection': 'keep-alive',
        'Sec-Fetch-Dest': 'empty',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Site': 'same-site',
        'Pragma': 'no-cache',
        'Cache-Control': 'no-cache'
    };

    // 1. Try Matches Endpoint
    // FC 25 uses 'leagueMatch' instead of 'gameType9'
    const matchesUrl = `https://proclubs.ea.com/api/fc/clubs/matches?matchType=${matchType || 'leagueMatch'}&platform=${platform}&clubIds=${clubId}`;

    try {
        console.log(`🔄 Proxying Matches: ${matchesUrl}`);
        const apiRes = await fetch(matchesUrl, { headers });

        if (apiRes.ok) {
            const data = await apiRes.json();
            return res.json(data); // Success!
        }

        // 2. If FAILS (e.g. 400 Invalid Query), Try Stats Endpoint as Backup
        console.warn(`⚠️ Matches API failed (${apiRes.status}). Failing over to Stats...`);

        const statsUrl = `https://proclubs.ea.com/api/fc/clubs/overallStats?clubIds=${clubId}&platform=${platform}`;
        console.log(`🔄 Proxying Stats: ${statsUrl}`);

        const statsRes = await fetch(statsUrl, { headers });

        if (!statsRes.ok) {
            const errorText = await statsRes.text();
            throw new Error(`Stats/Matches APIs failed. matches=${apiRes.status}, stats=${statsRes.status}`);
        }

        const statsData = await statsRes.json();

        // Return structured response with empty matches list but included stats
        // Note: EA returns stats as an array usually
        return res.json({
            matches: [],
            stats: Array.isArray(statsData) ? statsData[0] : statsData,
            fallbackMessage: 'No se pudieron cargar partidos recientes (API error), mostrando estadísticas del club.'
        });

    } catch (e) {
        console.error('❌ Proxy Fatal Error:', e.message);
        res.status(502).json({ error: 'Failed to fetch external API', details: e.message });
    }
});

// POST /api/notify - Endpoint dummy para evitar errores
app.post('/api/notify', (req, res) => {
    res.json({ success: true, message: 'Notifications disabled but call accepted' });
});

// Ruta principal
app.get('/', (req, res) => {
    res.sendFile(join(__dirname, 'index.html'));
});

// Health check para Railway
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        database: pool ? 'configured' : 'not configured',
        timestamp: new Date().toISOString()
    });
});

// Iniciar servidor
app.listen(PORT, async () => {
    console.log(`🚀 Servidor corriendo en puerto ${PORT} `);
    console.log(`📦 Variables de entorno detectadas: `);
    console.log(`   - PORT: ${process.env.PORT || '3000 (default)'} `);
    console.log(`   - DATABASE_URL: ${DATABASE_URL ? '***configurada***' : '❌ NO CONFIGURADA'} `);
    await initDB();
});
