const mongoose = require("mongoose");
const CreditMapping = require("../models/CreditMapping");
const CreditApproval = require("../models/CreditApproval");
const HourLog = require("../models/HourLog");
const Agreement = require("../models/Agreement");
const AuditEntry = require("../models/AuditEntry");
const User = require("../models/User");

const DEFAULT_NEP_MAPPINGS = [
    {
        name: "NEP 2020 Introductory Apprenticeship (2 Credits)",
        description: "Short-term summer or winter industrial placement of minimum 60 verified hours.",
        minHours: 60,
        maxHours: 119,
        credits: 2,
        isActive: true
    },
    {
        name: "NEP 2020 Standard Semester Internship (4 Credits)",
        description: "Core semester industrial internship requirement of minimum 120 verified hours.",
        minHours: 120,
        maxHours: 239,
        credits: 4,
        isActive: true
    },
    {
        name: "NEP 2020 Intensive AEDP Apprenticeship (8 Credits)",
        description: "Extended industrial training aligned with National Apprenticeship Promotion Scheme.",
        minHours: 240,
        maxHours: 359,
        credits: 8,
        isActive: true
    },
    {
        name: "NEP 2020 Full Year Industrial Apprenticeship (12 Credits)",
        description: "Comprehensive 6 to 12 month immersive apprenticeship track with industry partner.",
        minHours: 360,
        maxHours: 1000,
        credits: 12,
        isActive: true
    }
];

/**
 * Ensures baseline NEP credit mappings exist in database
 */
async function ensureDefaultCreditMappings() {
    for (const mapping of DEFAULT_NEP_MAPPINGS) {
        const exists = await CreditMapping.findOne({ minHours: mapping.minHours, credits: mapping.credits });
        if (!exists) {
            await CreditMapping.create(mapping);
        }
    }
    // Deactivate non-NEP legacy mappings to prevent rule collisions
    await CreditMapping.updateMany(
        { name: { $nin: DEFAULT_NEP_MAPPINGS.map((m) => m.name) }, isActive: true },
        { $set: { isActive: false } }
    );
}

/**
 * GET /api/credits/mappings
 * Lists all active NEP academic credit mapping schemes
 */
async function getCreditMappings(req, res) {
    try {
        await ensureDefaultCreditMappings();
        const mappings = await CreditMapping.find({ isActive: true }).sort({ minHours: 1 });
        return res.status(200).json({
            success: true,
            count: mappings.length,
            mappings
        });
    } catch (error) {
        console.error("getCreditMappings error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve credit mappings.",
            error: error.message
        });
    }
}

/**
 * GET /api/credits/calculate/:agreementId
 * Calculates eligible academic credits from student's verified hours
 */
async function calculateEligibleCredits(req, res) {
    try {
        const { agreementId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(agreementId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agreement ID format."
            });
        }

        const agreement = await Agreement.findById(agreementId).populate("studentId employerId");
        if (!agreement) {
            return res.status(404).json({
                success: false,
                message: "Agreement not found."
            });
        }

        // Ownership / Authorization verification
        const role = req.user.role;
        const agreementStudentId = agreement.studentId?._id
            ? agreement.studentId._id.toString()
            : agreement.studentId?.toString();

        if (role === "STUDENT") {
            if (agreementStudentId !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You can only calculate credits for your own agreements."
                });
            }
        } else if (role === "FACULTY_SUPERVISOR") {
            const supervisorId = agreement.facultySupervisorId?._id
                ? agreement.facultySupervisorId._id.toString()
                : agreement.facultySupervisorId?.toString();
            if (supervisorId !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You are not the assigned faculty supervisor for this agreement."
                });
            }
        } else if (role === "HOD") {
            const studentDept = agreement.studentId?.department;
            if (studentDept && studentDept !== req.user.department) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: This student does not belong to your department."
                });
            }
        } else if (!["ADMIN", "DEAN", "INTERNSHIP_COORDINATOR"].includes(role)) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You do not have permission to view credit calculations for this agreement."
            });
        }

        await ensureDefaultCreditMappings();

        // Calculate total verified hours for this agreement and student (excluding synthetic QA test records)
        const verifiedLogs = await HourLog.find({
            agreementId: agreement._id,
            status: "VERIFIED",
            isTest: { $ne: true }
        });

        const totalVerifiedHours = verifiedLogs.reduce((acc, log) => acc + log.hours, 0);

        // Find applicable credit mappings
        const allMappings = await CreditMapping.find({ isActive: true }).sort({ minHours: -1 });

        // Best mapping where verifiedHours >= minHours
        let recommendedMapping = null;
        for (const mapping of allMappings) {
            if (totalVerifiedHours >= mapping.minHours) {
                recommendedMapping = mapping;
                break;
            }
        }

        const eligibleCredits = recommendedMapping ? recommendedMapping.credits : 0;

        return res.status(200).json({
            success: true,
            agreementId: agreement._id,
            totalVerifiedHours,
            eligibleCredits,
            recommendedMapping,
            allMappings
        });
    } catch (error) {
        console.error("calculateEligibleCredits error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to calculate eligible academic credits.",
            error: error.message
        });
    }
}

/**
 * POST /api/credits/request
 * Submits request for academic credit endorsement
 */
async function requestCreditApproval(req, res) {
    try {
        const { agreementId, creditMappingId, remarks } = req.body;

        if (!agreementId || !creditMappingId) {
            return res.status(400).json({
                success: false,
                message: "agreementId and creditMappingId are required."
            });
        }

        const agreement = await Agreement.findById(agreementId);
        if (!agreement) {
            return res.status(404).json({
                success: false,
                message: "Agreement not found."
            });
        }

        // Student can only request for their own agreement
        if (req.user.role === "STUDENT" && agreement.studentId.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You can only claim credits for your own agreements."
            });
        }

        const creditMapping = await CreditMapping.findById(creditMappingId);
        if (!creditMapping || !creditMapping.isActive) {
            return res.status(404).json({
                success: false,
                message: "Invalid or inactive credit mapping scheme."
            });
        }

        // Verify that verified hours meet minimum requirement (excluding synthetic QA test records)
        const verifiedLogs = await HourLog.find({
            agreementId: agreement._id,
            status: "VERIFIED",
            isTest: { $ne: true }
        });
        const totalVerifiedHours = verifiedLogs.reduce((acc, log) => acc + log.hours, 0);

        if (totalVerifiedHours < creditMapping.minHours) {
            return res.status(400).json({
                success: false,
                message: `Insufficient verified hours. Scheme requires ${creditMapping.minHours} hours, but you have ${totalVerifiedHours} verified hours.`
            });
        }

        // Prevent duplicate claims for the same credit mapping
        const alreadyApproved = await CreditApproval.findOne({
            agreementId: agreement._id,
            creditMappingId: creditMapping._id,
            status: "APPROVED"
        });
        if (alreadyApproved) {
            return res.status(409).json({
                success: false,
                message: `Academic credits for this tier (${creditMapping.credits} Credits) have already been approved.`
            });
        }

        // Prevent duplicate pending claims for same agreement
        const existingClaim = await CreditApproval.findOne({
            agreementId: agreement._id,
            status: "PENDING"
        });
        if (existingClaim) {
            return res.status(409).json({
                success: false,
                message: "A credit endorsement request is already pending review for this agreement."
            });
        }

        const creditApproval = await CreditApproval.create({
            studentId: agreement.studentId,
            agreementId: agreement._id,
            creditMappingId: creditMapping._id,
            credits: creditMapping.credits,
            status: "PENDING",
            remarks: remarks ? String(remarks).trim() : ""
        });

        await AuditEntry.create({
            actorId: req.user._id,
            action: "CREDIT_CLAIM_SUBMITTED",
            entityType: "CreditApproval",
            entityId: creditApproval._id,
            details: {
                agreementId: agreement._id,
                credits: creditMapping.credits,
                verifiedHours: totalVerifiedHours
            }
        });

        return res.status(201).json({
            success: true,
            message: "NEP credit approval request submitted for faculty endorsement.",
            creditApproval
        });
    } catch (error) {
        console.error("requestCreditApproval error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit credit approval request.",
            error: error.message
        });
    }
}

/**
 * PATCH /api/credits/:id/decision
 * Faculty supervisor, coordinator, or dean approves or rejects credit endorsement
 */
async function decideCreditApproval(req, res) {
    try {
        const { id } = req.params;
        const { decision, remarks } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid credit approval ID format."
            });
        }

        const normalizedDecision = String(decision).toUpperCase();
        if (!["APPROVED", "REJECTED"].includes(normalizedDecision)) {
            return res.status(400).json({
                success: false,
                message: "Decision must be 'APPROVED' or 'REJECTED'."
            });
        }

        if (normalizedDecision === "REJECTED" && (!remarks || !String(remarks).trim())) {
            return res.status(400).json({
                success: false,
                message: "A valid reason/remarks is required when rejecting a credit approval request."
            });
        }

        const creditApproval = await CreditApproval.findById(id).populate("agreementId");
        if (!creditApproval) {
            return res.status(404).json({
                success: false,
                message: "Credit approval record not found."
            });
        }

        if (creditApproval.status !== "PENDING") {
            return res.status(400).json({
                success: false,
                message: `This credit approval has already been finalized with status '${creditApproval.status}'.`
            });
        }

        // Authorization check: must be faculty supervisor of this agreement or coordinator/admin
        const isFaculty =
            creditApproval.agreementId?.facultySupervisorId &&
            creditApproval.agreementId.facultySupervisorId.toString() === req.user._id.toString();
        const isElevated = ["INTERNSHIP_COORDINATOR", "HOD", "DEAN", "ADMIN"].includes(req.user.role);

        if (!isFaculty && !isElevated) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You are not authorized to endorse academic credits for this agreement."
            });
        }

        creditApproval.status = normalizedDecision;
        creditApproval.approvedBy = req.user._id;
        creditApproval.approvedAt = new Date();
        if (remarks) creditApproval.remarks = String(remarks).trim();

        await creditApproval.save();

        await AuditEntry.create({
            actorId: req.user._id,
            action: `CREDIT_APPROVAL_${normalizedDecision}`,
            entityType: "CreditApproval",
            entityId: creditApproval._id,
            details: {
                credits: creditApproval.credits,
                decision: normalizedDecision,
                approvedBy: req.user._id,
                remarks
            }
        });

        return res.status(200).json({
            success: true,
            message: `NEP Academic credit endorsement has been ${normalizedDecision.toLowerCase()}.`,
            creditApproval
        });
    } catch (error) {
        console.error("decideCreditApproval error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to process credit approval decision.",
            error: error.message
        });
    }
}

/**
 * GET /api/credits/my
 * Student views their earned and pending academic credits
 */
async function getMyCredits(req, res) {
    try {
        const approvals = await CreditApproval.find({ studentId: req.user._id })
            .populate("creditMappingId")
            .populate({
                path: "agreementId",
                populate: { path: "employerId", select: "companyName name" }
            })
            .populate("approvedBy", "name email role");

        const approvedCredits = approvals
            .filter((a) => a.status === "APPROVED")
            .reduce((acc, curr) => acc + curr.credits, 0);

        const pendingCredits = approvals
            .filter((a) => a.status === "PENDING")
            .reduce((acc, curr) => acc + curr.credits, 0);

        return res.status(200).json({
            success: true,
            approvedCredits,
            pendingCredits,
            approvals
        });
    } catch (error) {
        console.error("getMyCredits error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve student credits.",
            error: error.message
        });
    }
}

/**
 * GET /api/credits/pending
 * Faculty / Coordinator / Admin views pending credit approval requests permitted by assignment
 */
async function getPendingCreditApprovals(req, res) {
    try {
        let filter = { status: "PENDING" };

        if (req.user.role === "FACULTY_SUPERVISOR") {
            const supervisedAgreements = await Agreement.find({ facultySupervisorId: req.user._id }).select("_id");
            const supervisedIds = supervisedAgreements.map((a) => a._id);
            filter.agreementId = { $in: supervisedIds };
        } else if (req.user.role === "HOD") {
            const deptStudents = await User.find({ department: req.user.department }).select("_id");
            filter.studentId = { $in: deptStudents.map((s) => s._id) };
        }

        const approvals = await CreditApproval.find(filter)
            .populate("studentId", "name email studentId universityId department")
            .populate("creditMappingId")
            .populate({
                path: "agreementId",
                populate: { path: "employerId", select: "companyName name organisationName" }
            })
            .sort({ createdAt: -1 });

        const enrichedApprovals = await Promise.all(
            approvals.map(async (ca) => {
                const logs = await HourLog.find({ agreementId: ca.agreementId?._id, status: "VERIFIED", isTest: { $ne: true } });
                const verifiedHours = logs.reduce((sum, l) => sum + l.hours, 0);
                const obj = ca.toObject();
                obj.verifiedHours = verifiedHours;
                return obj;
            })
        );

        return res.status(200).json({
            success: true,
            count: enrichedApprovals.length,
            approvals: enrichedApprovals
        });
    } catch (error) {
        console.error("getPendingCreditApprovals error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve pending credit approvals.",
            error: error.message
        });
    }
}

/**
 * GET /api/credits/all
 * Faculty / Coordinator / Admin views ALL credit approval requests (any status)
 */
async function getAllCreditApprovals(req, res) {
    try {
        let filter = {};

        if (req.user.role === "FACULTY_SUPERVISOR") {
            const supervisedAgreements = await Agreement.find({ facultySupervisorId: req.user._id }).select("_id");
            const supervisedIds = supervisedAgreements.map((a) => a._id);
            filter.agreementId = { $in: supervisedIds };
        } else if (req.user.role === "HOD") {
            const deptStudents = await User.find({ department: req.user.department }).select("_id");
            filter.studentId = { $in: deptStudents.map((s) => s._id) };
        }

        const approvals = await CreditApproval.find(filter)
            .populate("studentId", "name email studentId universityId department")
            .populate("creditMappingId")
            .populate({
                path: "agreementId",
                populate: { path: "employerId", select: "companyName name organisationName" }
            })
            .populate("approvedBy", "name email role")
            .sort({ createdAt: -1 });

        const enrichedApprovals = await Promise.all(
            approvals.map(async (ca) => {
                const logs = await HourLog.find({ agreementId: ca.agreementId?._id, status: "VERIFIED", isTest: { $ne: true } });
                const verifiedHours = logs.reduce((sum, l) => sum + l.hours, 0);
                const obj = ca.toObject();
                obj.verifiedHours = verifiedHours;
                return obj;
            })
        );

        return res.status(200).json({
            success: true,
            count: enrichedApprovals.length,
            approvals: enrichedApprovals
        });
    } catch (error) {
        console.error("getAllCreditApprovals error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve credit approvals.",
            error: error.message
        });
    }
}

module.exports = {
    getCreditMappings,
    calculateEligibleCredits,
    requestCreditApproval,
    decideCreditApproval,
    getMyCredits,
    getPendingCreditApprovals,
    getAllCreditApprovals
};
