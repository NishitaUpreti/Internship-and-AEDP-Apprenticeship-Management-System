const mongoose = require("mongoose");

const CERTIFICATE_STATUSES = [
    "PENDING",
    "ISSUED",
    "REVOKED"
];

const certificateSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        agreementId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agreement",
            required: true
        },
        certificateNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },
        issuedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        },
        issuedAt: {
            type: Date,
            default: null
        },
        document: {
            type: String,
            trim: true
        },
        status: {
            type: String,
            enum: CERTIFICATE_STATUSES,
            default: "PENDING",
            required: true
        },
        metadata: {
            studentName: { type: String, trim: true },
            registrationNumber: { type: String, trim: true },
            department: { type: String, trim: true },
            internshipTitle: { type: String, trim: true },
            employerName: { type: String, trim: true },
            startDate: { type: Date },
            endDate: { type: Date },
            totalHoursVerified: { type: Number, default: 0 },
            creditsEarned: { type: Number, default: 0 },
            evaluationScore: { type: Number, default: 0 },
            signatoryName: { type: String, trim: true },
            signatoryDesignation: { type: String, trim: true },
            verificationUrl: { type: String, trim: true }
        }
    },
    {
        timestamps: true,
        collection: "certificates"
    }
);

certificateSchema.index({ studentId: 1 });
certificateSchema.index({ agreementId: 1 });
certificateSchema.index({ status: 1 });

const Certificate = mongoose.models.Certificate || mongoose.model("Certificate", certificateSchema);

module.exports = Certificate;
