const express = require("express");
const router = express.Router();
const { authenticate, authorize } = require("../middleware/auth");
const { uploadResume, downloadResume, getResumeMeta } = require("../controllers/resumeController");

// POST /api/resumes/upload — STUDENT only
router.post("/upload", authenticate, authorize("STUDENT"), uploadResume);

// GET /api/resumes/:resumeId/meta — authenticated (meta must be before :resumeId to avoid collision)
router.get("/:resumeId/meta", authenticate, getResumeMeta);

// GET /api/resumes/:resumeId — authenticated (download)
router.get("/:resumeId", authenticate, downloadResume);

module.exports = router;
