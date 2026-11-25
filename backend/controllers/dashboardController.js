const mongoose = require("mongoose");
const User = require("../models/User");
const Employer = require("../models/Employer");
const Opportunity = require("../models/Opportunity");
const Application = require("../models/Application");
const Agreement = require("../models/Agreement");
const HourLog = require("../models/HourLog");
const CreditApproval = require("../models/CreditApproval");
const Evaluation = require("../models/Evaluation");

/**
 * GET /api/dashboard/stats
 * Aggregates real-time KPIs and progress metrics tailored to the authenticated role
 */
async function getRoleDashboardStats(req, res) {
    try {
        const role = req.user.role;
        const userId = req.user._id;

        if (role === "STUDENT") {
            const [applications, hourLogs, creditApprovals, agreements, evaluations] = await Promise.all([
                Application.find({ studentId: userId }).select("status"),
                HourLog.find({ studentId: userId }).select("hours status isTest"),
                CreditApproval.find({ studentId: userId, status: "APPROVED" }).select("credits"),
                Agreement.find({ studentId: userId }).select("status"),
                Evaluation.find({ studentId: userId }).select("score status")
            ]);

            const totalHours = hourLogs.reduce((acc, log) => acc + log.hours, 0);
            const verifiedHours = hourLogs
                .filter((l) => l.status === "VERIFIED" && !l.isTest)
                .reduce((acc, log) => acc + log.hours, 0);
            const pendingHours = hourLogs
                .filter((l) => l.status === "SUBMITTED")
                .reduce((acc, log) => acc + log.hours, 0);

            const creditsEarned = creditApprovals.reduce((acc, c) => acc + c.credits, 0);

            const latestAgreement = agreements[0];
            const agreementStatus = latestAgreement ? latestAgreement.status : "NOT_INITIATED";

            return res.status(200).json({
                success: true,
                role,
                stats: {
                    totalApplications: applications.length,
                    activeApplications: applications.filter(
                        (a) => a.status === "APPLIED" || a.status === "UNDER_REVIEW" || a.status === "SHORTLISTED"
                    ).length,
                    offeredApplications: applications.filter((a) => a.status === "OFFERED").length,
                    totalLoggedHours: totalHours,
                    verifiedHours,
                    pendingHours,
                    creditsEarned,
                    agreementStatus,
                    evaluationsReceived: evaluations.length
                }
            });
        }

        if (role === "EMPLOYER_ADMIN") {
            const employer = await Employer.findOne({ primaryAdminId: userId });
            const employerId = employer?._id;

            let opportunities = [];
            let agreements = [];
            if (employerId) {
                [opportunities, agreements] = await Promise.all([
                    Opportunity.find({ employerId }).select("_id status"),
                    Agreement.find({ employerId }).select("status")
                ]);
            }

            const oppIds = opportunities.map((o) => o._id);
            const applications = oppIds.length > 0
                ? await Application.find({ opportunityId: { $in: oppIds } }).select("status")
                : [];

            return res.status(200).json({
                success: true,
                role,
                stats: {
                    totalPostings: opportunities.length,
                    activePostings: opportunities.filter((o) => o.status === "OPEN").length,
                    totalApplicants: applications.length,
                    shortlistedApplicants: applications.filter((a) => a.status === "SHORTLISTED").length,
                    offeredApplicants: applications.filter((a) => a.status === "OFFERED").length,
                    activePlacements: agreements.filter((a) => a.status === "EXECUTED").length
                }
            });
        }

        if (role === "FACULTY_SUPERVISOR") {
            const [agreements, creditApprovals] = await Promise.all([
                Agreement.find({ facultySupervisorId: userId }).select("_id studentId status"),
                CreditApproval.find({ status: "PENDING" }).select("_id")
            ]);

            const agreementIds = agreements.map((a) => a._id);
            const pendingLogs = agreementIds.length > 0
                ? await HourLog.countDocuments({ agreementId: { $in: agreementIds }, status: "SUBMITTED" })
                : 0;

            const distinctStudents = new Set(agreements.map((a) => a.studentId.toString()));

            return res.status(200).json({
                success: true,
                role,
                stats: {
                    assignedStudents: distinctStudents.size,
                    activeAgreements: agreements.filter((a) => a.status === "EXECUTED").length,
                    pendingAgreements: agreements.filter((a) => a.status === "PENDING_SIGNATURE").length,
                    pendingHourLogs: pendingLogs,
                    pendingCreditApprovals: creditApprovals.length
                }
            });
        }

        if (role === "INDUSTRY_SUPERVISOR") {
            const [evaluations, pendingLogs] = await Promise.all([
                Evaluation.countDocuments({ evaluatorId: userId }),
                HourLog.countDocuments({ status: "SUBMITTED" })
            ]);

            return res.status(200).json({
                success: true,
                role,
                stats: {
                    completedEvaluations: evaluations,
                    pendingHourLogs: pendingLogs
                }
            });
        }

        // Institutional Oversight Roles: COORDINATOR, HOD, DEAN, ADMIN
        let studentFilter = { role: "STUDENT" };
        let agreementFilter = {};
        let creditFilter = { status: "PENDING" };

        if (role === "HOD") {
            const dept = req.user.department;
            studentFilter.department = dept;
            const deptStudents = await User.find({ department: dept }).select("_id");
            const deptStudentIds = deptStudents.map((s) => s._id);
            agreementFilter.studentId = { $in: deptStudentIds };
            creditFilter.studentId = { $in: deptStudentIds };
        }

        const [
            totalStudents,
            totalEmployers,
            totalOpportunities,
            activePlacements,
            pendingAgreements,
            pendingCredits
        ] = await Promise.all([
            User.countDocuments(studentFilter),
            Employer.countDocuments({}),
            Opportunity.countDocuments({}),
            Agreement.countDocuments({ ...agreementFilter, status: "EXECUTED" }),
            Agreement.countDocuments({ ...agreementFilter, status: "PENDING_SIGNATURE" }),
            CreditApproval.countDocuments(creditFilter)
        ]);

        return res.status(200).json({
            success: true,
            role,
            stats: {
                totalStudents,
                totalEmployers,
                totalOpportunities,
                activePlacements,
                pendingAgreements,
                pendingCreditApprovals: pendingCredits,
                complianceRate: "100%"
            }
        });
    } catch (error) {
        console.error("getRoleDashboardStats error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to compile dashboard statistics.",
            error: error.message
        });
    }
}

module.exports = {
    getRoleDashboardStats
};
