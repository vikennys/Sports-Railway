import rateLimit from 'express-rate-limit';

// Auth endpoints (login, signup)
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // 10 attempts per window
    message: { error: 'Demasiados intentos de login. Intenta de nuevo en 15 minutos.' },
    standardHeaders: true,
    legacyHeaders: false
});

// Password reset/change
export const passwordResetLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // 5 attempts per hour
    message: { error: 'Demasiados intentos. Intenta de nuevo en 1 hora.' }
});

// General API
export const apiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 100, // 100 requests per minute
    message: { error: 'Demasiadas solicitudes. Espera un momento.' }
});

export default { authLimiter, passwordResetLimiter, apiLimiter };
