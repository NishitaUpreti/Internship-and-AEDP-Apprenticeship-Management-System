const express = require("express");
const router = express.Router();
const accessRequestController = require("../controllers/accessRequestController");
const { otpRateLimiter } = require("../middleware/otpRateLimiter");

// Public endpoints to submit access requests
router.post(
    "/employer",
    otpRateLimiter({ maxRequests: 10, windowMs: 15 * 60 * 1000 }),
    accessRequestController.submitEmployerRequest
);

router.post(
    "/staff",
    otpRateLimiter({ maxRequests: 10, windowMs: 15 * 60 * 1000 }),
    accessRequestController.submitStaffRequest
);

module.exports = router;
