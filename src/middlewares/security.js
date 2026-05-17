const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
const hpp = require('hpp');
const express = require('express');

function setupSecurity(app) {
    // Trust proxy if needed
    app.set('trust proxy', 1);

    // Disable fingerprint
    app.disable('x-powered-by');

    // Body parsers limitations (prevent DOS)
    app.use(express.urlencoded({ extended: true, limit: '200kb' }));
    app.use(express.json({ limit: '200kb' }));

    // HPP
    app.use(hpp());

    // Helmet with custom CSP for inline scripts/styles
    app.use(
        helmet({
            crossOriginEmbedderPolicy: false,
            contentSecurityPolicy: {
                useDefaults: true,
                directives: {
                    defaultSrc: ["'self'"],
                    baseUri: ["'self'"],
                    objectSrc: ["'none'"],
                    frameAncestors: ["'self'"],
                    imgSrc: ["'self'", "data:", "https:"],
                    fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
                    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
                    "script-src": ["'self'", "'unsafe-inline'"],
                    "script-src-attr": ["'self'", "'unsafe-inline'"],
                    "connect-src": ["'self'"],
                    frameSrc: ["'self'", "https://us02web.zoom.us"],
                    // upgradeInsecureRequests: null, // Aktif di production (HTTPS)
                },
            },
            referrerPolicy: { policy: 'no-referrer' },
        })
    );

    // Global Rate Limiter
    const globalLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 600,
        standardHeaders: true,
        legacyHeaders: false,
    });
    app.use(globalLimiter);
}

// Login limiters exported for specific route usage
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
});

const loginSlowdown = slowDown({
    windowMs: 15 * 60 * 1000,
    delayAfter: 5,
    delayMs: () => 500,
});

module.exports = {
    setupSecurity,
    loginLimiter,
    loginSlowdown
};
