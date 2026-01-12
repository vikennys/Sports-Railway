import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || process.env.SUPER_ADMIN_PASSWORD || 'dev-secret-change-in-prod';
const MASTER_PASSWORD = process.env.SUPER_ADMIN_PASSWORD;

// Validate request errors
export const validate = (validationResult) => (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    next();
};

// Require Club Admin
export const requireAdmin = (pool, getClubId) => async (req, res, next) => {
    const slug = req.params.slug || req.body.slug || req.query.slug;
    const adminPass = req.headers['x-admin-password'] || req.body.adminPassword;

    if (!slug || !adminPass) {
        return res.status(401).json({ error: 'Autorización requerida' });
    }

    try {
        const result = await pool.query('SELECT admin_password FROM clubs WHERE slug = $1', [slug]);
        if (result.rows.length > 0 && result.rows[0].admin_password === adminPass) {
            return next();
        }
        res.status(403).json({ error: 'No autorizado para este equipo' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

// Require Super Admin (JWT or Password)
export const requireSuperAdmin = (req, res, next) => {
    const saToken = req.headers['x-sa-token'];
    const adminPass = req.headers['x-admin-password'];

    // 1. Direct password check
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
            if (err.name === 'TokenExpiredError') {
                return res.status(401).json({ error: 'Token expirado. Inicia sesión de nuevo.' });
            }
            console.error('JWT verification failed:', err.message);
        }
    }

    return res.status(403).json({ error: 'Super Admin access required' });
};

export default { validate, requireAdmin, requireSuperAdmin };
