const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { USER_ROLES, USER_TYPES } = require("../config/roles");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
            minlength: [2, "Name must be at least 2 characters long"],
            maxlength: [100, "Name cannot exceed 100 characters"]
        },

        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
            match: [
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                "Please provide a valid email address"
            ]
        },

        passwordHash: {
            type: String,
            select: false
        },

        externalIdentityRef: {
            type: String,
            trim: true,
            required: [
                function () {
                    return this.userType === "EXTERNAL";
                },
                "External identity reference is required for external users"
            ]
        },

        role: {
            type: String,
            enum: {
                values: USER_ROLES,
                message: "{VALUE} is not a valid user role"
            },
            required: [true, "Role is required"]
        },

        userType: {
            type: String,
            enum: {
                values: USER_TYPES,
                message: "{VALUE} is not a valid user type"
            },
            required: [true, "User type is required"]
        },

        universityId: {
            type: String,
            trim: true,
            required: [
                function () {
                    return this.userType === "INTERNAL";
                },
                "University ID is required for internal users"
            ]
        },

        department: {
            type: String,
            trim: true
        },

        isActive: {
            type: Boolean,
            default: true
        },

        accountStatus: {
            type: String,
            enum: ["ACTIVE", "PENDING_APPROVAL", "SUSPENDED", "REJECTED"],
            default: "ACTIVE"
        },

        lastLogin: {
            type: Date,
            default: null
        },

        uid: {
            type: String,
            unique: true,
            sparse: true,
            trim: true,
            uppercase: true
        },

        registrationNumber: {
            type: String,
            trim: true
        },

        cgpa: {
            type: Number,
            min: [0, "CGPA cannot be negative"],
            max: [10, "CGPA cannot exceed 10.0"]
        }
    },
    {
        timestamps: true,
        collection: "users"
    }
);

userSchema.index({ role: 1 });
userSchema.index({ userType: 1 });
userSchema.index({ universityId: 1 });

// Static helper to generate enterprise UIDs across all 8 roles
userSchema.statics.generateNextUid = async function (role, registrationNumber) {
    if (role === "STUDENT" && registrationNumber) {
        return `STU-${String(registrationNumber).trim().toUpperCase()}`;
    }
    const rolePrefixes = {
        STUDENT: "STU",
        EMPLOYER_ADMIN: "EMP",
        INDUSTRY_SUPERVISOR: "INS",
        FACULTY_SUPERVISOR: "FAC",
        ADMIN: "ADM",
        HOD: "HOD",
        DEAN: "DEA",
        INTERNSHIP_COORDINATOR: "COORD"
    };
    const prefix = rolePrefixes[role] || "USR";

    // Find all users with this prefix to get the highest numerical suffix
    const regex = new RegExp(`^${prefix}-\\d+$`);
    const users = await this.find({ uid: regex }).select("uid").lean();
    let maxNum = 0;
    for (const u of users) {
        if (u.uid) {
            const parts = u.uid.split("-");
            const num = parseInt(parts[1], 10);
            if (!isNaN(num) && num > maxNum) {
                maxNum = num;
            }
        }
    }
    return `${prefix}-${String(maxNum + 1).padStart(6, "0")}`;
};

// Pre-validate hook to automatically assign UIDs and synchronize registration numbers
userSchema.pre("validate", async function () {
    if (this.role === "STUDENT") {
        if (!this.registrationNumber && this.universityId) {
            this.registrationNumber = this.universityId;
        } else if (!this.universityId && this.registrationNumber) {
            this.universityId = this.registrationNumber;
        }
    }

    if (!this.uid) {
        const regNo = this.registrationNumber || this.universityId;
        this.uid = await this.constructor.generateNextUid(this.role, this.role === "STUDENT" ? regNo : null);
    }
});

// Method to verify password against stored passwordHash
userSchema.methods.comparePassword = async function (candidatePassword) {
    if (!this.passwordHash) {
        return false;
    }
    return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Safe JSON serialization: remove passwordHash and internal fields
userSchema.methods.toJSON = function () {
    const userObj = this.toObject();
    delete userObj.passwordHash;
    delete userObj.__v;
    return userObj;
};

const User = mongoose.models.User || mongoose.model("User", userSchema);

module.exports = User;
