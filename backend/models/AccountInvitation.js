const mongoose = require("mongoose");
const { USER_ROLES } = require("../config/roles");

const accountInvitationSchema = new mongoose.Schema(
    {
        email: {
            type: String,
            required: [true, "Invitation email is required"],
            lowercase: true,
            trim: true,
            index: true
        },

        role: {
            type: String,
            enum: USER_ROLES,
            required: [true, "Authorized role is required"]
        },

        tokenHash: {
            type: String,
            required: [true, "Token hash is required"],
            unique: true,
            index: true
        },

        requestType: {
            type: String,
            enum: ["EMPLOYER", "STAFF"],
            required: true
        },

        requestId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },

        expiresAt: {
            type: Date,
            required: true,
            index: true
        },

        isUsed: {
            type: Boolean,
            default: false,
            index: true
        },

        usedAt: {
            type: Date,
            default: null
        },

        createdUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        invitedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true,
        collection: "account_invitations"
    }
);

accountInvitationSchema.index({ email: 1, isUsed: 1 });

const AccountInvitation = mongoose.models.AccountInvitation || mongoose.model(
    "AccountInvitation",
    accountInvitationSchema
);

module.exports = AccountInvitation;
