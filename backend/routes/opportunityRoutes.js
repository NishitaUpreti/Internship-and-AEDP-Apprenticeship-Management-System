const express = require("express");
const router = express.Router();
const opportunityController = require("../controllers/opportunityController");
const { authenticate, authorize } = require("../middleware/auth");
const { verifyToken } = require("../utils/jwt");
const User = require("../models/User");

// Optional authentication middleware for public endpoints that can be enhanced with user context
async function optionalAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith("Bearer ")) {
            const token = authHeader.split(" ")[1];
            if (token) {
                const decoded = verifyToken(token);
                const user = await User.findById(decoded.id);
                if (user && user.isActive) {
                    req.user = user;
                }
            }
        }
    } catch {
        // Ignore invalid token on optional endpoints
    }
    next();
}

// Public or enhanced browsing
router.get("/", optionalAuth, opportunityController.getOpportunities);
router.get("/stats", authenticate, authorize("ADMIN", "INTERNSHIP_COORDINATOR", "HOD", "DEAN", "EMPLOYER_ADMIN"), opportunityController.getOpportunityStats);
router.get("/employer/my", authenticate, authorize("EMPLOYER_ADMIN", "ADMIN"), opportunityController.getEmployerOpportunities);
router.get("/:id", optionalAuth, opportunityController.getOpportunityById);

// Employer / Admin management
router.post("/", authenticate, authorize("EMPLOYER_ADMIN", "ADMIN"), opportunityController.createOpportunity);
router.put("/:id", authenticate, authorize("EMPLOYER_ADMIN", "ADMIN"), opportunityController.updateOpportunity);
router.delete("/:id", authenticate, authorize("EMPLOYER_ADMIN", "ADMIN"), opportunityController.deleteOpportunity);

module.exports = router;
