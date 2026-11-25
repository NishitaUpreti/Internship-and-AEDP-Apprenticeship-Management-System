const jwt = require("jsonwebtoken");

const DEFAULT_SECRET = "internship_aedp_jwt_super_secret_key_2026_secure";

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("FATAL CONFIGURATION ERROR: JWT_SECRET environment variable must be set in production mode. Fallback secrets are prohibited.");
        }
        return DEFAULT_SECRET;
    }
    return secret;
}

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

/**
 * Generate a signed JWT token for an authenticated user
 * @param {Object} user - User document or user object
 * @returns {String} JWT token
 */
function generateToken(user) {
    const payload = {
        id: user._id || user.id,
        email: user.email,
        role: user.role,
        userType: user.userType
    };

    return jwt.sign(payload, getJwtSecret(), {
        expiresIn: process.env.JWT_EXPIRES_IN || JWT_EXPIRES_IN
    });
}

/**
 * Verify a JWT token
 * @param {String} token
 * @returns {Object} Decoded payload
 */
function verifyToken(token) {
    return jwt.verify(token, getJwtSecret());
}

module.exports = {
    generateToken,
    verifyToken
};
