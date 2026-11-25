const express = require("express");
const router = express.Router();
const evaluationController = require("../controllers/evaluationController");
const { authenticate, authorize } = require("../middleware/auth");

const EVALUATOR_ROLES = [
    "INDUSTRY_SUPERVISOR",
    "FACULTY_SUPERVISOR",
    "INTERNSHIP_COORDINATOR",
    "HOD",
    "DEAN",
    "ADMIN"
];

router.get("/rubrics", authenticate, evaluationController.getRubrics);
router.post("/", authenticate, authorize(...EVALUATOR_ROLES), evaluationController.submitEvaluation);
router.get("/faculty", authenticate, authorize("FACULTY_SUPERVISOR", "INTERNSHIP_COORDINATOR", "HOD", "DEAN", "ADMIN"), evaluationController.getFacultyEvaluations);
router.get("/agreement/:agreementId", authenticate, evaluationController.getAgreementEvaluations);
router.get("/my", authenticate, authorize("STUDENT"), evaluationController.getMyEvaluations);

module.exports = router;
