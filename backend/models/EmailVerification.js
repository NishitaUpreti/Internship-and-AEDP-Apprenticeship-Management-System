const mongoose = require("mongoose");

const emailVerificationSchema = new mongoose.Schema(
    {
        registrationNumber: {
            type: String,
            required: [true, "Registration number is required for verification"],
            unique: true,
            trim: true,
            index: true
        },
        email: {
            type: String,
            required: [true, "Email is required for verification"],
            lowercase: true,
            trim: true,
            index: true
        },
        otpHash: {
            type: String,
            default: null
        },
        expiresAt: {
            type: Date,
            required: true
        },
        attempts: {
            type: Number,
            default: 0
        },
        maxAttempts: {
            type: Number,
            default: 5
        },
        lastSentAt: {
            type: Date,
            default: Date.now
        },
        resendCooldownUntil: {
            type: Date,
            default: Date.now
        },
        isVerified: {
            type: Boolean,
            default: false
        },
        verifiedAt: {
            type: Date,
            default: null
        },
        verificationToken: {
            type: String,
            default: null,
            index: true
        },
        tokenExpiresAt: {
            type: Date,
            default: null
        },
        academicProfile: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        }
    },
    {
        timestamps: true,
        collection: "email_verifications"
    }
);

// TTL index to auto-clean verification documents after 24 hours
emailVerificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

const EmailVerification = mongoose.models.EmailVerification || mongoose.model("EmailVerification", emailVerificationSchema);

module.exports = EmailVerification;
