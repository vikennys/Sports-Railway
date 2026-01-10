
import 'dotenv/config';
import pg from 'pg';
const { Pool } = pg;

// Configuración de conexión (usará la misma ENV que server.js o .env local)
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
    console.error("❌ DATABASE_URL no definida. Asegúrate de ejecutar esto con las variables de entorno cargadas.");
    process.exit(1);
}

const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function migrate() {
    const client = await pool.connect();
    try {
        console.log("🚀 Iniciando migración a esquema relacional...");

        await client.query('BEGIN');

        // 1. BACKUP
        console.log("📦 Creando respaldo de tabla antigua...");
        await client.query('CREATE TABLE IF NOT EXISTS app_data_backup AS TABLE app_data');

        // 2. CREAR NUEVAS TABLAS
        console.log("🏗️ Creando nueva estructura de tablas...");

        // Tabla CLUBS
        await client.query(`
            CREATE TABLE IF NOT EXISTS clubs (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                slug VARCHAR(50) UNIQUE NOT NULL,
                name VARCHAR(100) NOT NULL,
                logo_url TEXT,
                slogan TEXT,
                primary_color VARCHAR(7) DEFAULT '#00ff88',
                secondary_color VARCHAR(7) DEFAULT '#1a1a1a',
                admin_password TEXT,
                config JSONB DEFAULT '{}',
                created_at TIMESTAMP DEFAULT NOW()
            );
        `);

        // Tabla PLAYERS
        await client.query(`
            CREATE TABLE IF NOT EXISTS players (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
                name VARCHAR(100) NOT NULL,
                dorsal INTEGER,
                position VARCHAR(10),
                image_url TEXT,
                goals INTEGER DEFAULT 0,
                assists INTEGER DEFAULT 0,
                clean_sheets INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT NOW()
            );
        `);

        // Tabla MATCHES
        await client.query(`
            CREATE TABLE IF NOT EXISTS matches (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
                opponent VARCHAR(100) NOT NULL,
                my_score INTEGER NOT NULL,
                opponent_score INTEGER NOT NULL,
                date DATE DEFAULT CURRENT_DATE,
                status VARCHAR(10),
                competition VARCHAR(50),
                lineup JSONB,
                stats_log JSONB,
                created_at TIMESTAMP DEFAULT NOW()
            );
        `);

        // Tabla TACTICS
        await client.query(`
            CREATE TABLE IF NOT EXISTS tactics (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
                name VARCHAR(100) NOT NULL,
                formation VARCHAR(20),
                tokens JSONB,
                created_at TIMESTAMP DEFAULT NOW()
            );
        `);

        // 3. MIGRAR DATOS
        console.log("🔄 Migrando datos existentes...");

        // Leer datos antiguos
        const res = await client.query('SELECT * FROM app_data');
        console.log(`📊 Encontrados ${res.rows.length} equipos para migrar.`);

        for (const row of res.rows) {
            const slug = row.team_slug;
            const content = row.content || {};
            const password = row.admin_password;

            console.log(`   ➡ Procesando equipo: ${slug}`);

            // A. Insertar Club
            // Extraer branding si existe, o usar defaults
            const branding = content.branding && content.branding.main ? content.branding.main : {};
            const clubName = branding.name || content.appName || slug; // Fallbacks
            const logo = branding.logo || '';
            const slogan = branding.slogan || '';

            // Insertar y obtener ID
            const clubRes = await client.query(`
                INSERT INTO clubs (slug, name, logo_url, slogan, admin_password, config)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id;
            `, [slug, clubName, logo, slogan, password, JSON.stringify(content.liveStream || {})]);

            const clubId = clubRes.rows[0].id;
            console.log(`      ✅ Club creado con ID: ${clubId}`);

            // B. Migrar Jugadores (Squad)
            // content.squad suele ser { main: [], CDSports: [] }. 
            // Asumimos que 'main' es el squad principal del equipo actual.
            const squad = (content.squad && content.squad.main) ? content.squad.main : [];
            const profiles = content.profiles || {};
            const stats = content.stats || {}; // { "Nombre": { g: 1, a: 0 } }

            let playerCount = 0;
            for (const p of squad) {
                if (!p.name) continue;

                // Buscar stats y profile
                const pStats = stats[p.name] || stats[p.id] || { g: 0, a: 0, cs: 0 };
                const pProf = profiles[p.name] || {};
                const img = pProf.photo || '';

                await client.query(`
                    INSERT INTO players (club_id, name, dorsal, position, image_url, goals, assists, clean_sheets)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                `, [clubId, p.name, parseInt(p.number) || 0, p.pos, img, pStats.g || 0, pStats.a || 0, pStats.cs || 0]);
                playerCount++;
            }
            console.log(`      ✅ Migrados ${playerCount} jugadores.`);

            // C. Migrar Partidos (Matches)
            const matches = content.matches || [];
            let matchCount = 0;
            for (const m of matches) {
                await client.query(`
                    INSERT INTO matches (club_id, opponent, my_score, opponent_score, date, status, competition, lineup, stats_log)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                `, [
                    clubId,
                    m.opponent || 'Desconocido',
                    parseInt(m.myScore) || 0,
                    parseInt(m.opponentScore) || 0,
                    m.date || new Date(),
                    m.status || 'draw',
                    'Liga', // Default competition
                    JSON.stringify(m.lineup || []),
                    JSON.stringify(m.playerStats || {})
                ]);
                matchCount++;
            }
            console.log(`      ✅ Migrados ${matchCount} partidos.`);

            // D. Migrar Tácticas
            // content.tactics es { main: [{tokens...}] } o similar
            // A veces es un array directo en 'tacticsLib'
            const tacticsLib = content.tacticsLib || [];
            // También revisar tactics.main si hay una activa
            let tacticCount = 0;

            // Migrar librería guardada
            for (const t of tacticsLib) {
                await client.query(`
                    INSERT INTO tactics (club_id, name, formation, tokens)
                    VALUES ($1, $2, $3, $4)
                `, [clubId, t.name || 'Sin nombre', t.formation || '4-3-3', JSON.stringify(t.tokens || [])]);
                tacticCount++;
            }
            console.log(`      ✅ Migradas ${tacticCount} tácticas.`);

        }

        await client.query('COMMIT');
        console.log("🏁 MIGRACIÓN COMPLETADA EXITOSAMENTE.");

    } catch (e) {
        await client.query('ROLLBACK');
        console.error("❌ Error fatal durante migración:", e);
    } finally {
        client.release();
        await pool.end();
    }
}

migrate();
