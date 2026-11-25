const mongoose = require("mongoose");
const HourLog = require("../models/HourLog");
const HourVerification = require("../models/HourVerification");
const Agreement = require("../models/Agreement");
const AuditEntry = require("../models/AuditEntry");

/**
 * POST /api/hours
 * Student submits a work-hour log for an active agreement
 */
async function submitHourLog(req, res) {
    try {
        const { agreementId, date, hours, description } = req.body;

        if (!agreementId || !date || hours === undefined) {
            return res.status(400).json({
                success: false,
                message: "Agreement ID, date, and hours are required."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(agreementId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agreement ID format."
            });
        }

        const numHours = Number(hours);
        if (isNaN(numHours) || numHours <= 0 || numHours > 24) {
            return res.status(400).json({
                success: false,
                message: "Hours must be a number greater than 0 and at most 24."
            });
        }

        const logDate = new Date(date);
        if (isNaN(logDate.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Invalid date format."
            });
        }

        if (logDate > new Date()) {
            return res.status(400).json({
                success: false,
                message: "Cannot log work hours for a future date."
            });
        }

        // Validate Agreement exists and belongs to student
        const agreement = await Agreement.findById(agreementId);
        if (!agreement) {
            return res.status(404).json({
                success: false,
                message: "Agreement not found."
            });
        }

        if (agreement.studentId.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You can only submit hour logs for your own agreements."
            });
        }

        if (agreement.status !== "EXECUTED") {
            return res.status(400).json({
                success: false,
                message: `Cannot log hours for an agreement with status '${agreement.status}'. Work hours can only be logged against fully EXECUTED agreements.`
            });
        }

        const hourLog = await HourLog.create({
            studentId: req.user._id,
            agreementId: agreement._id,
            date: logDate,
            hours: numHours,
            description: description ? String(description).trim() : "",
            status: "SUBMITTED",
            submittedAt: new Date()
        });

        await AuditEntry.create({
            actorId: req.user._id,
            action: "HOUR_LOG_SUBMITTED",
            entityType: "HourLog",
            entityId: hourLog._id,
            details: {
                agreementId: agreement._id,
                studentId: req.user._id,
                hours: hourLog.hours,
                date: hourLog.date,
                isTest: hourLog.isTest || false
            },
            ipAddress: req.ip || req.connection?.remoteAddress
        });

        return res.status(201).json({
            success: true,
            message: "Hour log submitted successfully.",
            hourLog
        });
    } catch (error) {
        console.error("submitHourLog error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit hour log.",
            error: error.message
        });
    }
}

/**
 * GET /api/hours/my
 * Student retrieves their complete hour log history with aggregate metrics
 */
async function getMyHourLogs(req, res) {
    try {
        const hourLogs = await HourLog.find({ studentId: req.user._id })
            .populate({
                path: "agreementId",
                populate: [
                    { path: "employerId", select: "companyName name" },
                    { path: "facultySupervisorId", select: "name email" }
                ]
            })
            .sort({ date: -1 });

        const totalHours = hourLogs.reduce((acc, log) => acc + log.hours, 0);
        const verifiedHours = hourLogs
            .filter((log) => log.status === "VERIFIED" && !log.isTest)
            .reduce((acc, log) => acc + log.hours, 0);
        const pendingHours = hourLogs
            .filter((log) => log.status === "SUBMITTED")
            .reduce((acc, log) => acc + log.hours, 0);
        const rejectedHours = hourLogs
            .filter((log) => log.status === "REJECTED")
            .reduce((acc, log) => acc + log.hours, 0);

        // Fetch associated supervisor verification records for the student's hour logs
        const logIds = hourLogs.map((l) => l._id);
        const verifications = await HourVerification.find({ hourLogId: { $in: logIds } })
            .populate("supervisorId", "name role department")
            .sort({ verifiedAt: -1 });

        // Map the latest verification per hour log
        const verificationMap = new Map();
        for (const v of verifications) {
            const key = v.hourLogId.toString();
            if (!verificationMap.has(key)) {
                verificationMap.set(key, {
                    _id: v._id,
                    decision: v.decision,
                    remarks: v.remarks || "",
                    verifiedAt: v.verifiedAt,
                    supervisor: v.supervisorId
                        ? {
                              name: v.supervisorId.name,
                              role: v.supervisorId.role,
                              department: v.supervisorId.department || null
                          }
                        : null
                });
            }
        }

        const enrichedHourLogs = hourLogs.map((log) => {
            const obj = log.toObject();
            obj.verification = verificationMap.get(log._id.toString()) || null;
            return obj;
        });

        return res.status(200).json({
            success: true,
            count: enrichedHourLogs.length,
            stats: {
                totalHours,
                verifiedHours,
                pendingHours,
                rejectedHours
            },
            hourLogs: enrichedHourLogs
        });
    } catch (error) {
        console.error("getMyHourLogs error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve hour logs.",
            error: error.message
        });
    }
}

/**
 * GET /api/hours/pending
 * Supervisors and faculty review pending hour logs for assigned students
 */
async function getPendingHourLogs(req, res) {
    try {
        let agreementQuery = {};

        // If faculty supervisor, limit to agreements they supervise
        if (req.user.role === "FACULTY_SUPERVISOR") {
            agreementQuery.facultySupervisorId = req.user._id;
        }

        const agreements = await Agreement.find(agreementQuery).select("_id");
        const agreementIds = agreements.map((a) => a._id);

        const pendingLogs = await HourLog.find({
            agreementId: { $in: agreementIds },
            status: "SUBMITTED"
        })
            .populate("studentId", "name email studentId universityId department registrationNumber")
            .populate({
                path: "agreementId",
                populate: [
                    { path: "employerId", select: "organisationName companyName name" },
                    {
                        path: "offerId",
                        select: "opportunityId",
                        populate: { path: "opportunityId", select: "title type" }
                    }
                ]
            })
            .sort({ date: 1 });

        // Fetch previous verification history for pending logs
        const logIds = pendingLogs.map((l) => l._id);
        const verifications = await HourVerification.find({ hourLogId: { $in: logIds } })
            .populate("supervisorId", "name role department")
            .sort({ verifiedAt: 1 });

        // Group verifications by hourLogId
        const historyMap = new Map();
        for (const v of verifications) {
            const key = v.hourLogId.toString();
            if (!historyMap.has(key)) {
                historyMap.set(key, []);
            }
            historyMap.get(key).push({
                _id: v._id,
                decision: v.decision,
                remarks: v.remarks || "",
                verifiedAt: v.verifiedAt,
                supervisor: v.supervisorId
                    ? {
                          name: v.supervisorId.name,
                          role: v.supervisorId.role,
                          department: v.supervisorId.department || null
                      }
                    : null
            });
        }

        const enrichedPendingLogs = pendingLogs.map((log) => {
            const obj = log.toObject();
            const history = historyMap.get(log._id.toString()) || [];
            obj.verificationHistory = history;
            const rejections = history.filter((h) => h.decision === "REJECTED");
            obj.previousRejection = rejections.length > 0 ? rejections[rejections.length - 1] : null;
            obj.isResubmitted = rejections.length > 0;
            return obj;
        });

        return res.status(200).json({
            success: true,
            count: enrichedPendingLogs.length,
            pendingLogs: enrichedPendingLogs
        });
    } catch (error) {
        console.error("getPendingHourLogs error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve pending hour logs.",
            error: error.message
        });
    }
}

/**
 * POST /api/hours/:id/verify
 * Supervisor or faculty verifies or rejects an hour log with comments
 */
async function verifyHourLog(req, res) {
    try {
        const { id } = req.params;
        const { decision, remarks } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid hour log ID format."
            });
        }

        const normalizedDecision = String(decision).toUpperCase();
        if (!["APPROVED", "REJECTED"].includes(normalizedDecision)) {
            return res.status(400).json({
                success: false,
                message: "Decision must be either 'APPROVED' or 'REJECTED'."
            });
        }

        const trimmedRemarks = remarks ? String(remarks).trim() : "";
        if (normalizedDecision === "REJECTED" && !trimmedRemarks) {
            return res.status(400).json({
                success: false,
                message: "Rejection remarks are required to explain why the hour log was rejected."
            });
        }

        const hourLog = await HourLog.findById(id).populate("agreementId");
        if (!hourLog) {
            return res.status(404).json({
                success: false,
                message: "Hour log not found."
            });
        }

        // Prevent modification of already verified logs
        if (hourLog.status === "VERIFIED") {
            return res.status(400).json({
                success: false,
                message: "This hour log has already been verified and locked against tampering."
            });
        }

        // Authorization check: Must be supervisor, faculty, coordinator, or admin
        const isFaculty =
            hourLog.agreementId?.facultySupervisorId &&
            hourLog.agreementId.facultySupervisorId.toString() === req.user._id.toString();
        const isElevated = ["INTERNSHIP_COORDINATOR", "HOD", "DEAN", "ADMIN", "INDUSTRY_SUPERVISOR"].includes(req.user.role);

        if (!isFaculty && !isElevated) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You are not authorized to verify hour logs for this student."
            });
        }

        // Update HourLog
        hourLog.status = normalizedDecision === "APPROVED" ? "VERIFIED" : "REJECTED";
        await hourLog.save();

        // Create HourVerification entry
        const verification = await HourVerification.create({
            hourLogId: hourLog._id,
            supervisorId: req.user._id,
            decision: normalizedDecision,
            remarks: trimmedRemarks,
            verifiedAt: new Date()
        });

        // Record immutable audit entry
        await AuditEntry.create({
            actorId: req.user._id,
            action: `HOUR_LOG_${normalizedDecision}`,
            entityType: "HourLog",
            entityId: hourLog._id,
            details: {
                studentId: hourLog.studentId,
                hours: hourLog.hours,
                decision: normalizedDecision,
                remarks: trimmedRemarks
            }
        });

        return res.status(200).json({
            success: true,
            message: `Hour log successfully ${normalizedDecision === "APPROVED" ? "verified" : "rejected"}.`,
            hourLog,
            verification
        });
    } catch (error) {
        console.error("verifyHourLog error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to verify hour log.",
            error: error.message
        });
    }
}

/**
 * PUT /api/hours/:id
 * Student edits an unverified hour log
 */
async function updateHourLog(req, res) {
    try {
        const { id } = req.params;
        const { hours, date, description } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid hour log ID format."
            });
        }

        const hourLog = await HourLog.findById(id);
        if (!hourLog) {
            return res.status(404).json({
                success: false,
                message: "Hour log not found."
            });
        }

        if (hourLog.studentId.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You can only edit your own hour logs."
            });
        }

        if (hourLog.status === "VERIFIED") {
            return res.status(400).json({
                success: false,
                message: "Cannot edit an already verified hour log. Approved academic records are immutable."
            });
        }

        if (hours !== undefined) {
            const numHours = Number(hours);
            if (isNaN(numHours) || numHours <= 0 || numHours > 24) {
                return res.status(400).json({
                    success: false,
                    message: "Hours must be between 0 and 24."
                });
            }
            hourLog.hours = numHours;
        }

        if (date !== undefined) {
            const logDate = new Date(date);
            if (isNaN(logDate.getTime()) || logDate > new Date()) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid date or future date provided."
                });
            }
            hourLog.date = logDate;
        }

        if (description !== undefined) {
            hourLog.description = String(description).trim();
        }

        hourLog.status = "SUBMITTED";
        hourLog.submittedAt = new Date();
        await hourLog.save();

        return res.status(200).json({
            success: true,
            message: "Hour log updated successfully.",
            hourLog
        });
    } catch (error) {
        console.error("updateHourLog error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update hour log.",
            error: error.message
        });
    }
}

module.exports = {
    submitHourLog,
    getMyHourLogs,
    getPendingHourLogs,
    verifyHourLog,
    updateHourLog
};
