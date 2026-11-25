const mongoose = require("mongoose");

const resumeSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    applicationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Application",
        index: true
    },
    originalName: {
        type: String,
        required: true,
        trim: true
    },
    mimeType: {
        type: String,
        required: true,
        enum: {
            values: [
                "application/pdf",
                "application/msword",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            ],
            message: "Invalid file type. Only PDF, DOC, and DOCX files are allowed."
        }
    },
    sizeBytes: {
        type: Number,
        required: true
    },
    data: {
        type: Buffer,
        required: true
    },
    uploadedAt: {
        type: Date,
        default: Date.now
    }
}, { timestamps: false, collection: "resumes" });

resumeSchema.methods.toJSON = function () {
    const o = this.toObject();
    delete o.data;
    delete o.__v;
    return o;
};

const Resume = mongoose.models.Resume || mongoose.model("Resume", resumeSchema);

module.exports = Resume;
