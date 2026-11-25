const mongoose = require("mongoose");

const STAFF_ACCESS_REQUEST_STATUSES = [
    "PENDING",
    "APPROVED",
    "REJECTED"
];

const ALLOWED_STAFF_ROLES = [
    "FACULTY_SUPERVISOR",
    "INDUSTRY_SUPERVISOR"
];

const staffAccessRequestSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required: [true, "Full name is required"],
            trim: true,
            minlength: [2, "Name must be at least 2 characters"],
            maxlength: [100, "Name cannot exceed 100 characters"]
        },

        institutionalEmail: {
            type: String,
            required: [true, "Institutional / Work email is required"],
            lowercase: true,
            trim: true,
            match: [
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                "Please provide a valid institutional email address"
            ],
            index: true
        },

        requestedRole: {
            type: String,
            enum: ALLOWED_STAFF_ROLES,
            required: [true, "Requested role is required (FACULTY_SUPERVISOR or INDUSTRY_SUPERVISOR)"],
            index: true
        },

        department: {
            type: String,
            trim: true,
            default: ""
        },

        employeeId: {
            type: String,
            trim: true,
            default: ""
        },

        reason: {
            type: String,
            trim: true,
            maxlength: [1000, "Justification / reason cannot exceed 1000 characters"]
        },

        status: {
            type: String,
            enum: STAFF_ACCESS_REQUEST_STATUSES,
            default: "PENDING",
            index: true
        },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        reviewedAt: {
            type: Date,
            default: null
        },

        rejectionReason: {
            type: String,
            trim: true,
            default: null
        },

        invitationTokenHash: {
            type: String,
            select: false
        },

        invitationExpiresAt: {
            type: Date,
            default: null
        },

        activatedUserId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    {
        timestamps: true,
        collection: "staff_access_requests"
    }
);

staffAccessRequestSchema.index({ institutionalEmail: 1, status: 1 });
staffAccessRequestSchema.index({ createdAt: -1 });

const StaffAccessRequest = mongoose.models.StaffAccessRequest || mongoose.model(
    "StaffAccessRequest",
    staffAccessRequestSchema
);

module.exports = StaffAccessRequest;
