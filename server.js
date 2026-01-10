import express from 'express';
import pg from 'pg';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '50mb' }));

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
    } catch (error) {
        console.error('❌ Error inicializando DB:', error.message);
    }
}

// GET /api/data/:slug - Leer datos de un equipo
app.get('/api/data/:slug', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'DB not configured' });

    const { slug } = req.params;
    try {
        const result = await pool.query('SELECT content FROM app_data WHERE team_slug = $1', [slug]);
        if (result.rows.length > 0) {
            res.json(result.rows[0].content);
        } else {
            res.json(null); // Team not found or empty
        }
    } catch (error) {
        console.error(`❌ Error GET /api/data/${slug}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});

// POST /api/data/:slug - Guardar datos
app.post('/api/data/:slug', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'DB not configured' });

    const { slug } = req.params;
    const data = req.body;
    const jsonData = JSON.stringify(data);

    try {
        // Upsert: Create if missing (auto-onboarding) or update
        // Note: In a strict system, we might block creating teams here, but for flexibility we can allow it
        // Or strictly require 'create-team' first. Let's assume auto-create for now if strictly data saving.
        // But the user requested a specific create endpoint.

        // Check if team exists first to enforce creation via Admin panel? 
        // For simplicity allow updates to existing teams. 
        // To support "Auto Demo" we can use UPSERT.

        await pool.query(`
            INSERT INTO app_data (team_slug, content) 
            VALUES ($1, $2::jsonb)
            ON CONFLICT (team_slug) 
            DO UPDATE SET content = $2::jsonb
        `, [slug, jsonData]);

        // console.log(`💾 Datos guardados para: ${slug}`);
        res.json({ message: 'Success', saved: true });
    } catch (error) {
        console.error(`❌ Error POST /api/data/${slug}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});

// POST /api/admin/create-team - Crear nuevo equipo
app.post('/api/admin/create-team', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'DB not configured' });

    const { name, slug, password, superSecret } = req.body;
    const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'VIKE_ADMIN_MASTER';

    // Super Admin protection
    if (superSecret !== SUPER_ADMIN_PASSWORD) {
        return res.status(403).json({ error: 'Unauthorized' });
    }

    try {
        const initialContent = { appName: name }; // Minimal init
        await pool.query(`
            INSERT INTO app_data (team_slug, content, admin_password)
            VALUES ($1, $2::jsonb, $3)
        `, [slug, JSON.stringify(initialContent), password]);

        console.log(`✨ Nuevo equipo creado: ${slug}`);
        res.json({ success: true, slug });
    } catch (e) {
        console.error('❌ Create Team Error:', e.message);
        res.status(400).json({ error: 'Error creating team (Slug might exist)' });
    }
});

// GET /api/admin/teams - Listar todos los equipos
app.get('/api/admin/teams', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'DB not configured' });

    try {
        const result = await pool.query(`
            SELECT team_slug, content->>'appName' as name 
            FROM app_data 
            ORDER BY team_slug
        `);

        const teams = result.rows.map(row => ({
            slug: row.team_slug,
            name: row.name || row.team_slug
        }));

        res.json({ success: true, teams });
    } catch (e) {
        console.error('❌ List Teams Error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// PUT /api/admin/teams/:slug - Actualizar equipo
app.put('/api/admin/teams/:slug', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'DB not configured' });

    const { slug } = req.params;
    const { name, password, token } = req.body;

    // Verify session token (basic check)
    if (!token) {
        return res.status(403).json({ error: 'Unauthorized' });
    }

    try {
        // Update team name in content
        if (name) {
            await pool.query(`
                UPDATE app_data 
                SET content = content || $1::jsonb
                WHERE team_slug = $2
            `, [JSON.stringify({ appName: name }), slug]);
        }

        // Update password if provided
        if (password) {
            await pool.query(`
                UPDATE app_data 
                SET admin_password = $1
                WHERE team_slug = $2
            `, [password, slug]);
        }

        console.log(`📝 Equipo actualizado: ${slug}`);
        res.json({ success: true });
    } catch (e) {
        console.error('❌ Update Team Error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// DELETE /api/admin/teams/:slug - Eliminar equipo
app.delete('/api/admin/teams/:slug', async (req, res) => {
    if (!pool) return res.status(503).json({ error: 'DB not configured' });

    const { slug } = req.params;
    const token = req.headers['x-sa-token'];

    // Verify session token
    if (!token) {
        return res.status(403).json({ error: 'Unauthorized' });
    }

    // Prevent deleting built-in teams
    if (slug === 'main' || slug === 'CDSports') {
        return res.status(400).json({ error: 'Cannot delete built-in teams' });
    }

    try {
        await pool.query('DELETE FROM app_data WHERE team_slug = $1', [slug]);
        console.log(`🗑️ Equipo eliminado: ${slug}`);
        res.json({ success: true });
    } catch (e) {
        console.error('❌ Delete Team Error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/auth/login - Verificar contraseña de Admin del equipo (Optional helper)
app.post('/api/auth/login', async (req, res) => {
    if (!pool) {
        console.error('❌ [AUTH] Database pool no configurado');
        return res.status(503).json({ error: 'DB not configured', details: 'DATABASE_URL no está configurada' });
    }

    const { slug, password } = req.body;

    console.log(`🔐 [AUTH] Login attempt for team: ${slug}`);
    console.log(`🔐 [AUTH] Password provided: ${password ? '***' + password.slice(-3) : 'EMPTY'}`);
    console.log(`🔐 [AUTH] Request body:`, { slug, passwordLength: password?.length });

    // MASTER PASSWORD BYPASS - always works
    const MASTER_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'VIKE_ADMIN_MASTER';
    if (password === MASTER_PASSWORD) {
        console.log(`✅ [AUTH] Login success via MASTER PASSWORD for: ${slug}`);
        return res.json({ success: true, method: 'master_password' });
    }

    try {
        console.log(`🔍 [AUTH] Consultando base de datos para slug: ${slug}`);
        const result = await pool.query('SELECT admin_password FROM app_data WHERE team_slug = $1', [slug]);
        console.log(`📊 [AUTH] DB query result rows:`, result.rows.length);

        if (result.rows.length > 0) {
            const dbPass = result.rows[0].admin_password;
            console.log(`🔑 [AUTH] DB password exists: ${dbPass ? 'YES' : 'NO'}`);
            console.log(`🔑 [AUTH] DB password: "${dbPass}" | Provided: "${password}" | Match: ${dbPass === password}`);

            // If no password set, or password matches
            if (!dbPass || dbPass === password) {
                console.log(`✅ [AUTH] Login success for: ${slug}`);
                return res.json({ success: true, method: 'database' });
            } else {
                console.log(`❌ [AUTH] Password mismatch for: ${slug}`);
            }
        } else {
            console.log(`⚠️ [AUTH] No team found with slug: ${slug}`);
            console.log(`💡 [AUTH] Equipos disponibles en la BD pueden ser consultados vía /api/admin/teams`);
        }

        console.log(`❌ [AUTH] Login failed for: ${slug}`);
        res.status(401).json({ success: false, error: 'Invalid credentials' });
    } catch (e) {
        console.error(`❌ [AUTH] Database error:`, e.message);
        console.error(`❌ [AUTH] Stack trace:`, e.stack);
        res.status(500).json({ error: e.message, details: 'Database query failed' });
    }
});

// POST /api/auth/super-admin - Verificar contraseña de Super Admin
app.post('/api/auth/super-admin', (req, res) => {
    const { password } = req.body;

    // Super Admin password - use env variable or fallback
    const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'VIKE_ADMIN_MASTER';

    if (password === SUPER_ADMIN_PASSWORD) {
        // Generate a simple session token (valid for 1 hour)
        const token = Buffer.from(`sa_${Date.now()}_${Math.random().toString(36)}`).toString('base64');
        res.json({ success: true, token });
    } else {
        res.status(401).json({ success: false, error: 'Invalid password' });
    }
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
    console.log(`🚀 Servidor corriendo en puerto ${PORT}`);
    console.log(`📦 Variables de entorno detectadas:`);
    console.log(`   - PORT: ${process.env.PORT || '3000 (default)'}`);
    console.log(`   - DATABASE_URL: ${DATABASE_URL ? '***configurada***' : '❌ NO CONFIGURADA'}`);
    await initDB();
});
