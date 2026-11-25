const User = require("../models/User");
const EmployerAccessRequest = require("../models/EmployerAccessRequest");
const StaffAccessRequest = require("../models/StaffAccessRequest");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/access-requests/employer
 * Public submission of organization access request
 */
async function submitEmployerRequest(req, res) {
    try {
        const {
            companyName,
            contactPersonName,
            officialEmail,
            phone,
            website,
            description,
            verificationDetails
        } = req.body;

        const trimmedCompany = (companyName || "").trim();
        const trimmedContact = (contactPersonName || "").trim();
        const trimmedEmail = (officialEmail || "").toLowerCase().trim();
        const trimmedPhone = (phone || "").trim();

        if (!trimmedCompany || trimmedCompany.length < 2) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Company / Organisation name must be at least 2 characters."
            });
        }

        if (!trimmedContact || trimmedContact.length < 2) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Contact person name must be at least 2 characters."
            });
        }

        if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Please provide a valid official company email address."
            });
        }

        if (!trimmedPhone) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Phone number is required for organization verification."
            });
        }

        // Check if an active account already exists with this email
        const existingUser = await User.findOne({ email: trimmedEmail });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email address already exists. Please log in instead."
            });
        }

        // Prevent duplicate pending requests for the same email
        const existingPending = await EmployerAccessRequest.findOne({
            officialEmail: trimmedEmail,
            status: "PENDING"
        });

        if (existingPending) {
            return res.status(409).json({
                success: false,
                message: "A pending access request for this official email is already awaiting administrative review. Please allow 1-2 business days for review."
            });
        }

        const newRequest = await EmployerAccessRequest.create({
            companyName: trimmedCompany,
            contactPersonName: trimmedContact,
            officialEmail: trimmedEmail,
            phone: trimmedPhone,
            website: (website || "").trim(),
            description: (description || "").trim(),
            verificationDetails: (verificationDetails || "").trim(),
            status: "PENDING"
        });

        return res.status(201).json({
            success: true,
            message: "Your organization access request has been submitted successfully. It is currently awaiting administrative approval.",
            requestId: newRequest._id,
            status: "PENDING"
        });
    } catch (error) {
        console.error("submitEmployerRequest error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit organization access request.",
            error: error.message
        });
    }
}

/**
 * POST /api/access-requests/staff
 * Public submission of institutional staff / supervisor access request
 */
async function submitStaffRequest(req, res) {
    try {
        const {
            fullName,
            institutionalEmail,
            requestedRole,
            department,
            employeeId,
            reason
        } = req.body;

        const trimmedName = (fullName || "").trim();
        const trimmedEmail = (institutionalEmail || "").toLowerCase().trim();
        const rawRole = (requestedRole || "").trim().toUpperCase();

        const roleMapping = {
            FACULTY: "FACULTY_SUPERVISOR",
            FACULTY_SUPERVISOR: "FACULTY_SUPERVISOR",
            SUPERVISOR: "INDUSTRY_SUPERVISOR",
            INDUSTRY_SUPERVISOR: "INDUSTRY_SUPERVISOR"
        };
        const canonicalRole = roleMapping[rawRole];

        if (!trimmedName || trimmedName.length < 2) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Full name must be at least 2 characters."
            });
        }

        if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Please provide a valid institutional email address."
            });
        }

        if (!canonicalRole) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Requested role must be either FACULTY_SUPERVISOR or INDUSTRY_SUPERVISOR.",
                allowedRoles: ["FACULTY_SUPERVISOR", "INDUSTRY_SUPERVISOR"]
            });
        }

        const trimmedDept = (department || "").trim();
        if (!trimmedDept) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Academic department or organization affiliation is required."
            });
        }

        // Check if an active account already exists with this email
        const existingUser = await User.findOne({ email: trimmedEmail });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this institutional email already exists. Please log in instead."
            });
        }

        // Prevent duplicate pending requests for the same email
        const existingPending = await StaffAccessRequest.findOne({
            institutionalEmail: trimmedEmail,
            status: "PENDING"
        });

        if (existingPending) {
            return res.status(409).json({
                success: false,
                message: "A pending staff access request for this email address is already under administrative review."
            });
        }

        const newRequest = await StaffAccessRequest.create({
            fullName: trimmedName,
            institutionalEmail: trimmedEmail,
            requestedRole: canonicalRole,
            department: trimmedDept,
            employeeId: (employeeId || "").trim(),
            reason: (reason || "").trim(),
            status: "PENDING"
        });

        return res.status(201).json({
            success: true,
            message: "Your staff access request has been submitted successfully and is awaiting institutional authorization.",
            requestId: newRequest._id,
            status: "PENDING"
        });
    } catch (error) {
        console.error("submitStaffRequest error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit staff access request.",
            error: error.message
        });
    }
}

module.exports = {
    submitEmployerRequest,
    submitStaffRequest
};
