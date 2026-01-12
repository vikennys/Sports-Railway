import { body, param } from 'express-validator';

// Auth validation rules
export const authValidation = {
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

// Player/Squad validation rules
export const playerValidation = {
    create: [
        body('name').trim().notEmpty().withMessage('Nombre requerido').escape(),
        body('dorsal').optional().isInt({ min: 1, max: 99 }).withMessage('Dorsal: 1-99'),
        body('position').optional().trim().escape()
    ]
};

// Match validation rules
export const matchValidation = {
    create: [
        body('opponent').trim().notEmpty().withMessage('Rival requerido').escape(),
        body('myScore').isInt({ min: 0 }).withMessage('Goles propios requerido'),
        body('opponentScore').isInt({ min: 0 }).withMessage('Goles rival requerido')
    ]
};

export default { authValidation, playerValidation, matchValidation };
