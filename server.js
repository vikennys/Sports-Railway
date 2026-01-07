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
app.use(express.json({ limit: '50mb' })); // Aumentar límite para imágenes Base64
app.use(express.static(__dirname)); // Servir archivos estáticos desde la raíz

// Configuración de PostgreSQL con Railway
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Inicializar tabla si no existe
async function initDB() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS app_data (
                id INTEGER PRIMARY KEY,
                content JSONB NOT NULL
            )
        `);
        console.log('✅ Tabla app_data verificada/creada');
    } catch (error) {
        console.error('❌ Error inicializando DB:', error.message);
    }
}

// GET /api/data - Leer datos
app.get('/api/data', async (req, res) => {
    try {
        const result = await pool.query('SELECT content FROM app_data WHERE id = 1');

        if (result.rows.length > 0) {
            res.json(result.rows[0].content);
        } else {
            res.json(null);
        }
    } catch (error) {
        console.error('❌ Error GET /api/data:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// POST /api/data - Guardar datos
app.post('/api/data', async (req, res) => {
    try {
        const data = req.body;
        const jsonData = JSON.stringify(data);

        // Upsert: Insertar o actualizar
        const result = await pool.query(`
            INSERT INTO app_data (id, content) 
            VALUES (1, $1::jsonb)
            ON CONFLICT (id) 
            DO UPDATE SET content = $1::jsonb
        `, [jsonData]);

        console.log('💾 Datos guardados correctamente');
        res.json({ message: 'Success', saved: true });
    } catch (error) {
        console.error('❌ Error POST /api/data:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Ruta principal - Servir index.html
app.get('/', (req, res) => {
    res.sendFile(join(__dirname, 'index.html'));
});

// Iniciar servidor
app.listen(PORT, async () => {
    console.log(`🚀 Servidor corriendo en puerto ${PORT}`);
    await initDB();
});
