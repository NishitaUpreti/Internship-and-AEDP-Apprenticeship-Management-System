const mongoose = require("mongoose");
const Opportunity = require("../models/Opportunity");
const Employer = require("../models/Employer");
const Application = require("../models/Application");

/**
 * Helper to retrieve or provision an Employer document for an authenticated employer user
 * @param {object} user - Authenticated user document (role: EMPLOYER_ADMIN)
 * @returns {Promise<mongoose.Document>}
 */
async function getOrCreateEmployerForUser(user) {
    let employer = await Employer.findOne({ primaryAdminId: user._id });
    if (employer) return employer;

    // Fallback: check by contactEmail
    employer = await Employer.findOne({ contactEmail: user.email.toLowerCase() });
    if (employer) {
        if (!employer.primaryAdminId) {
            employer.primaryAdminId = user._id;
            await employer.save();
        }
        return employer;
    }

    // Auto-create initial verified employer record
    const orgName = user.name ? `${user.name.trim()} Org` : "Partner Enterprise";
    employer = await Employer.create({
        organisationName: orgName,
        description: "Accredited partner organization participating in the AEDP credit-mapped internship program.",
        website: "https://example.com",
        contactEmail: user.email.toLowerCase(),
        primaryAdminId: user._id,
        address: {
            street: "Technology Hub, Sector 5",
            city: "New Delhi",
            state: "Delhi",
            country: "India",
            postalCode: "110001"
        },
        verificationStatus: "VERIFIED",
        isActive: true
    });

    return employer;
}

/**
 * GET /api/opportunities
 * Browse and search opportunities with multi-criteria filtering
 */
async function getOpportunities(req, res) {
    try {
        const {
            search,
            type,
            status,
            department,
            location,
            minStipend,
            sortBy = "newest",
            limit = 50,
            page = 1
        } = req.query;

        const filter = {};

        // Status filter: Public and students default to 'OPEN' listings unless explicit
        if (status) {
            filter.status = status.toUpperCase();
        } else {
            filter.status = "OPEN";
        }

        // Type filter: INTERNSHIP or APPRENTICESHIP
        if (type) {
            filter.type = type.toUpperCase();
        }

        // Text search across title, description, and skills
        if (search && search.trim()) {
            const regex = new RegExp(search.trim(), "i");
            filter.$or = [
                { title: regex },
                { description: regex },
                { skills: { $in: [regex] } }
            ];
        }

        // Department eligibility filter
        if (department && department.trim()) {
            const deptRegex = new RegExp(department.trim(), "i");
            filter.$or = filter.$or || [];
            filter.$or.push(
                { "eligibility.departments": { $in: [deptRegex] } },
                { "eligibility.departments": { $size: 0 } } // Open to all departments
            );
        }

        // Location filter
        if (location && location.trim()) {
            filter.location = new RegExp(location.trim(), "i");
        }

        // Minimum stipend filter
        if (minStipend && !isNaN(Number(minStipend))) {
            filter["stipend.amount"] = { $gte: Number(minStipend) };
        }

        // Sorting options
        let sortCriteria = { createdAt: -1 };
        if (sortBy === "stipend") {
            sortCriteria = { "stipend.amount": -1, createdAt: -1 };
        } else if (sortBy === "deadline") {
            sortCriteria = { endDate: 1, createdAt: -1 };
        } else if (sortBy === "title") {
            sortCriteria = { title: 1 };
        }

        const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));
        const limitNum = Math.min(100, Number(limit));

        const [opportunities, total] = await Promise.all([
            Opportunity.find(filter)
                .populate("employerId", "organisationName website address contactEmail verificationStatus")
                .sort(sortCriteria)
                .skip(skip)
                .limit(limitNum)
                .lean(),
            Opportunity.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            count: opportunities.length,
            total,
            page: Number(page),
            pages: Math.ceil(total / limitNum) || 1,
            opportunities
        });
    } catch (error) {
        console.error("getOpportunities error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve opportunities.",
            error: error.message
        });
    }
}

/**
 * GET /api/opportunities/stats
 * Aggregated statistics for dashboards
 */
async function getOpportunityStats(req, res) {
    try {
        const [
            totalOpportunities,
            openOpportunities,
            internships,
            apprenticeships,
            totalApplications
        ] = await Promise.all([
            Opportunity.countDocuments(),
            Opportunity.countDocuments({ status: "OPEN" }),
            Opportunity.countDocuments({ type: "INTERNSHIP", status: "OPEN" }),
            Opportunity.countDocuments({ type: "APPRENTICESHIP", status: "OPEN" }),
            Application.countDocuments()
        ]);

        return res.status(200).json({
            success: true,
            stats: {
                totalOpportunities,
                openOpportunities,
                internships,
                apprenticeships,
                totalApplications
            }
        });
    } catch (error) {
        console.error("getOpportunityStats error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to calculate opportunity statistics.",
            error: error.message
        });
    }
}

/**
 * GET /api/opportunities/employer/my
 * Returns opportunities posted by the authenticated employer with applicant counts
 */
async function getEmployerOpportunities(req, res) {
    try {
        const employer = await getOrCreateEmployerForUser(req.user);

        const opportunities = await Opportunity.find({ employerId: employer._id })
            .sort({ createdAt: -1 })
            .lean();

        // Attach application count to each opportunity
        const oppIds = opportunities.map(o => o._id);
        const counts = await Application.aggregate([
            { $match: { opportunityId: { $in: oppIds } } },
            { $group: { _id: "$opportunityId", count: { $sum: 1 } } }
        ]);

        const countMap = {};
        counts.forEach(c => {
            countMap[c._id.toString()] = c.count;
        });

        const enriched = opportunities.map(opp => ({
            ...opp,
            applicantCount: countMap[opp._id.toString()] || 0,
            employer: {
                organisationName: employer.organisationName,
                website: employer.website
            }
        }));

        return res.status(200).json({
            success: true,
            count: enriched.length,
            opportunities: enriched
        });
    } catch (error) {
        console.error("getEmployerOpportunities error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch employer opportunities.",
            error: error.message
        });
    }
}

/**
 * GET /api/opportunities/:id
 * Retrieve details of a single opportunity
 */
async function getOpportunityById(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid opportunity ID format."
            });
        }

        const opportunity = await Opportunity.findById(id)
            .populate("employerId", "organisationName description website address contactEmail contactPhone verificationStatus")
            .lean();

        if (!opportunity) {
            return res.status(404).json({
                success: false,
                message: "Opportunity not found."
            });
        }

        // If authenticated user is a student, check if they have already applied
        let userApplication = null;
        if (req.user && req.user.role === "STUDENT") {
            const existingApp = await Application.findOne({
                opportunityId: id,
                studentId: req.user._id
            }).lean();

            if (existingApp) {
                userApplication = {
                    applied: true,
                    applicationId: existingApp._id,
                    status: existingApp.status,
                    appliedAt: existingApp.appliedAt
                };
            }
        }

        return res.status(200).json({
            success: true,
            opportunity,
            userApplication
        });
    } catch (error) {
        console.error("getOpportunityById error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve opportunity details.",
            error: error.message
        });
    }
}

/**
 * POST /api/opportunities
 * Create a new opportunity (EMPLOYER_ADMIN or ADMIN)
 */
async function createOpportunity(req, res) {
    try {
        const {
            title,
            description,
            type = "INTERNSHIP",
            skills,
            requirements,
            eligibility,
            location,
            locationType,
            duration,
            durationWeeks,
            startDate,
            endDate,
            applicationDeadline,
            stipend,
            openPositions,
            openings,
            status = "OPEN"
        } = req.body;

        if (!title || !String(title).trim()) {
            return res.status(400).json({
                success: false,
                message: "Opportunity title is required."
            });
        }

        if (!description || String(description).trim().length < 10) {
            return res.status(400).json({
                success: false,
                message: "Description must be at least 10 characters long."
            });
        }

        // Resolve or create employer record for caller
        const employer = await getOrCreateEmployerForUser(req.user);

        // Normalize skills array (supports req.body.skills or req.body.requirements.skills)
        let skillsArr = [];
        const rawSkills = skills || (requirements && requirements.skills);
        if (Array.isArray(rawSkills)) {
            skillsArr = rawSkills.map(s => String(s).trim()).filter(Boolean);
        } else if (typeof rawSkills === "string" && rawSkills.trim()) {
            skillsArr = rawSkills.split(",").map(s => s.trim()).filter(Boolean);
        }

        // Normalize eligibility object (supports req.body.eligibility or req.body.requirements)
        let eligibilityObj = {};
        const minCgpaRaw = (eligibility && eligibility.minCgpa !== undefined) ? eligibility.minCgpa : (requirements && requirements.minCgpa);
        const deptsRaw = (eligibility && Array.isArray(eligibility.departments)) ? eligibility.departments : [];
        const reqsText = (eligibility && eligibility.requirements) || (requirements && requirements.text);

        eligibilityObj = {
            departments: deptsRaw,
            minCgpa: minCgpaRaw !== undefined && minCgpaRaw !== "" && !isNaN(Number(minCgpaRaw)) ? Number(minCgpaRaw) : undefined,
            requirements: reqsText ? String(reqsText).trim() : undefined
        };

        // Normalize location: handles string, { city, state } object, or locationType
        let resolvedLocation = "Remote";
        if (typeof location === "string" && location.trim()) {
            resolvedLocation = location.trim();
        } else if (typeof location === "object" && location !== null) {
            const parts = [location.city, location.state].map(p => p ? String(p).trim() : "").filter(Boolean);
            if (parts.length > 0) {
                resolvedLocation = parts.join(", ");
            } else if (locationType === "REMOTE") {
                resolvedLocation = "Remote";
            } else if (locationType === "ON_SITE") {
                resolvedLocation = "On-Site";
            } else if (locationType === "HYBRID") {
                resolvedLocation = "Hybrid";
            }
        } else if (locationType) {
            resolvedLocation = locationType === "REMOTE" ? "Remote" : (locationType === "ON_SITE" ? "On-Site" : "Hybrid");
        }

        // Normalize duration (supports duration or durationWeeks)
        let resolvedDuration = "3 Months";
        if (duration && typeof duration === "string" && duration.trim()) {
            resolvedDuration = duration.trim();
        } else if (durationWeeks && !isNaN(Number(durationWeeks))) {
            resolvedDuration = `${Number(durationWeeks)} Weeks`;
        }

        // Normalize open positions (supports openPositions or openings)
        const resolvedPositions = Math.max(1, Number(openPositions || openings) || 1);

        // Normalize stipend (supports amount, currency, period or frequency)
        let stipendObj = { amount: 0, currency: "INR", period: "MONTHLY" };
        if (typeof stipend === "object" && stipend !== null) {
            stipendObj = {
                amount: !isNaN(Number(stipend.amount)) ? Number(stipend.amount) : 0,
                currency: stipend.currency || "INR",
                period: stipend.period || stipend.frequency || "MONTHLY"
            };
        } else if (typeof stipend === "number") {
            stipendObj = { amount: stipend, currency: "INR", period: "MONTHLY" };
        }

        const resolvedStartDate = startDate ? new Date(startDate) : undefined;
        const resolvedEndDate = endDate ? new Date(endDate) : (applicationDeadline ? new Date(applicationDeadline) : undefined);

        const newOpportunity = await Opportunity.create({
            employerId: employer._id,
            title: String(title).trim(),
            description: String(description).trim(),
            type: ["INTERNSHIP", "APPRENTICESHIP"].includes(String(type).toUpperCase()) ? String(type).toUpperCase() : "INTERNSHIP",
            skills: skillsArr,
            eligibility: eligibilityObj,
            location: resolvedLocation,
            duration: resolvedDuration,
            startDate: resolvedStartDate,
            endDate: resolvedEndDate,
            stipend: stipendObj,
            openPositions: resolvedPositions,
            status: ["DRAFT", "OPEN", "CLOSED", "CANCELLED", "ARCHIVED"].includes(String(status).toUpperCase()) ? String(status).toUpperCase() : "OPEN"
        });

        const populated = await Opportunity.findById(newOpportunity._id)
            .populate("employerId", "organisationName website address contactEmail");

        return res.status(201).json({
            success: true,
            message: "Opportunity created successfully.",
            opportunity: populated
        });
    } catch (error) {
        console.error("createOpportunity error:", error);
        const statusCode = error.name === "ValidationError" ? 400 : 500;
        return res.status(statusCode).json({
            success: false,
            message: error.name === "ValidationError" ? error.message : "Failed to create opportunity.",
            error: error.message
        });
    }
}

/**
 * PUT /api/opportunities/:id
 * Update an existing opportunity with ownership verification
 */
async function updateOpportunity(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid opportunity ID format."
            });
        }

        const opportunity = await Opportunity.findById(id);
        if (!opportunity) {
            return res.status(404).json({
                success: false,
                message: "Opportunity not found."
            });
        }

        // Ownership enforcement: Only the creating employer or an ADMIN can modify
        if (req.user.role !== "ADMIN") {
            const employer = await Employer.findOne({ primaryAdminId: req.user._id });
            if (!employer || opportunity.employerId.toString() !== employer._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You do not have permission to modify this opportunity."
                });
            }
        }

        if (req.body.title !== undefined) opportunity.title = String(req.body.title).trim();
        if (req.body.description !== undefined) opportunity.description = String(req.body.description).trim();
        if (req.body.type !== undefined) {
            opportunity.type = ["INTERNSHIP", "APPRENTICESHIP"].includes(String(req.body.type).toUpperCase())
                ? String(req.body.type).toUpperCase()
                : opportunity.type;
        }

        // Normalize skills
        const rawSkills = req.body.skills !== undefined ? req.body.skills : req.body.requirements?.skills;
        if (rawSkills !== undefined) {
            opportunity.skills = Array.isArray(rawSkills)
                ? rawSkills.map(s => String(s).trim()).filter(Boolean)
                : (typeof rawSkills === "string" ? rawSkills.split(",").map(s => s.trim()).filter(Boolean) : []);
        }

        // Normalize eligibility (supports req.body.eligibility or req.body.requirements)
        if (req.body.eligibility !== undefined || req.body.requirements?.minCgpa !== undefined) {
            const minCgpaRaw = req.body.eligibility?.minCgpa !== undefined ? req.body.eligibility.minCgpa : req.body.requirements?.minCgpa;
            const deptsRaw = Array.isArray(req.body.eligibility?.departments)
                ? req.body.eligibility.departments
                : (Array.isArray(req.body.requirements?.departments) ? req.body.requirements.departments : opportunity.eligibility?.departments || []);
            const reqsText = req.body.eligibility?.requirements || req.body.requirements?.text || opportunity.eligibility?.requirements;

            opportunity.eligibility = {
                departments: deptsRaw,
                minCgpa: minCgpaRaw !== undefined && minCgpaRaw !== "" && !isNaN(Number(minCgpaRaw)) ? Number(minCgpaRaw) : undefined,
                requirements: reqsText ? String(reqsText).trim() : undefined
            };
        }

        // Normalize location
        if (req.body.location !== undefined || req.body.locationType !== undefined) {
            if (typeof req.body.location === "string" && req.body.location.trim()) {
                opportunity.location = req.body.location.trim();
            } else if (typeof req.body.location === "object" && req.body.location !== null) {
                const parts = [req.body.location.city, req.body.location.state].map(p => p ? String(p).trim() : "").filter(Boolean);
                opportunity.location = parts.length > 0 ? parts.join(", ") : (req.body.locationType || "Remote");
            } else if (req.body.locationType) {
                opportunity.location = req.body.locationType === "REMOTE" ? "Remote" : (req.body.locationType === "ON_SITE" ? "On-Site" : "Hybrid");
            }
        }

        // Normalize duration
        if (req.body.duration !== undefined || req.body.durationWeeks !== undefined) {
            opportunity.duration = req.body.duration ? String(req.body.duration).trim() : `${Number(req.body.durationWeeks)} Weeks`;
        }

        // Normalize open positions
        if (req.body.openPositions !== undefined || req.body.openings !== undefined) {
            opportunity.openPositions = Math.max(1, Number(req.body.openPositions || req.body.openings) || 1);
        }

        // Normalize stipend
        if (req.body.stipend !== undefined) {
            if (typeof req.body.stipend === "object" && req.body.stipend !== null) {
                opportunity.stipend = {
                    amount: !isNaN(Number(req.body.stipend.amount)) ? Number(req.body.stipend.amount) : opportunity.stipend.amount,
                    currency: req.body.stipend.currency || opportunity.stipend.currency,
                    period: req.body.stipend.period || req.body.stipend.frequency || opportunity.stipend.period
                };
            }
        }

        if (req.body.startDate !== undefined) opportunity.startDate = req.body.startDate ? new Date(req.body.startDate) : undefined;
        if (req.body.endDate !== undefined) opportunity.endDate = req.body.endDate ? new Date(req.body.endDate) : undefined;

        if (req.body.status !== undefined) {
            const upStatus = String(req.body.status).toUpperCase();
            if (["DRAFT", "OPEN", "CLOSED", "CANCELLED", "ARCHIVED"].includes(upStatus)) {
                opportunity.status = upStatus;
            }
        }

        await opportunity.save();

        const updated = await Opportunity.findById(opportunity._id)
            .populate("employerId", "organisationName website address contactEmail");

        return res.status(200).json({
            success: true,
            message: "Opportunity updated successfully.",
            opportunity: updated
        });
    } catch (error) {
        console.error("updateOpportunity error:", error);
        const statusCode = error.name === "ValidationError" ? 400 : 500;
        return res.status(statusCode).json({
            success: false,
            message: error.name === "ValidationError" ? error.message : "Failed to update opportunity.",
            error: error.message
        });
    }
}

/**
 * DELETE /api/opportunities/:id
 * Deactivates or removes an opportunity with ownership enforcement
 */
async function deleteOpportunity(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid opportunity ID format."
            });
        }

        const opportunity = await Opportunity.findById(id);
        if (!opportunity) {
            return res.status(404).json({
                success: false,
                message: "Opportunity not found."
            });
        }

        // Ownership enforcement
        if (req.user.role !== "ADMIN") {
            const employer = await Employer.findOne({ primaryAdminId: req.user._id });
            if (!employer || opportunity.employerId.toString() !== employer._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden: You do not have permission to delete this opportunity."
                });
            }
        }

        // If applicants exist, close the opportunity instead of hard deleting to preserve referential integrity
        const appCount = await Application.countDocuments({ opportunityId: id });
        if (appCount > 0) {
            opportunity.status = "CLOSED";
            await opportunity.save();
            return res.status(200).json({
                success: true,
                message: "Opportunity status set to CLOSED because student applications exist.",
                opportunity
            });
        }

        await Opportunity.findByIdAndDelete(id);

        return res.status(200).json({
            success: true,
            message: "Opportunity deleted successfully."
        });
    } catch (error) {
        console.error("deleteOpportunity error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete opportunity.",
            error: error.message
        });
    }
}

module.exports = {
    getOpportunities,
    getOpportunityStats,
    getEmployerOpportunities,
    getOpportunityById,
    createOpportunity,
    updateOpportunity,
    deleteOpportunity,
    getOrCreateEmployerForUser
};
