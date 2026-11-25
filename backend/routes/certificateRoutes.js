const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/auth");
const {
    getCertificateEligibility,
    issueCertificate,
    getMyCertificates,
    getAllCertificates,
    getCertificateStats,
    downloadCertificate,
    verifyCertificatePublic
} = require("../controllers/certificateController");

const User = require("../models/User");
const { verifyToken } = require("../utils/jwt");

/**
 * Optional Authentication: Attaches req.user if a valid token is provided,
 * while allowing public access when no token is present.
 */
async function optionalAuthenticate(req, res, next) {
    try {
        let token = null;
        if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
            token = req.headers.authorization.split(" ")[1];
        } else if (req.query.token) {
            token = req.query.token;
        }
        if (token) {
            const decoded = verifyToken(token);
            if (decoded?.id) {
                const user = await User.findById(decoded.id);
                if (user && user.isActive) {
                    req.user = user;
                }
            }
        }
    } catch {}
    next();
}

/**
 * Public Verification Endpoint (No login required)
 */
router.get("/verify/:certificateNumber", verifyCertificatePublic);

/**
 * Public / Protected Download Endpoint
 * Allows public QR code scanners to download, while strictly forbidding
 * authenticated students from accessing certificates belonging to other students.
 */
router.get("/:certificateNumber/download", optionalAuthenticate, downloadCertificate);

/**
 * Protected Certificate Endpoints
 */
router.use(authenticate);

// Student access to own certificates
router.get("/my-certificates", getMyCertificates);

// Eligibility evaluation
router.get(
    "/eligibility",
    authorize("ADMIN", "INTERNSHIP_COORDINATOR", "HOD", "DEAN", "STUDENT"),
    getCertificateEligibility
);

// Certificate issuance (Admin and Coordinator only)
router.post(
    "/issue",
    authorize("ADMIN", "INTERNSHIP_COORDINATOR"),
    issueCertificate
);

// All issued certificates directory
router.get(
    "/all",
    authorize("ADMIN", "INTERNSHIP_COORDINATOR", "HOD", "DEAN"),
    getAllCertificates
);

// Aggregate certificate stats
router.get(
    "/stats",
    authorize("ADMIN", "INTERNSHIP_COORDINATOR", "HOD", "DEAN"),
    getCertificateStats
);


module.exports = router;
