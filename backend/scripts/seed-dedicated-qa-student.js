/**
 * ==============================================================================
 * WorkLedger Functional QA — Phase 2.7: Dedicated QA Student Seeding Script
 * File: backend/scripts/seed-dedicated-qa-student.js
 *
 * Objective:
 * Safely, idempotently seed exactly ONE synthetic student record into the
 * simulated university database (university_demo) for QA registration testing.
 *
 * Configuration:
 * - Reads QA student email dynamically from process.env.QA_STUDENT_EMAIL.
 * - Does not hardcode email addresses in script logic.
 * - Enforces zero-conflict invariants across User and DemoStudent collections.
 *
 * Safety & Invariants:
 * - Never modifies production records or existing accounts.
 * - Never creates a User account.
 * - Never sends an email or generates an OTP.
 * - Completely idempotent: safe to execute repeatedly without duplicating data.
 * ==============================================================================
 */

const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const { getDemoConnection } = require("../config/demoDatabase");
const { getDemoStudentModel } = require("../models/demo/DemoStudent");
const User = require("../models/User");
const EmailVerification = require("../models/EmailVerification");
const Application = require("../models/Application");
const Resume = require("../models/Resume");
const Certificate = require("../models/Certificate");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function maskEmail(email) {
    if (!email || !email.includes("@")) return "N/A";
    const [local, domain] = email.split("@");
    if (local.length <= 2) return `${local[0]}*@${domain}`;
    return `${local[0]}${"*".repeat(Math.max(local.length - 2, 3))}${local[local.length - 1]}@${domain}`;
}

function resolveQaStudentEmail() {
    const rawEmail = process.env.QA_STUDENT_EMAIL ? process.env.QA_STUDENT_EMAIL.trim() : "";
    if (!rawEmail) {
        throw new Error("ABORT: QA_STUDENT_EMAIL configuration is missing or empty. Please set QA_STUDENT_EMAIL in the execution environment.");
    }

    const normalized = rawEmail.toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
        throw new Error(`ABORT: Provided QA_STUDENT_EMAIL '${rawEmail}' fails email validation format.`);
    }

    return normalized;
}

const QA_STUDENT_BASE_CONFIG = {
    registrationNumber: "12410164",
    fullName: "QA Test Student",
    branch: "Computer Science & Engineering",
    department: "School of Computer Science & Engineering",
    semester: 6,
    cgpa: 8.8,
    currentCgpa: 8.8,
    academicStatus: "ACTIVE",
    admissionYear: 2023,
    demoVerificationCode: "648210",
    isDemo: true,
    dataSource: "SIMULATED"
};

async function seedDedicatedQaStudent() {
    console.log("==============================================================================");
    console.log("WorkLedger QA: Dedicated QA Student Record Seeding (Phase 2.7)");
    console.log("==============================================================================");

    if (!process.env.MONGODB_URI) {
        throw new Error("ABORT: MONGODB_URI environment variable is not defined.");
    }

    // Resolve approved QA student email from configuration
    const targetEmail = resolveQaStudentEmail();
    console.log(`[CONFIG] QA_STUDENT_EMAIL successfully loaded: ${maskEmail(targetEmail)}`);

    const targetReg = QA_STUDENT_BASE_CONFIG.registrationNumber;

    // 1. Connect to main application database
    await mongoose.connect(process.env.MONGODB_URI);
    const mainDbName = mongoose.connection.name;
    console.log(`[CONNECTED] Main application database: ${mainDbName}`);

    // 2. Connect to simulated university database
    const demoConn = await getDemoConnection();
    const demoDbName = demoConn.name;
    console.log(`[CONNECTED] Simulated university database: ${demoDbName}`);

    // Verify target database is the simulated university database
    if (!demoDbName || !demoDbName.toLowerCase().includes("demo")) {
        throw new Error(`ABORT: Target demo database (${demoDbName}) does not indicate a simulated/demo database.`);
    }

    const DemoStudent = getDemoStudentModel(demoConn);

    // 3. Pre-flight Conflict Checks
    console.log(`[CHECK] Inspecting conflicts for Registration No: ${targetReg} & Masked Email: ${maskEmail(targetEmail)}`);

    // 3a. Check User collection in main database
    const existingUserByReg = await User.findOne({
        $or: [{ universityId: targetReg }, { registrationNumber: targetReg }]
    }).lean();
    if (existingUserByReg) {
        throw new Error(`ABORT: Registration number ${targetReg} is already claimed by an existing User account (${existingUserByReg._id}).`);
    }

    const existingUserByEmail = await User.findOne({ email: targetEmail }).lean();
    if (existingUserByEmail) {
        throw new Error(`ABORT: Email ${maskEmail(targetEmail)} is already registered to an existing User account (${existingUserByEmail._id}) [Role: ${existingUserByEmail.role}].`);
    }

    // 3b. Check EmailVerification collection
    const existingVerification = await EmailVerification.findOne({ registrationNumber: targetReg }).lean();
    if (existingVerification) {
        throw new Error(`ABORT: Pending EmailVerification record already exists for registration number ${targetReg}.`);
    }

    // 3c. Check Application, Resume, Certificate
    const existingApp = await Application.findOne({ studentRegistrationNumber: targetReg }).lean();
    if (existingApp) {
        throw new Error(`ABORT: Existing Application record conflicts with registration number ${targetReg}.`);
    }

    const existingResume = await Resume.findOne({ registrationNumber: targetReg }).lean();
    if (existingResume) {
        throw new Error(`ABORT: Existing Resume record conflicts with registration number ${targetReg}.`);
    }

    const existingCert = await Certificate.findOne({ registrationNumber: targetReg }).lean();
    if (existingCert) {
        throw new Error(`ABORT: Existing Certificate record conflicts with registration number ${targetReg}.`);
    }

    // 4. Check DemoStudent collection (Idempotency evaluation)
    const existingDemoStudent = await DemoStudent.findOne({
        $or: [
            { registrationNumber: targetReg },
            { email: targetEmail }
        ]
    }).lean();

    if (existingDemoStudent) {
        const isExactMatch =
            existingDemoStudent.registrationNumber === targetReg &&
            existingDemoStudent.email.toLowerCase().trim() === targetEmail &&
            existingDemoStudent.fullName === QA_STUDENT_BASE_CONFIG.fullName &&
            existingDemoStudent.academicStatus === QA_STUDENT_BASE_CONFIG.academicStatus;

        if (isExactMatch) {
            console.log("\n[STATUS] ALREADY_EXISTS — NO CHANGES");
            console.log("The approved dedicated QA student record is already present in DemoStudent with identical details.");
            console.log({
                _id: existingDemoStudent._id,
                registrationNumber: existingDemoStudent.registrationNumber,
                fullName: existingDemoStudent.fullName,
                email: maskEmail(existingDemoStudent.email),
                branch: existingDemoStudent.branch,
                semester: existingDemoStudent.semester,
                cgpa: existingDemoStudent.currentCgpa || existingDemoStudent.cgpa,
                academicStatus: existingDemoStudent.academicStatus,
                isDemo: existingDemoStudent.isDemo
            });

            await mongoose.disconnect();
            return {
                status: "ALREADY_EXISTS_NO_CHANGES",
                record: existingDemoStudent
            };
        } else {
            throw new Error(`ABORT: A DemoStudent record with registration number ${targetReg} or email ${maskEmail(targetEmail)} exists with conflicting data. Overwriting is strictly prohibited.`);
        }
    }

    // 5. Insert exactly ONE dedicated QA student record
    console.log(`[ACTION] Inserting dedicated synthetic student record into ${demoDbName}...`);
    const studentDataToInsert = {
        ...QA_STUDENT_BASE_CONFIG,
        email: targetEmail
    };

    const createdStudent = await DemoStudent.create(studentDataToInsert);

    console.log("\n[SUCCESS] Successfully seeded dedicated QA student record:");
    console.log({
        _id: createdStudent._id,
        registrationNumber: createdStudent.registrationNumber,
        fullName: createdStudent.fullName,
        email: maskEmail(createdStudent.email),
        branch: createdStudent.branch,
        semester: createdStudent.semester,
        cgpa: createdStudent.currentCgpa,
        academicStatus: createdStudent.academicStatus,
        isDemo: createdStudent.isDemo,
        dataSource: createdStudent.dataSource
    });

    // 6. Post-insertion verification: Verify NO user account was created
    const postUserCheck = await User.findOne({
        $or: [{ universityId: targetReg }, { email: targetEmail }]
    });
    if (postUserCheck) {
        throw new Error("CRITICAL SAFETY VIOLATION: User account was unexpectedly created during student seeding.");
    }
    console.log("\n[VERIFIED] User account created? NO (Clean pre-registration state guaranteed)");

    await mongoose.disconnect();
    return {
        status: "INSERTED",
        record: createdStudent
    };
}

if (require.main === module) {
    seedDedicatedQaStudent()
        .then(() => {
            console.log("==============================================================================");
            console.log("Phase 2.7 Seed Script Execution Finished Successfully.");
            console.log("==============================================================================");
            process.exit(0);
        })
        .catch(err => {
            console.error("\n[SCRIPT ABORTED WITH ERROR]:", err.message);
            process.exit(1);
        });
}

module.exports = { seedDedicatedQaStudent, QA_STUDENT_BASE_CONFIG };
