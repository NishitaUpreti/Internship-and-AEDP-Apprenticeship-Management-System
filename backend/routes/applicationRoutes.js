const express = require("express");
const router = express.Router();
const applicationController = require("../controllers/applicationController");
const { authenticate, authorize } = require("../middleware/auth");

// Student operations
router.post("/", authenticate, authorize("STUDENT"), applicationController.applyForOpportunity);
router.get("/my", authenticate, authorize("STUDENT"), applicationController.getStudentApplications);
router.get("/:id/offer", authenticate, applicationController.getApplicationOffer);
router.post("/:id/accept-offer", authenticate, authorize("STUDENT"), applicationController.acceptOffer);
router.post("/:id/decline-offer", authenticate, authorize("STUDENT"), applicationController.declineOffer);
router.post("/:id/withdraw", authenticate, authorize("STUDENT"), applicationController.withdrawApplication);

// Employer / Coordinator / Admin operations
router.get(
    "/opportunity/:opportunityId",
    authenticate,
    authorize("EMPLOYER_ADMIN", "ADMIN", "INTERNSHIP_COORDINATOR"),
    applicationController.getOpportunityApplicants
);
router.patch(
    "/:id/status",
    authenticate,
    authorize("EMPLOYER_ADMIN", "ADMIN", "INTERNSHIP_COORDINATOR"),
    applicationController.updateApplicationStatus
);

module.exports = router;
