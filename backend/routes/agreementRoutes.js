const express = require("express");
const router = express.Router();
const agreementController = require("../controllers/agreementController");
const { authenticate, authorize } = require("../middleware/auth");

const AGREEMENT_CREATOR_ROLES = [
    "EMPLOYER_ADMIN",
    "INTERNSHIP_COORDINATOR",
    "FACULTY_SUPERVISOR",
    "HOD",
    "DEAN",
    "ADMIN"
];

router.post("/", authenticate, authorize(...AGREEMENT_CREATOR_ROLES), agreementController.createAgreement);
router.get("/my", authenticate, agreementController.getMyAgreements);
router.get("/:id", authenticate, agreementController.getAgreementById);
router.post("/:id/sign", authenticate, agreementController.signAgreement);

module.exports = router;
