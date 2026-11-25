const express = require("express");
const router = express.Router();
const institutionalController = require("../controllers/institutionalController");
const { authenticate, authorize } = require("../middleware/auth");

const ALL_INSTITUTIONAL_ROLES = ["ADMIN", "DEAN", "HOD", "INTERNSHIP_COORDINATOR"];

// 1. User Directory & Account Governance
router.get("/users", authenticate, authorize(...ALL_INSTITUTIONAL_ROLES), institutionalController.getUsers);
router.patch("/users/:id/status", authenticate, authorize("ADMIN"), institutionalController.toggleUserStatus);

// 2. Employer Directory & Verification
router.get("/employers", authenticate, authorize(...ALL_INSTITUTIONAL_ROLES), institutionalController.getEmployers);
router.patch("/employers/:id/verify", authenticate, authorize("ADMIN", "INTERNSHIP_COORDINATOR"), institutionalController.verifyEmployer);

// 3. Placements & Tripartite Agreement Oversight
router.get("/placements", authenticate, authorize(...ALL_INSTITUTIONAL_ROLES), institutionalController.getPlacements);
router.patch("/agreements/:id/assign-supervisor", authenticate, authorize("INTERNSHIP_COORDINATOR", "HOD", "ADMIN"), institutionalController.assignFacultySupervisor);

// 4. Faculty Supervisor Activity & Workload
router.get("/faculty", authenticate, authorize(...ALL_INSTITUTIONAL_ROLES), institutionalController.getFacultyWorkload);

// 5. Institutional Analytics & Departmental Performance
router.get("/analytics", authenticate, authorize(...ALL_INSTITUTIONAL_ROLES), institutionalController.getInstitutionalAnalytics);

// 6. System Audit Logs
router.get("/audits", authenticate, authorize("ADMIN", "DEAN"), institutionalController.getAuditLogs);

// 7. Accreditation & NEP Compliance Reports
router.get("/reports", authenticate, authorize(...ALL_INSTITUTIONAL_ROLES), institutionalController.getReports);

// 8. Institutional Settings
router.get("/settings", authenticate, authorize(...ALL_INSTITUTIONAL_ROLES), institutionalController.getSettings);
router.patch("/settings", authenticate, authorize("ADMIN"), institutionalController.updateSettings);

module.exports = router;
