const mongoose = require("mongoose");
const Application = require("../models/Application");
const Opportunity = require("../models/Opportunity");
const Employer = require("../models/Employer");
const Offer = require("../models/Offer");
const Agreement = require("../models/Agreement");
const Signature = require("../models/Signature");
const AuditEntry = require("../models/AuditEntry");
const User = require("../models/User");
const { getDemoConnection } = require("../config/demoDatabase");
const { getDemoStudentModel } = require("../models/demo/DemoStudent");

/**
 * POST /api/applications
 * Student applies for an open opportunity
 */
async function applyForOpportunity(req, res) {
    try {
        const { opportunityId, coverNote, resumeUrl } = req.body;

        if (!opportunityId || !mongoose.Types.ObjectId.isValid(opportunityId)) {
            return res.status(400).json({
                success: false,
                message: "Valid opportunityId is required."
            });
        }

        const opportunity = await Opportunity.findById(opportunityId);
        if (!opportunity) {
            return res.status(404).json({
                success: false,
                message: "Opportunity not found."
            });
        }

        if (opportunity.status !== "OPEN") {
            return res.status(400).json({
                success: false,
                message: `This opportunity is currently '${opportunity.status}' and is not accepting applications.`
            });
        }

        // Academic Eligibility Enforcement: Minimum CGPA verification
        const minCgpa = opportunity.eligibility?.minCgpa ?? opportunity.requirements?.minCgpa;
        if (minCgpa !== undefined && minCgpa !== null && Number(minCgpa) > 0) {
            let studentCgpa = null;
            if (req.user.universityId) {
                try {
                    const conn = await getDemoConnection();
                    const DemoStudent = getDemoStudentModel(conn);
                    const demoRec = await DemoStudent.findOne({ registrationNumber: req.user.universityId }).lean();
                    if (demoRec && demoRec.cgpa !== undefined && demoRec.cgpa !== null) {
                        studentCgpa = Number(demoRec.cgpa);
                    }
                } catch (e) {
                    console.error("Eligibility check lookup error:", e);
                }
            }

            if (studentCgpa === null && req.user.cgpa !== undefined && req.user.cgpa !== null) {
                studentCgpa = Number(req.user.cgpa);
            }

            if (studentCgpa !== null && studentCgpa < Number(minCgpa)) {
                return res.status(400).json({
                    success: false,
                    message: `Eligibility criteria not met: This opportunity requires a minimum CGPA of ${minCgpa}, but your current recorded CGPA is ${studentCgpa}.`
                });
            }
        }

        // Anti-Duplicate check: Compound unique constraint
        const existingApp = await Application.findOne({
            opportunityId,
            studentId: req.user._id
        });

        if (existingApp) {
            return res.status(409).json({
                success: false,
                message: "You have already applied for this opportunity. Duplicate applications are prohibited.",
                existingApplication: {
                    id: existingApp._id,
                    status: existingApp.status,
                    appliedAt: existingApp.appliedAt
                }
            });
        }

        const newApplication = await Application.create({
            opportunityId,
            studentId: req.user._id,
            status: "APPLIED",
            coverNote: coverNote ? coverNote.trim() : undefined,
            resumeUrl: resumeUrl ? resumeUrl.trim() : undefined,
            appliedAt: new Date()
        });

        const populated = await Application.findById(newApplication._id)
            .populate({
                path: "opportunityId",
                select: "title type location stipend duration",
                populate: { path: "employerId", select: "organisationName" }
            });

        await AuditEntry.create({
            actorId: req.user._id,
            action: "APPLICATION_SUBMITTED",
            entityType: "Application",
            entityId: newApplication._id,
            details: {
                opportunityId: opportunity._id,
                studentId: req.user._id,
                appliedAt: newApplication.appliedAt
            },
            ipAddress: req.ip || req.connection?.remoteAddress
        });

        return res.status(201).json({
            success: true,
            message: "Application submitted successfully.",
            application: populated
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "You have already applied for this opportunity."
            });
        }
        console.error("applyForOpportunity error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit application.",
            error: error.message
        });
    }
}

/**
 * GET /api/applications/my
 * Student retrieves all their own submitted applications
 */
async function getStudentApplications(req, res) {
    try {
        const applications = await Application.find({ studentId: req.user._id })
            .populate({
                path: "opportunityId",
                select: "title type location duration stipend status openPositions employerId",
                populate: {
                    path: "employerId",
                    select: "organisationName website address contactEmail"
                }
            })
            .sort({ appliedAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            count: applications.length,
            applications
        });
    } catch (error) {
        console.error("getStudentApplications error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve student applications.",
            error: error.message
        });
    }
}

/**
 * GET /api/applications/opportunity/:opportunityId
 * Employer / Admin / Coordinator reviews applicants for an opportunity
 */
async function getOpportunityApplicants(req, res) {
    try {
        const { opportunityId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(opportunityId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid opportunity ID format."
            });
        }

        const opportunity = await Opportunity.findById(opportunityId);
        if (!opportunity) {
            return res.status(404).json({
                success: false,
                message: "Opportunity not found."
            });
        }

        // Ownership enforcement for employers
        if (req.user.role === "EMPLOYER_ADMIN") {
            let employer = await Employer.findOne({
                $or: [
                    { primaryAdminId: req.user._id },
                    ...(req.user.employerId ? [{ _id: req.user.employerId }] : []),
                    { contactEmail: req.user.email.toLowerCase() }
                ]
            });

            const isOrgMatch = employer && opportunity.employerId.toString() === employer._id.toString();
            const isDirectUserMatch = opportunity.employerId.toString() === req.user._id.toString();

            if (!isOrgMatch && !isDirectUserMatch) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You can only view applicants for opportunities posted by your organization."
                });
            }
        }

        const applications = await Application.find({ opportunityId })
            .populate("studentId", "name email department universityId uid registrationNumber cgpa")
            .sort({ appliedAt: -1 })
            .lean();

        // Enrich with verified academic profile (from demo university database or user profile)
        let enrichedApplications = applications;
        try {
            const conn = await getDemoConnection();
            const DemoStudent = getDemoStudentModel(conn);

            const regNos = applications
                .map(a => a.studentId?.universityId || a.studentId?.registrationNumber)
                .filter(Boolean);

            const recordMap = {};
            if (regNos.length > 0) {
                const demoRecords = await DemoStudent.find({
                    registrationNumber: { $in: regNos }
                }).lean();

                demoRecords.forEach(r => {
                    recordMap[r.registrationNumber] = r;
                });
            }

            enrichedApplications = applications.map(app => {
                const regNo = app.studentId?.universityId || app.studentId?.registrationNumber;
                const demoRec = regNo ? recordMap[regNo] : null;
                const student = app.studentId || {};

                const academicProfile = demoRec
                    ? {
                          registrationNumber: demoRec.registrationNumber,
                          studentId: demoRec.registrationNumber,
                          cgpa: demoRec.cgpa,
                          semester: demoRec.semester,
                          branch: demoRec.branch,
                          major: demoRec.branch,
                          department: demoRec.branch,
                          academicStatus: demoRec.academicStatus,
                          isDemoVerified: true
                      }
                    : {
                          registrationNumber: student.registrationNumber || student.universityId || "—",
                          studentId: student.universityId || student.registrationNumber || "—",
                          cgpa: student.cgpa !== undefined && student.cgpa !== null ? student.cgpa : "—",
                          branch: student.department || "Engineering",
                          major: student.department || "Engineering",
                          department: student.department || "Engineering",
                          academicStatus: "ACTIVE",
                          isDemoVerified: false
                      };

                return {
                    ...app,
                    academicProfile,
                    demoAcademicProfile: academicProfile
                };
            });
        } catch {
            // Non-blocking fallback using student User record
            enrichedApplications = applications.map(app => {
                const student = app.studentId || {};
                const academicProfile = {
                    registrationNumber: student.registrationNumber || student.universityId || "—",
                    studentId: student.universityId || student.registrationNumber || "—",
                    cgpa: student.cgpa !== undefined && student.cgpa !== null ? student.cgpa : "—",
                    branch: student.department || "Engineering",
                    major: student.department || "Engineering",
                    department: student.department || "Engineering",
                    academicStatus: "ACTIVE",
                    isDemoVerified: false
                };
                return {
                    ...app,
                    academicProfile,
                    demoAcademicProfile: academicProfile
                };
            });
        }

        return res.status(200).json({
            success: true,
            count: enrichedApplications.length,
            opportunity: {
                id: opportunity._id,
                _id: opportunity._id,
                title: opportunity.title,
                type: opportunity.type,
                status: opportunity.status,
                openPositions: opportunity.openPositions || opportunity.openings || 1
            },
            applications: enrichedApplications,
            applicants: enrichedApplications
        });
    } catch (error) {
        console.error("getOpportunityApplicants error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve applicants.",
            error: error.message
        });
    }
}

/**
 * PATCH /api/applications/:id/status
 * Employer updates application status (e.g. SHORTLISTED, OFFERED, REJECTED)
 */
async function updateApplicationStatus(req, res) {
    try {
        const { id } = req.params;
        const { status, reviewNotes, feedback } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID format."
            });
        }

        const validStatuses = [
            "APPLIED",
            "SUBMITTED",
            "UNDER_REVIEW",
            "SHORTLISTED",
            "OFFERED",
            "ACCEPTED",
            "SELECTED",
            "REJECTED",
            "WITHDRAWN"
        ];

        if (!status || !validStatuses.includes(status.toUpperCase())) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Must be one of: ${validStatuses.join(", ")}.`
            });
        }

        const application = await Application.findById(id).populate("opportunityId");
        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found."
            });
        }

        // Ownership enforcement
        if (req.user.role === "EMPLOYER_ADMIN") {
            let employer = await Employer.findOne({
                $or: [
                    { primaryAdminId: req.user._id },
                    ...(req.user.employerId ? [{ _id: req.user.employerId }] : []),
                    { contactEmail: req.user.email.toLowerCase() }
                ]
            });

            const oppEmployerId = application.opportunityId?.employerId?.toString();
            const isOrgMatch = employer && oppEmployerId === employer._id.toString();
            const isDirectUserMatch = oppEmployerId === req.user._id.toString();

            if (!isOrgMatch && !isDirectUserMatch) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You can only update applications for your own opportunities."
                });
            }
        }

        const previousStatus = application.status;
        application.status = status.toUpperCase();
        const effectiveNotes = reviewNotes !== undefined ? reviewNotes : feedback;
        if (effectiveNotes !== undefined) {
            application.reviewNotes = effectiveNotes ? String(effectiveNotes).trim() : "";
        }

        await application.save();

        const populatedApp = await Application.findById(application._id)
            .populate("studentId", "name email department universityId")
            .lean();

        // If offer extended, ensure Offer document exists
        let generatedOffer = null;
        if (application.status === "OFFERED") {
            const opp = application.opportunityId;
            const existingOffer = await Offer.findOne({ applicationId: application._id });
            if (!existingOffer) {
                generatedOffer = await Offer.create({
                    applicationId: application._id,
                    studentId: application.studentId,
                    opportunityId: opp._id,
                    employerId: opp.employerId,
                    status: "PENDING",
                    stipend: opp.stipend || { amount: 0, currency: "INR", period: "MONTHLY" },
                    offeredAt: new Date()
                });
            } else {
                generatedOffer = existingOffer;
            }
        }

        await AuditEntry.create({
            actorId: req.user._id,
            action: "APPLICATION_STATUS_UPDATED",
            entityType: "Application",
            entityId: application._id,
            details: {
                opportunityId: application.opportunityId?._id || application.opportunityId,
                studentId: application.studentId,
                previousStatus,
                newStatus: application.status,
                reviewNotes: effectiveNotes ? String(effectiveNotes).trim() : undefined,
                offerId: generatedOffer?._id || undefined
            },
            ipAddress: req.ip || req.connection?.remoteAddress
        });

        return res.status(200).json({
            success: true,
            message: `Application status updated to '${application.status}'.`,
            application: populatedApp || application,
            offer: generatedOffer
        });
    } catch (error) {
        console.error("updateApplicationStatus error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update application status.",
            error: error.message
        });
    }
}

/**
 * POST /api/applications/:id/accept-offer
 * Student accepts formal placement offer
 */
async function acceptOffer(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID format."
            });
        }

        const application = await Application.findById(id).populate("opportunityId");
        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found."
            });
        }

        if (application.studentId.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You can only accept offers for your own applications."
            });
        }

        if (application.status !== "OFFERED") {
            return res.status(400).json({
                success: false,
                message: `Cannot accept offer. Application status is '${application.status}', expected 'OFFERED'.`
            });
        }

        application.status = "ACCEPTED";
        await application.save();

        let offer = await Offer.findOne({ applicationId: application._id });
        if (!offer) {
            offer = await Offer.create({
                applicationId: application._id,
                studentId: req.user._id,
                opportunityId: application.opportunityId._id,
                employerId: application.opportunityId.employerId,
                status: "ACCEPTED",
                stipend: application.opportunityId.stipend || { amount: 0, currency: "INR", period: "MONTHLY" },
                offeredAt: new Date(),
                acceptedAt: new Date()
            });
        } else {
            offer.status = "ACCEPTED";
            offer.acceptedAt = new Date();
            await offer.save();
        }

        // Auto-generate tripartite agreement if not already created
        let agreement = await Agreement.findOne({ offerId: offer._id });
        if (!agreement) {
            const empDoc = await Employer.findById(offer.employerId);
            const employerSignerId = empDoc?.primaryAdminId || offer.employerId;
            const studentUser = await User.findById(offer.studentId);
            let faculty = null;
            if (studentUser && studentUser.department) {
                faculty = await User.findOne({
                    role: "FACULTY_SUPERVISOR",
                    department: studentUser.department,
                    isActive: true
                });
            }
            if (!faculty) {
                faculty = await User.findOne({
                    role: "FACULTY_SUPERVISOR",
                    $or: [{ uid: "FAC-000001" }, { email: "shreyarawat72@gmail.com" }],
                    isActive: true
                });
            }
            if (!faculty) {
                faculty = await User.findOne({ role: "FACULTY_SUPERVISOR", isActive: true }).sort({ uid: 1 });
            }
            if (faculty) {
                agreement = await Agreement.create({
                    offerId: offer._id,
                    studentId: offer.studentId,
                    employerId: offer.employerId,
                    facultySupervisorId: faculty._id,
                    templateVersion: "v1.0-NEP2020",
                    status: "PENDING_SIGNATURE"
                });
                await Signature.insertMany([
                    { agreementId: agreement._id, signerId: offer.studentId, signerRole: "STUDENT", status: "PENDING" },
                    { agreementId: agreement._id, signerId: employerSignerId, signerRole: "EMPLOYER_ADMIN", status: "PENDING" },
                    { agreementId: agreement._id, signerId: faculty._id, signerRole: "FACULTY_SUPERVISOR", status: "PENDING" }
                ]);
            }
        }

        await AuditEntry.create({
            actorId: req.user._id,
            action: "OFFER_ACCEPTED",
            entityType: "Offer",
            entityId: offer._id,
            details: {
                applicationId: application._id,
                studentId: req.user._id,
                opportunityId: application.opportunityId?._id || application.opportunityId,
                agreementId: agreement?._id || undefined
            },
            ipAddress: req.ip || req.connection?.remoteAddress
        });

        return res.status(200).json({
            success: true,
            message: "Placement offer accepted! Tripartite agreement has been initiated and is awaiting signatures.",
            application,
            offer,
            agreement: agreement || null
        });
    } catch (error) {
        console.error("acceptOffer error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to accept offer.",
            error: error.message
        });
    }
}

/**
 * POST /api/applications/:id/decline-offer
 * Student declines a formal placement offer
 */
async function declineOffer(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID format."
            });
        }

        const application = await Application.findById(id).populate("opportunityId");
        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found."
            });
        }

        if (application.studentId.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: You can only decline offers for your own applications."
            });
        }

        if (application.status !== "OFFERED") {
            return res.status(400).json({
                success: false,
                message: `Cannot decline offer. Application status is '${application.status}', expected 'OFFERED'.`
            });
        }

        application.status = "REJECTED";
        await application.save();

        const offer = await Offer.findOne({ applicationId: application._id });
        if (offer && offer.status === "PENDING") {
            offer.status = "DECLINED";
            offer.rejectedAt = new Date();
            await offer.save();
        }

        if (offer) {
            await AuditEntry.create({
                actorId: req.user._id,
                action: "OFFER_DECLINED",
                entityType: "Offer",
                entityId: offer._id,
                details: {
                    applicationId: application._id,
                    studentId: req.user._id,
                    opportunityId: application.opportunityId?._id || application.opportunityId
                },
                ipAddress: req.ip || req.connection?.remoteAddress
            });
        }

        return res.status(200).json({
            success: true,
            message: "Placement offer declined.",
            application,
            offer: offer || null
        });
    } catch (error) {
        console.error("declineOffer error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to decline offer.",
            error: error.message
        });
    }
}

/**
 * GET /api/applications/:id/offer
 * Student fetches the Offer document linked to their application
 */
async function getApplicationOffer(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID format."
            });
        }

        const application = await Application.findById(id).populate({
            path: "opportunityId",
            select: "title type location stipend duration employerId",
            populate: { path: "employerId", select: "organisationName companyName name website contactEmail" }
        });

        if (!application) {
            return res.status(404).json({ success: false, message: "Application not found." });
        }

        // Only the owning student, or admin/coordinator, may read this
        const isOwner = application.studentId.toString() === req.user._id.toString();
        const isElevated = ["ADMIN", "INTERNSHIP_COORDINATOR"].includes(req.user.role);
        if (!isOwner && !isElevated) {
            return res.status(403).json({ success: false, message: "Forbidden." });
        }

        let offer = await Offer.findOne({ applicationId: application._id });

        // Lazy-create offer stub if application is in OFFERED state but Offer doc doesn't exist yet
        if (!offer && application.status === "OFFERED") {
            const opp = application.opportunityId;
            offer = await Offer.create({
                applicationId: application._id,
                studentId: application.studentId,
                opportunityId: opp._id,
                employerId: opp.employerId?._id || opp.employerId,
                status: "PENDING",
                stipend: opp.stipend || { amount: 0, currency: "INR", period: "MONTHLY" },
                offeredAt: new Date()
            });
        }

        return res.status(200).json({
            success: true,
            offer: offer || null,
            application
        });
    } catch (error) {
        console.error("getApplicationOffer error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch offer.",
            error: error.message
        });
    }
}

/**
 * POST /api/applications/:id/withdraw
 * Student withdraws their own application
 */
async function withdrawApplication(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID format."
            });
        }

        const application = await Application.findOne({
            _id: id,
            studentId: req.user._id
        });

        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found or does not belong to you."
            });
        }

        if (["ACCEPTED", "SELECTED"].includes(application.status)) {
            return res.status(400).json({
                success: false,
                message: `Application has already been '${application.status}' and cannot be withdrawn.`
            });
        }

        application.status = "WITHDRAWN";
        await application.save();

        return res.status(200).json({
            success: true,
            message: "Application withdrawn successfully.",
            application
        });
    } catch (error) {
        console.error("withdrawApplication error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to withdraw application.",
            error: error.message
        });
    }
}

module.exports = {
    applyForOpportunity,
    getStudentApplications,
    getOpportunityApplicants,
    updateApplicationStatus,
    acceptOffer,
    declineOffer,
    getApplicationOffer,
    withdrawApplication
};
