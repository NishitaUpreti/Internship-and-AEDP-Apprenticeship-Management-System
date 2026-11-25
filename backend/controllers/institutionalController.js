const mongoose = require("mongoose");
const User = require("../models/User");
const Employer = require("../models/Employer");
const Opportunity = require("../models/Opportunity");
const Application = require("../models/Application");
const Agreement = require("../models/Agreement");
const Signature = require("../models/Signature");
const HourLog = require("../models/HourLog");
const CreditApproval = require("../models/CreditApproval");
const Evaluation = require("../models/Evaluation");
const AuditEntry = require("../models/AuditEntry");
const EmployerVerification = require("../models/EmployerVerification");

// Institutional Configuration Settings (persisted in memory with default fallback)
let platformSettings = {
    academicYear: "2026-2027",
    currentTerm: "Semester 6 (Industrial Placement)",
    nepHourThresholds: {
        introductory: 60,
        standard: 120,
        intensive: 240,
        fullYear: 360
    },
    allowStudentSelfRegistration: true,
    requireIndustrySupervisorEvaluation: true,
    autoAssignFacultySupervisors: false
};

/**
 * GET /api/institutional/users
 * Returns user accounts with department scoping for HOD
 */
async function getUsers(req, res) {
    try {
        const { role, department, search } = req.query;
        let query = {};

        // HOD is strictly scoped to their own department
        if (req.user.role === "HOD") {
            query.department = req.user.department;
        } else if (department) {
            query.department = department;
        }

        if (role) {
            query.role = role;
        }

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
                { universityId: { $regex: search, $options: "i" } }
            ];
        }

        const users = await User.find(query)
            .select("-passwordHash")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: users.length,
            users
        });
    } catch (error) {
        console.error("getUsers error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve user directory.",
            error: error.message
        });
    }
}

/**
 * PATCH /api/institutional/users/:id/status
 * Admin toggles user account active status
 */
async function toggleUserStatus(req, res) {
    try {
        const { id } = req.params;
        const { isActive } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid user ID format." });
        }

        if (id.toString() === req.user._id.toString()) {
            return res.status(400).json({ success: false, message: "Cannot deactivate your own administrative account." });
        }

        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found." });
        }

        user.isActive = Boolean(isActive);
        await user.save();

        await AuditEntry.create({
            actorId: req.user._id,
            action: user.isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
            entityType: "User",
            entityId: user._id,
            details: { targetEmail: user.email, targetRole: user.role, isActive: user.isActive }
        });

        return res.status(200).json({
            success: true,
            message: `User ${user.name} has been ${user.isActive ? "activated" : "deactivated"}.`,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive
            }
        });
    } catch (error) {
        console.error("toggleUserStatus error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update user status.",
            error: error.message
        });
    }
}

/**
 * GET /api/institutional/employers
 * Returns employers with verification status and partner activity
 */
async function getEmployers(req, res) {
    try {
        const employers = await Employer.find({})
            .populate("primaryAdminId", "name email")
            .sort({ createdAt: -1 });

        const enriched = await Promise.all(
            employers.map(async (emp) => {
                const [oppCount, activeAgreements, latestVerification] = await Promise.all([
                    Opportunity.countDocuments({ employerId: emp._id }),
                    Agreement.countDocuments({ employerId: emp._id, status: "EXECUTED" }),
                    EmployerVerification.findOne({ employerId: emp._id }).sort({ createdAt: -1 }).populate("verifiedBy", "name email role")
                ]);
                const obj = emp.toObject();
                obj.opportunityCount = oppCount;
                obj.activePlacements = activeAgreements;
                obj.latestVerification = latestVerification;
                return obj;
            })
        );

        return res.status(200).json({
            success: true,
            count: enriched.length,
            employers: enriched
        });
    } catch (error) {
        console.error("getEmployers error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve employer directory.",
            error: error.message
        });
    }
}

/**
 * PATCH /api/institutional/employers/:id/verify
 * Admin or Coordinator updates employer verification status
 */
async function verifyEmployer(req, res) {
    try {
        const { id } = req.params;
        const { status, remarks } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid employer ID format." });
        }

        const normalizedStatus = String(status).toUpperCase();
        if (!["VERIFIED", "REJECTED", "PENDING"].includes(normalizedStatus)) {
            return res.status(400).json({ success: false, message: "Status must be 'VERIFIED', 'REJECTED', or 'PENDING'." });
        }

        const employer = await Employer.findById(id);
        if (!employer) {
            return res.status(404).json({ success: false, message: "Employer not found." });
        }

        employer.verificationStatus = normalizedStatus;
        await employer.save();

        await EmployerVerification.create({
            employerId: employer._id,
            verifiedBy: req.user._id,
            status: normalizedStatus,
            remarks: remarks ? String(remarks).trim() : "",
            verifiedAt: new Date()
        });

        await AuditEntry.create({
            actorId: req.user._id,
            action: `EMPLOYER_${normalizedStatus}`,
            entityType: "Employer",
            entityId: employer._id,
            details: { employerName: employer.organisationName, status: normalizedStatus, remarks }
        });

        return res.status(200).json({
            success: true,
            message: `Employer '${employer.organisationName}' status updated to ${normalizedStatus}.`,
            employer
        });
    } catch (error) {
        console.error("verifyEmployer error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update employer verification status.",
            error: error.message
        });
    }
}

/**
 * GET /api/institutional/placements
 * Institutional placement records with signatures, hours, and credits
 */
async function getPlacements(req, res) {
    try {
        let query = {};

        // HOD scoped to department students
        if (req.user.role === "HOD") {
            const deptStudents = await User.find({ department: req.user.department }).select("_id");
            query.studentId = { $in: deptStudents.map((s) => s._id) };
        }

        const agreements = await Agreement.find(query)
            .populate("studentId", "name email studentId universityId department")
            .populate("employerId", "organisationName companyName name contactEmail")
            .populate("facultySupervisorId", "name email department")
            .populate({
                path: "offerId",
                populate: { path: "opportunityId", select: "title type stipend location" }
            })
            .sort({ createdAt: -1 });

        const enriched = await Promise.all(
            agreements.map(async (agr) => {
                const [signatures, verifiedLogs, creditApprovals] = await Promise.all([
                    Signature.find({ agreementId: agr._id }).populate("signerId", "name email role"),
                    HourLog.find({ agreementId: agr._id, status: "VERIFIED", isTest: { $ne: true } }).select("hours"),
                    CreditApproval.find({ agreementId: agr._id })
                ]);

                const verifiedHours = verifiedLogs.reduce((sum, l) => sum + l.hours, 0);
                const approvedCredits = creditApprovals
                    .filter((c) => c.status === "APPROVED")
                    .reduce((sum, c) => sum + c.credits, 0);

                const obj = agr.toObject();
                obj.signatures = signatures;
                obj.verifiedHours = verifiedHours;
                obj.approvedCredits = approvedCredits;
                obj.creditApprovals = creditApprovals;
                return obj;
            })
        );

        return res.status(200).json({
            success: true,
            count: enriched.length,
            placements: enriched
        });
    } catch (error) {
        console.error("getPlacements error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve placement records.",
            error: error.message
        });
    }
}

/**
 * PATCH /api/institutional/agreements/:id/assign-supervisor
 * Reassigns or sets the faculty supervisor on an agreement
 */
async function assignFacultySupervisor(req, res) {
    try {
        const { id } = req.params;
        const { facultySupervisorId } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(facultySupervisorId)) {
            return res.status(400).json({ success: false, message: "Invalid ID format for agreement or faculty supervisor." });
        }

        const faculty = await User.findOne({ _id: facultySupervisorId, role: "FACULTY_SUPERVISOR", isActive: true });
        if (!faculty) {
            return res.status(404).json({ success: false, message: "Active faculty supervisor not found." });
        }

        // HOD can only assign faculty from their own department
        if (req.user.role === "HOD" && faculty.department !== req.user.department) {
            return res.status(403).json({
                success: false,
                message: "HOD can only assign faculty supervisors within their own department."
            });
        }

        const agreement = await Agreement.findById(id);
        if (!agreement) {
            return res.status(404).json({ success: false, message: "Agreement not found." });
        }

        const previousSupervisor = agreement.facultySupervisorId;
        agreement.facultySupervisorId = faculty._id;
        await agreement.save();

        // Update signature document for faculty supervisor
        await Signature.findOneAndUpdate(
            { agreementId: agreement._id, signerRole: "FACULTY_SUPERVISOR" },
            { signerId: faculty._id, status: "PENDING", signedAt: null, signatureReference: null },
            { upsert: true }
        );

        await AuditEntry.create({
            actorId: req.user._id,
            action: "FACULTY_SUPERVISOR_ASSIGNED",
            entityType: "Agreement",
            entityId: agreement._id,
            details: {
                previousSupervisor,
                assignedSupervisor: faculty._id,
                facultyName: faculty.name
            }
        });

        return res.status(200).json({
            success: true,
            message: `Faculty supervisor ${faculty.name} assigned successfully to agreement.`,
            agreement
        });
    } catch (error) {
        console.error("assignFacultySupervisor error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to assign faculty supervisor.",
            error: error.message
        });
    }
}

/**
 * GET /api/institutional/faculty
 * Returns faculty supervisors with supervised student workload
 */
async function getFacultyWorkload(req, res) {
    try {
        let query = { role: "FACULTY_SUPERVISOR", isActive: true };

        // HOD scoped to department faculty
        if (req.user.role === "HOD") {
            query.department = req.user.department;
        }

        const facultyList = await User.find(query).select("name email department universityId");

        const enriched = await Promise.all(
            facultyList.map(async (fac) => {
                const agreements = await Agreement.find({ facultySupervisorId: fac._id })
                    .populate("studentId", "name email studentId universityId department")
                    .populate("employerId", "organisationName companyName name");

                const distinctStudents = new Set(agreements.map((a) => a.studentId?._id?.toString()).filter(Boolean));
                const pendingSignatures = agreements.filter((a) => a.status === "PENDING_SIGNATURE").length;
                const activePlacements = agreements.filter((a) => a.status === "EXECUTED").length;

                return {
                    _id: fac._id,
                    name: fac.name,
                    email: fac.email,
                    department: fac.department,
                    universityId: fac.universityId,
                    studentCount: distinctStudents.size,
                    activePlacements,
                    pendingSignatures,
                    agreements
                };
            })
        );

        return res.status(200).json({
            success: true,
            count: enriched.length,
            faculty: enriched
        });
    } catch (error) {
        console.error("getFacultyWorkload error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to compile faculty supervisor workload.",
            error: error.message
        });
    }
}

/**
 * GET /api/institutional/analytics
 * Institutional and departmental placement metrics for Dean and Admin
 */
async function getInstitutionalAnalytics(req, res) {
    try {
        const departments = [
            "Computer Science & Engineering",
            "Information Technology",
            "Electronics & Communication",
            "Mechanical Engineering",
            "Management Studies"
        ];

        const deptAnalytics = await Promise.all(
            departments.map(async (dept) => {
                const students = await User.find({ role: "STUDENT", department: dept }).select("_id");
                const studentIds = students.map((s) => s._id);

                const [activeAgreements, totalHours, creditRecords] = await Promise.all([
                    Agreement.countDocuments({ studentId: { $in: studentIds }, status: "EXECUTED" }),
                    HourLog.find({ studentId: { $in: studentIds }, status: "VERIFIED", isTest: { $ne: true } }).select("hours"),
                    CreditApproval.find({ studentId: { $in: studentIds }, status: "APPROVED" }).select("credits")
                ]);

                const verifiedHours = totalHours.reduce((acc, h) => acc + h.hours, 0);
                const creditsAwarded = creditRecords.reduce((acc, c) => acc + c.credits, 0);

                return {
                    department: dept,
                    totalStudents: students.length,
                    placedStudents: activeAgreements,
                    placementRate: students.length > 0 ? `${Math.round((activeAgreements / students.length) * 100)}%` : "0%",
                    verifiedHours,
                    creditsAwarded
                };
            })
        );

        return res.status(200).json({
            success: true,
            analytics: deptAnalytics
        });
    } catch (error) {
        console.error("getInstitutionalAnalytics error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to compile institutional analytics.",
            error: error.message
        });
    }
}

/**
 * GET /api/institutional/audits
 * Immutable audit logs for Admin and Dean
 */
async function getAuditLogs(req, res) {
    try {
        const limit = parseInt(req.query.limit, 10) || 50;
        const { action, entityType } = req.query;

        let query = {};
        if (action) query.action = action;
        if (entityType) query.entityType = entityType;

        const audits = await AuditEntry.find(query)
            .populate("actorId", "name email role universityId")
            .sort({ createdAt: -1 })
            .limit(limit);

        return res.status(200).json({
            success: true,
            count: audits.length,
            audits
        });
    } catch (error) {
        console.error("getAuditLogs error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve audit trail.",
            error: error.message
        });
    }
}

/**
 * GET /api/institutional/reports
 * Accreditation and NEP 2020 compliance reports
 */
async function getReports(req, res) {
    try {
        let studentFilter = { role: "STUDENT" };
        let agreementFilter = {};
        let creditFilter = {};
        let hourLogFilter = { status: "VERIFIED", isTest: { $ne: true } };
        let evaluationFilter = {};

        if (req.user.role === "HOD") {
            studentFilter.department = req.user.department;
            const deptStudents = await User.find({ department: req.user.department, role: "STUDENT" }).select("_id");
            const ids = deptStudents.map((s) => s._id);
            agreementFilter.studentId = { $in: ids };
            creditFilter.studentId = { $in: ids };
            hourLogFilter.studentId = { $in: ids };
            evaluationFilter.studentId = { $in: ids };
        }

        const [
            totalStudents,
            executedAgreements,
            pendingAgreements,
            allHourLogs,
            creditApprovals,
            evaluations
        ] = await Promise.all([
            User.countDocuments(studentFilter),
            Agreement.countDocuments({ ...agreementFilter, status: "EXECUTED" }),
            Agreement.countDocuments({ ...agreementFilter, status: "PENDING_SIGNATURE" }),
            HourLog.find(hourLogFilter).select("hours"),
            CreditApproval.find(creditFilter).populate("creditMappingId"),
            Evaluation.find(evaluationFilter).select("score status")
        ]);

        const totalVerifiedHours = allHourLogs.reduce((sum, h) => sum + h.hours, 0);
        const approvedCredits = creditApprovals
            .filter((c) => c.status === "APPROVED")
            .reduce((sum, c) => sum + c.credits, 0);

        // NEP Tier distribution
        const tierDistribution = {
            tier2Cr: creditApprovals.filter((c) => c.status === "APPROVED" && c.credits === 2).length,
            tier4Cr: creditApprovals.filter((c) => c.status === "APPROVED" && c.credits === 4).length,
            tier8Cr: creditApprovals.filter((c) => c.status === "APPROVED" && c.credits === 8).length,
            tier12Cr: creditApprovals.filter((c) => c.status === "APPROVED" && c.credits === 12).length
        };

        const avgScore = evaluations.length > 0
            ? (evaluations.reduce((sum, e) => sum + (e.score || 0), 0) / evaluations.length).toFixed(1)
            : "N/A";

        return res.status(200).json({
            success: true,
            report: {
                scope: req.user.role === "HOD" ? `Department of ${req.user.department}` : "Institutional Overall",
                totalStudents,
                executedAgreements,
                pendingAgreements,
                totalVerifiedHours,
                approvedCredits,
                tierDistribution,
                evaluationsCompleted: evaluations.length,
                averagePerformanceScore: avgScore,
                complianceStatus: "NEP 2020 Compliant (Credit Transfer Authorized)"
            }
        });
    } catch (error) {
        console.error("getReports error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to compile compliance report.",
            error: error.message
        });
    }
}

/**
 * GET /api/institutional/settings
 * Admin retrieves system parameters
 */
async function getSettings(req, res) {
    return res.status(200).json({
        success: true,
        settings: platformSettings
    });
}

/**
 * PATCH /api/institutional/settings
 * Admin updates platform parameters
 */
async function updateSettings(req, res) {
    try {
        const { academicYear, currentTerm, allowStudentSelfRegistration, autoAssignFacultySupervisors } = req.body;

        if (academicYear) platformSettings.academicYear = String(academicYear).trim();
        if (currentTerm) platformSettings.currentTerm = String(currentTerm).trim();
        if (allowStudentSelfRegistration !== undefined) platformSettings.allowStudentSelfRegistration = Boolean(allowStudentSelfRegistration);
        if (autoAssignFacultySupervisors !== undefined) platformSettings.autoAssignFacultySupervisors = Boolean(autoAssignFacultySupervisors);

        await AuditEntry.create({
            actorId: req.user._id,
            action: "PLATFORM_SETTINGS_UPDATED",
            entityType: "SystemConfig",
            entityId: req.user._id,
            details: { updatedSettings: platformSettings }
        });

        return res.status(200).json({
            success: true,
            message: "Platform settings updated successfully.",
            settings: platformSettings
        });
    } catch (error) {
        console.error("updateSettings error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update platform settings.",
            error: error.message
        });
    }
}

module.exports = {
    getUsers,
    toggleUserStatus,
    getEmployers,
    verifyEmployer,
    getPlacements,
    assignFacultySupervisor,
    getFacultyWorkload,
    getInstitutionalAnalytics,
    getAuditLogs,
    getReports,
    getSettings,
    updateSettings
};
