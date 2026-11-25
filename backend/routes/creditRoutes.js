const express = require("express");
const router = express.Router();
const creditController = require("../controllers/creditController");
const { authenticate, authorize } = require("../middleware/auth");

const FACULTY_DECISION_ROLES = [
    "FACULTY_SUPERVISOR",
    "INTERNSHIP_COORDINATOR",
    "HOD",
    "DEAN",
    "ADMIN"
];

router.get("/mappings",   authenticate, creditController.getCreditMappings);
router.get("/pending",    authenticate, authorize(...FACULTY_DECISION_ROLES), creditController.getPendingCreditApprovals);
router.get("/all",        authenticate, authorize(...FACULTY_DECISION_ROLES), creditController.getAllCreditApprovals);
router.get("/calculate/:agreementId", authenticate, creditController.calculateEligibleCredits);
router.post("/request",   authenticate, creditController.requestCreditApproval);
router.patch("/:id/decision", authenticate, authorize(...FACULTY_DECISION_ROLES), creditController.decideCreditApproval);
router.get("/my",         authenticate, authorize("STUDENT"), creditController.getMyCredits);

module.exports = router;
