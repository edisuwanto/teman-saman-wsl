const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/env');
const { getPool } = require('../db/pool');
const { page } = require('../ui/ui');

function signToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
}

function getUserFromReq(req) {
    const token = req.cookies.token || (req.headers.authorization || '').replace('Bearer ', '');
    if (!token) return null;
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch {
        return null;
    }
}

function authRequired(req, res, next) {
    const u = getUserFromReq(req);
    if (!u) return res.redirect('/login');
    req.user = u;
    next();
}

function requireRoles(...roles) {
    return async (req, res, next) => {
        try {
            const pool = getPool();
            const [[u]] = await pool.query(
                `SELECT u.id, r.name as role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`,
                [req.user.id]
            );

            if (!u) return res.status(401).send('Unauthorized');

            if (!roles.includes(u.role)) {
                return res.status(403).send(page(
                    'Akses Ditolak',
                    `<div class="card">Anda tidak memiliki izin untuk mengakses fitur ini</div>`,
                    req.user
                ));
            }
            next();
        } catch (e) {
            console.error(e);
            res.status(500).send('Internal Server Error');
        }
    };
}

function forbidRoles(...roles) {
    return async (req, res, next) => {
        try {
            const pool = getPool();
            const [[u]] = await pool.query(
                `SELECT u.id, r.name as role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`,
                [req.user.id]
            );

            if (!u) return res.status(401).send('Unauthorized');

            if (roles.includes(u.role)) {
                return res.status(403).send(page(
                    'Akses Ditolak',
                    `<div class="card">Fitur ini tidak tersedia untuk role Anda.</div>`,
                    req.user
                ));
            }
            next();
        } catch (e) {
            console.error(e);
            res.status(500).send('Internal Server Error');
        }
    };
}

module.exports = {
    signToken,
    getUserFromReq,
    authRequired,
    requireRoles,
    forbidRoles
};
