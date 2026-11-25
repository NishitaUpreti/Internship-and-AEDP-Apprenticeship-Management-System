const mongoose = require("mongoose");

const EMPLOYER_ACCESS_REQUEST_STATUSES = [
    "PENDING",
    "APPROVED",
    "REJECTED"
];

const employerAccessRequestSchema = new mongoose.Schema(
    {
        companyName: {
            type: String,
            required: [true, "Company / Organisation name is required"],
            trim: true,
            minlength: [2, "Company name must be at least 2 characters"],
            maxlength: [200, "Company name cannot exceed 200 characters"]
        },

        contactPersonName: {
            type: String,
            required: [true, "Contact person name is required"],
            trim: true,
            minlength: [2, "Contact name must be at least 2 characters"],
            maxlength: [100, "Contact name cannot exceed 100 characters"]
        },

        officialEmail: {
            type: String,
            required: [true, "Official company email is required"],
            lowercase: true,
            trim: true,
            match: [
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                "Please provide a valid official email address"
            ],
            index: true
        },

        phone: {
            type: String,
            required: [true, "Contact phone number is required"],
            trim: true
        },

        website: {
            type: String,
            trim: true
        },

        description: {
            type: String,
            trim: true,
            maxlength: [2000, "Company description cannot exceed 2000 characters"]
        },

        verificationDetails: {
            type: String,
            trim: true,
            maxlength: [1000, "Verification details cannot exceed 1000 characters"]
        },

        status: {
            type: String,
            enum: EMPLOYER_ACCESS_REQUEST_STATUSES,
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
        collection: "employer_access_requests"
    }
);

employerAccessRequestSchema.index({ officialEmail: 1, status: 1 });
employerAccessRequestSchema.index({ createdAt: -1 });

const EmployerAccessRequest = mongoose.models.EmployerAccessRequest || mongoose.model(
    "EmployerAccessRequest",
    employerAccessRequestSchema
);

module.exports = EmployerAccessRequest;
