const mongoose = require("mongoose");
const Resume = require("../models/Resume");
const Application = require("../models/Application");
const Opportunity = require("../models/Opportunity");
const Employer = require("../models/Employer");

const ALLOWED_MIME_TYPES = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * POST /api/resumes/upload
 * Authenticated STUDENT uploads a resume for their own application.
 * Expects JSON: { fileData (base64), fileName, mimeType, sizeBytes, applicationId }
 */
async function uploadResume(req, res) {
    try {
        const { fileData, fileName, mimeType, sizeBytes, applicationId } = req.body;

        // — Field presence checks —
        if (!fileData || !fileName || !mimeType || !sizeBytes || !applicationId) {
            return res.status(400).json({
                success: false,
                message: "Missing required fields: fileData, fileName, mimeType, sizeBytes, applicationId."
            });
        }

        // — MIME type validation —
        if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
            return res.status(400).json({
                success: false,
                message: `Invalid file type '${mimeType}'. Only PDF, DOC, and DOCX files are allowed.`
            });
        }

        // — Size validation —
        if (Number(sizeBytes) > MAX_SIZE_BYTES) {
            return res.status(400).json({
                success: false,
                message: `File too large. Maximum allowed size is 5 MB (${MAX_SIZE_BYTES} bytes), received ${sizeBytes} bytes.`
            });
        }

        // — applicationId validity —
        if (!mongoose.Types.ObjectId.isValid(applicationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid applicationId."
            });
        }

        // — Application ownership check —
        const application = await Application.findById(applicationId);
        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found."
            });
        }

        if (application.studentId.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You can only upload a resume for your own application."
            });
        }

        // — Decode base64 to Buffer —
        let dataBuffer;
        try {
            dataBuffer = Buffer.from(fileData, "base64");
        } catch (decodeErr) {
            return res.status(400).json({
                success: false,
                message: "Invalid base64 file data."
            });
        }

        // — Create / replace Resume document —
        // If the application already has a resume, delete the old one
        if (application.resumeId) {
            await Resume.findByIdAndDelete(application.resumeId);
        }

        const resume = new Resume({
            studentId: req.user._id,
            applicationId: application._id,
            originalName: fileName,
            mimeType,
            sizeBytes: Number(sizeBytes),
            data: dataBuffer
        });

        await resume.save();

        // — Update Application —
        application.resumeId = resume._id;
        application.resumeFileName = fileName;
        await application.save();

        return res.status(201).json({
            success: true,
            resumeId: resume._id,
            fileName: resume.originalName,
            sizeBytes: resume.sizeBytes
        });
    } catch (err) {
        console.error("uploadResume error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while uploading resume.",
            error: err.message
        });
    }
}

/**
 * Shared access check: returns the resume if the requester is authorised to access it,
 * otherwise sends the appropriate error response and returns null.
 */
async function resolveResumeAccess(req, res) {
    const { resumeId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
        res.status(400).json({ success: false, message: "Invalid resumeId." });
        return null;
    }

    const resume = await Resume.findById(resumeId);
    if (!resume) {
        res.status(404).json({ success: false, message: "Resume not found." });
        return null;
    }

    const role = req.user.role;

    // ADMIN / INTERNSHIP_COORDINATOR: full access
    if (role === "ADMIN" || role === "INTERNSHIP_COORDINATOR") {
        return resume;
    }

    // STUDENT: must own the resume
    if (role === "STUDENT") {
        if (resume.studentId.toString() !== req.user._id.toString()) {
            res.status(403).json({
                success: false,
                message: "Forbidden: You can only access your own resume."
            });
            return null;
        }
        return resume;
    }

    // EMPLOYER_ADMIN: must own the opportunity the application is for
    if (role === "EMPLOYER_ADMIN") {
        if (!resume.applicationId) {
            res.status(403).json({
                success: false,
                message: "Forbidden: Resume is not linked to any application."
            });
            return null;
        }

        const application = await Application.findById(resume.applicationId).lean();
        if (!application) {
            res.status(403).json({ success: false, message: "Forbidden: Linked application not found." });
            return null;
        }

        const opportunity = await Opportunity.findById(application.opportunityId).lean();
        if (!opportunity) {
            res.status(403).json({ success: false, message: "Forbidden: Linked opportunity not found." });
            return null;
        }

        // Look up the Employer record for this user (primaryAdminId is the User ref)
        const employer = await Employer.findOne({ primaryAdminId: req.user._id }).lean();
        if (!employer || opportunity.employerId.toString() !== employer._id.toString()) {
            res.status(403).json({
                success: false,
                message: "Forbidden: You can only access resumes for applicants to your own opportunities."
            });
            return null;
        }

        return resume;
    }

    // Any other role: deny
    res.status(403).json({ success: false, message: "Forbidden: Access denied." });
    return null;
}

/**
 * GET /api/resumes/:resumeId
 * Streams the resume file to the authorised requester.
 */
async function downloadResume(req, res) {
    try {
        const resume = await resolveResumeAccess(req, res);
        if (!resume) return; // response already sent

        res.set("Content-Type", resume.mimeType);
        res.set(
            "Content-Disposition",
            `attachment; filename="${encodeURIComponent(resume.originalName)}"`
        );
        res.set("Content-Length", resume.sizeBytes);

        return res.send(resume.data);
    } catch (err) {
        console.error("downloadResume error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while downloading resume.",
            error: err.message
        });
    }
}

/**
 * GET /api/resumes/:resumeId/meta
 * Returns metadata only (no binary data).
 */
async function getResumeMeta(req, res) {
    try {
        const resume = await resolveResumeAccess(req, res);
        if (!resume) return;

        return res.status(200).json({
            success: true,
            resumeId: resume._id,
            fileName: resume.originalName,
            mimeType: resume.mimeType,
            sizeBytes: resume.sizeBytes,
            uploadedAt: resume.uploadedAt
        });
    } catch (err) {
        console.error("getResumeMeta error:", err);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching resume metadata.",
            error: err.message
        });
    }
}

module.exports = { uploadResume, downloadResume, getResumeMeta };
