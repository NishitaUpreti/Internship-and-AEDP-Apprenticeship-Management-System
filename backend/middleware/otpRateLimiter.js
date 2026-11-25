/**
 * Dedicated Rate Limiter for OTP Sending and Verification
 * Enforces per-IP and per-Identifier (registrationNumber/email) rate limiting to protect against spamming and brute-force attacks.
 */

const otpRequestStore = new Map();

function otpRateLimiter(options = {}) {
    const windowMs = options.windowMs || 10 * 60 * 1000; // 10 minutes default
    const maxRequests = options.maxRequests || 5;        // 5 requests default
    const message = options.message || "Too many OTP requests. Please wait before trying again.";

    return function (req, res, next) {
        // Allow rate-limit bypass strictly in automated test environment with test secret
        if (process.env.NODE_ENV === "test" && req.headers["x-bypass-rate-limit"] === "test-secret") {
            return next();
        }

        const ip = req.ip || req.connection.remoteAddress || "127.0.0.1";
        const identifier = (req.body && (req.body.registrationNumber || req.body.email))
            ? String(req.body.registrationNumber || req.body.email).toLowerCase().trim()
            : (req.params && req.params.registrationNumber ? String(req.params.registrationNumber).trim() : "");
        const key = `${ip}:${identifier}:${req.baseUrl || req.path}`;
        const now = Date.now();

        let record = otpRequestStore.get(key);

        if (!record || now > record.resetTime) {
            record = {
                count: 1,
                resetTime: now + windowMs
            };
            otpRequestStore.set(key, record);
            return next();
        }

        record.count++;

        if (record.count > maxRequests) {
            const retryAfter = Math.ceil((record.resetTime - now) / 1000);
            res.setHeader("Retry-After", retryAfter);
            return res.status(429).json({
                success: false,
                message,
                retryAfterSeconds: retryAfter
            });
        }

        next();
    };
}

function resetOtpRateLimits() {
    otpRequestStore.clear();
}

module.exports = {
    otpRateLimiter,
    resetOtpRateLimits
};
