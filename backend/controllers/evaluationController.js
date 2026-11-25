const mongoose = require("mongoose");
const Evaluation = require("../models/Evaluation");
const Rubric = require("../models/Rubric");
const Agreement = require("../models/Agreement");
const AuditEntry = require("../models/AuditEntry");
require("../models/User");
require("../models/Employer");
require("../models/Offer");
require("../models/Opportunity");

/**
 * Ensures baseline NEP Evaluation Rubric exists
 */
async function ensureDefaultRubric(creatorId) {
    const existing = await Rubric.findOne({ isActive: true });
    if (!existing) {
        return await Rubric.create({
            name: "NEP 2020 Standard Industrial Internship Rubric",
            description: "Holistic evaluation framework assessing technical competencies, project delivery, professional conduct, and learning outcomes.",
            criteria: [
                {
                    name: "Technical Competence & Execution",
                    description: "Application of engineering/domain skills to deliverables.",
                    maxScore: 30
                },
                {
                    name: "Attendance, Diligence & Hours Compliance",
                    description: "Punctuality, consistency, and completion of logged hours.",
                    maxScore: 25
                },
                {
                    name: "Problem Solving & Initiative",
                    description: "Ability to troubleshoot issues and propose innovative solutions.",
                    maxScore: 25
                },
                {
                    name: "Communication, Teamwork & Professionalism",
                    description: "Collaboration with mentors, reporting, and workplace etiquette.",
                    maxScore: 20
                }
            ],
            maxScore: 100,
            isActive: true,
            createdBy: creatorId
        });
    }
    return existing;
}

/**
 * GET /api/evaluations/rubrics
 * Lists evaluation rubrics
 */
async function getRubrics(req, res) {
    try {
        await ensureDefaultRubric(req.user._id);
        const rubrics = await Rubric.find({ isActive: true });
        return res.status(200).json({
            success: true,
            count: rubrics.length,
            rubrics
        });
    } catch (error) {
        console.error("getRubrics error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve rubrics.",
            error: error.message
        });
    }
}

/**
 * POST /api/evaluations
 * Authorized supervisor or faculty submits performance evaluation
 */
async function submitEvaluation(req, res) {
    try {
        const { agreementId, studentId, rubricId, score, remarks, status } = req.body;

        if (!agreementId || score === undefined) {
            return res.status(400).json({
                success: false,
                message: "Agreement ID and numerical score are required."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(agreementId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agreement ID format."
            });
        }

        const agreement = await Agreement.findById(agreementId);
        if (!agreement) {
            return res.status(404).json({
                success: false,
                message: "Agreement not found."
            });
        }

        const numScore = Number(score);
        if (isNaN(numScore) || numScore < 0 || numScore > 100) {
            return res.status(400).json({
                success: false,
                message: "Score must be a number between 0 and 100."
            });
        }

        // Target student
        const targetStudentId = studentId || agreement.studentId;

        // Ensure rubric
        let targetRubricId = rubricId;
        if (!targetRubricId || !mongoose.Types.ObjectId.isValid(targetRubricId)) {
            const defaultRubric = await ensureDefaultRubric(req.user._id);
            targetRubricId = defaultRubric._id;
        }

        const evalStatus = ["DRAFT", "SUBMITTED", "COMPLETED"].includes(String(status).toUpperCase())
            ? String(status).toUpperCase()
            : "COMPLETED";

        // Find existing or create new evaluation
        let evaluation = await Evaluation.findOne({
            agreementId: agreement._id,
            evaluatorId: req.user._id
        });

        if (evaluation) {
            evaluation.score = numScore;
            evaluation.remarks = remarks ? String(remarks).trim() : evaluation.remarks;
            evaluation.status = evalStatus;
            evaluation.rubricId = targetRubricId;
            await evaluation.save();
        } else {
            evaluation = await Evaluation.create({
                studentId: targetStudentId,
                agreementId: agreement._id,
                evaluatorId: req.user._id,
                rubricId: targetRubricId,
                score: numScore,
                remarks: remarks ? String(remarks).trim() : "",
                status: evalStatus
            });
        }

        await AuditEntry.create({
            actorId: req.user._id,
            action: "STUDENT_EVALUATION_RECORDED",
            entityType: "Evaluation",
            entityId: evaluation._id,
            details: {
                studentId: targetStudentId,
                agreementId: agreement._id,
                score: numScore,
                status: evalStatus
            }
        });

        return res.status(200).json({
            success: true,
            message: "Student internship performance evaluation submitted.",
            evaluation
        });
    } catch (error) {
        console.error("submitEvaluation error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit evaluation.",
            error: error.message
        });
    }
}

/**
 * GET /api/evaluations/agreement/:agreementId
 * Retrieves evaluations associated with an agreement
 */
async function getAgreementEvaluations(req, res) {
    try {
        const { agreementId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(agreementId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agreement ID format."
            });
        }

        const agreement = await Agreement.findById(agreementId);
        if (!agreement) {
            return res.status(404).json({
                success: false,
                message: "Agreement not found."
            });
        }

        // Security check: only authorized parties for this agreement (or admins) may view
        const user = req.user;
        const isAcademicAuthority = ["INTERNSHIP_COORDINATOR", "HOD", "DEAN", "ADMIN"].includes(user.role);
        const isAssignedFaculty = user.role === "FACULTY_SUPERVISOR" && agreement.facultySupervisorId?.toString() === user._id.toString();
        const isTargetStudent = user.role === "STUDENT" && agreement.studentId?.toString() === user._id.toString();
        const isAssociatedEmployer = ["EMPLOYER_ADMIN", "INDUSTRY_SUPERVISOR"].includes(user.role);

        if (!isAcademicAuthority && !isAssignedFaculty && !isTargetStudent && !isAssociatedEmployer) {
            return res.status(403).json({
                success: false,
                message: "Access forbidden. You are not authorized to view evaluations for this agreement."
            });
        }

        const evaluations = await Evaluation.find({ agreementId })
            .populate("evaluatorId", "name email role uid")
            .populate("studentId", "name email studentId universityId uid department avatar")
            .populate("rubricId")
            .populate({
                path: "agreementId",
                populate: [
                    { path: "employerId", select: "name organisationName companyName email" },
                    { path: "offerId", populate: { path: "opportunityId", select: "title" } }
                ]
            })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: evaluations.length,
            evaluations
        });
    } catch (error) {
        console.error("getAgreementEvaluations error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve evaluations.",
            error: error.message
        });
    }
}

/**
 * GET /api/evaluations/faculty
 * Faculty Supervisors & Academic Roles retrieve evaluations for students they supervise
 */
async function getFacultyEvaluations(req, res) {
    try {
        let agreementQuery = {};
        if (req.user.role === "FACULTY_SUPERVISOR") {
            agreementQuery = { facultySupervisorId: req.user._id };
        } else if (["INTERNSHIP_COORDINATOR", "HOD", "DEAN", "ADMIN"].includes(req.user.role)) {
            // Institutional administrators have full or department-scoped visibility
            agreementQuery = {};
        } else {
            return res.status(403).json({
                success: false,
                message: "Access forbidden. Supervisor or admin privileges required."
            });
        }

        const agreements = await Agreement.find(agreementQuery).select("_id");
        const agreementIds = agreements.map((a) => a._id);

        const evaluations = await Evaluation.find({ agreementId: { $in: agreementIds } })
            .populate("studentId", "name email studentId universityId uid department avatar")
            .populate("evaluatorId", "name email role uid")
            .populate("rubricId")
            .populate({
                path: "agreementId",
                populate: [
                    { path: "employerId", select: "name organisationName companyName email" },
                    { path: "offerId", populate: { path: "opportunityId", select: "title" } }
                ]
            })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: evaluations.length,
            evaluations
        });
    } catch (error) {
        console.error("getFacultyEvaluations error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve faculty evaluations.",
            error: error.message
        });
    }
}

/**
 * GET /api/evaluations/my
 * Student views their evaluations
 */
async function getMyEvaluations(req, res) {
    try {
        const evaluations = await Evaluation.find({ studentId: req.user._id })
            .populate("evaluatorId", "name email role uid")
            .populate("rubricId")
            .populate({
                path: "agreementId",
                populate: { path: "employerId", select: "companyName organisationName name" }
            })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: evaluations.length,
            evaluations
        });
    } catch (error) {
        console.error("getMyEvaluations error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve student evaluations.",
            error: error.message
        });
    }
}

module.exports = {
    getRubrics,
    submitEvaluation,
    getAgreementEvaluations,
    getFacultyEvaluations,
    getMyEvaluations
};
