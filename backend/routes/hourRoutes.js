const express = require("express");
const router = express.Router();
const hourController = require("../controllers/hourController");
const { authenticate, authorize } = require("../middleware/auth");

const SUPERVISORY_ROLES = [
    "FACULTY_SUPERVISOR",
    "INDUSTRY_SUPERVISOR",
    "INTERNSHIP_COORDINATOR",
    "HOD",
    "DEAN",
    "ADMIN"
];

// Student hour log routes
router.post("/", authenticate, authorize("STUDENT"), hourController.submitHourLog);
router.get("/my", authenticate, authorize("STUDENT"), hourController.getMyHourLogs);
router.put("/:id", authenticate, authorize("STUDENT"), hourController.updateHourLog);

// Supervisor verification routes
router.get("/pending", authenticate, authorize(...SUPERVISORY_ROLES), hourController.getPendingHourLogs);
router.post("/:id/verify", authenticate, authorize(...SUPERVISORY_ROLES), hourController.verifyHourLog);

module.exports = router;
