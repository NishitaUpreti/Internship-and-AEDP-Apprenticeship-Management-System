const crypto = require("crypto");
const EmployerAccessRequest = require("../models/EmployerAccessRequest");
const StaffAccessRequest = require("../models/StaffAccessRequest");
const AccountInvitation = require("../models/AccountInvitation");
const { sendInvitationEmail, sendRejectionNoticeEmail } = require("../services/emailService");

/**
 * GET /api/admin/access-requests
 * Retrieves all employer and staff access requests with optional status filtering
 */
async function getAllAccessRequests(req, res) {
    try {
        const { status } = req.query;
        const filter = {};
        if (status && ["PENDING", "APPROVED", "REJECTED"].includes(status.toUpperCase())) {
            filter.status = status.toUpperCase();
        }

        const [employerRequests, staffRequests, pendingEmpCount, pendingStaffCount] = await Promise.all([
            EmployerAccessRequest.find(filter)
                .sort({ createdAt: -1 })
                .populate("reviewedBy", "name email role uid")
                .populate("activatedUserId", "name email role uid")
                .lean(),
            StaffAccessRequest.find(filter)
                .sort({ createdAt: -1 })
                .populate("reviewedBy", "name email role uid")
                .populate("activatedUserId", "name email role uid")
                .lean(),
            EmployerAccessRequest.countDocuments({ status: "PENDING" }),
            StaffAccessRequest.countDocuments({ status: "PENDING" })
        ]);

        return res.status(200).json({
            success: true,
            counts: {
                pendingEmployers: pendingEmpCount,
                pendingStaff: pendingStaffCount,
                totalPending: pendingEmpCount + pendingStaffCount
            },
            employerRequests,
            staffRequests
        });
    } catch (error) {
        console.error("getAllAccessRequests error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch access requests.",
            error: error.message
        });
    }
}

/**
 * Finds an access request by ID across both Employer and Staff collections
 */
async function findRequestById(id) {
    let reqDoc = await EmployerAccessRequest.findById(id);
    let type = "EMPLOYER";
    if (!reqDoc) {
        reqDoc = await StaffAccessRequest.findById(id);
        type = "STAFF";
    }
    return reqDoc ? { doc: reqDoc, type } : null;
}

/**
 * PATCH /api/admin/access-requests/:id/approve
 * Approves an access request, generates a secure single-use invitation token, and dispatches activation email
 */
async function approveAccessRequest(req, res) {
    try {
        const { id } = req.params;
        const found = await findRequestById(id);

        if (!found) {
            return res.status(404).json({
                success: false,
                message: "Access request not found."
            });
        }

        const { doc: requestDoc, type: requestType } = found;

        if (requestDoc.status === "APPROVED") {
            return res.status(400).json({
                success: false,
                message: "This request has already been approved."
            });
        }

        if (requestDoc.status === "REJECTED") {
            return res.status(400).json({
                success: false,
                message: "Cannot approve a request that has already been rejected."
            });
        }

        const isEmployer = requestType === "EMPLOYER";
        const email = isEmployer ? requestDoc.officialEmail : requestDoc.institutionalEmail;
        const recipientName = isEmployer ? requestDoc.contactPersonName : requestDoc.fullName;
        const targetRole = isEmployer ? "EMPLOYER_ADMIN" : requestDoc.requestedRole;

        // Generate cryptographically secure unguessable 32-byte token
        const rawToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours validity

        // Invalidate any prior active invitations for this request
        await AccountInvitation.updateMany(
            { requestId: requestDoc._id, isUsed: false },
            { $set: { isUsed: true, usedAt: new Date() } }
        );

        // Create new AccountInvitation record
        const invitation = await AccountInvitation.create({
            email,
            role: targetRole,
            tokenHash,
            requestType,
            requestId: requestDoc._id,
            metadata: {
                fullName: recipientName,
                name: recipientName,
                companyName: isEmployer ? requestDoc.companyName : undefined,
                department: isEmployer ? requestDoc.companyName : requestDoc.department,
                phone: requestDoc.phone,
                employeeId: requestDoc.employeeId
            },
            expiresAt,
            isUsed: false,
            invitedBy: req.user._id
        });

        // Update request document
        requestDoc.status = "APPROVED";
        requestDoc.reviewedBy = req.user._id;
        requestDoc.reviewedAt = new Date();
        requestDoc.invitationTokenHash = tokenHash;
        requestDoc.invitationExpiresAt = expiresAt;
        await requestDoc.save();

        const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
        const invitationUrl = `${frontendUrl}/activate?token=${rawToken}`;

        // Send activation email
        const emailResult = await sendInvitationEmail({
            to: email,
            recipientName,
            role: targetRole,
            invitationUrl,
            companyName: isEmployer ? requestDoc.companyName : undefined
        });

        return res.status(200).json({
            success: true,
            message: `Access request approved successfully. Activation invitation has been sent to ${email}.`,
            status: "APPROVED",
            invitationUrl,
            invitationId: invitation._id,
            emailDeliveryStatus: emailResult.status
        });
    } catch (error) {
        console.error("approveAccessRequest error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to approve access request.",
            error: error.message
        });
    }
}

/**
 * PATCH /api/admin/access-requests/:id/reject
 * Rejects an access request and records the required rejection reason
 */
async function rejectAccessRequest(req, res) {
    try {
        const { id } = req.params;
        const { rejectionReason } = req.body;

        const trimmedReason = (rejectionReason || "").trim();
        if (!trimmedReason || trimmedReason.length < 3) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: A meaningful rejection reason (at least 3 characters) is required."
            });
        }

        const found = await findRequestById(id);
        if (!found) {
            return res.status(404).json({
                success: false,
                message: "Access request not found."
            });
        }

        const { doc: requestDoc, type: requestType } = found;

        if (requestDoc.status === "REJECTED") {
            return res.status(400).json({
                success: false,
                message: "This request has already been rejected."
            });
        }

        requestDoc.status = "REJECTED";
        requestDoc.rejectionReason = trimmedReason;
        requestDoc.reviewedBy = req.user._id;
        requestDoc.reviewedAt = new Date();
        await requestDoc.save();

        const isEmployer = requestType === "EMPLOYER";
        const email = isEmployer ? requestDoc.officialEmail : requestDoc.institutionalEmail;
        const recipientName = isEmployer ? requestDoc.contactPersonName : requestDoc.fullName;
        const targetRole = isEmployer ? "EMPLOYER_ADMIN" : requestDoc.requestedRole;

        // Dispatch polite notification email
        await sendRejectionNoticeEmail({
            to: email,
            recipientName,
            role: targetRole,
            rejectionReason: trimmedReason,
            companyName: isEmployer ? requestDoc.companyName : undefined
        });

        return res.status(200).json({
            success: true,
            message: "Access request rejected successfully.",
            status: "REJECTED",
            rejectionReason: trimmedReason
        });
    } catch (error) {
        console.error("rejectAccessRequest error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to reject access request.",
            error: error.message
        });
    }
}

module.exports = {
    getAllAccessRequests,
    approveAccessRequest,
    rejectAccessRequest
};
