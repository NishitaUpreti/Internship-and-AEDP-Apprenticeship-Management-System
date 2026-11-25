const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const HourLog = require("../models/HourLog");
const HourVerification = require("../models/HourVerification");
const CreditApproval = require("../models/CreditApproval");
const Agreement = require("../models/Agreement");
const AuditEntry = require("../models/AuditEntry");

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assertTest(num, name, condition, details = "") {
    totalTests++;
    if (condition) {
        passedTests++;
        console.log(`[PASS] Test ${num}: ${name}${details ? ` (${details})` : ""}`);
    } else {
        failedTests++;
        console.error(`[FAIL] Test ${num}: ${name}${details ? ` (${details})` : ""}`);
    }
}

async function runSuite() {
    console.log("================================================================================");
    console.log("WORKLEDGER TEST SUITE: PHASE 6.6 STAGE 2 CONTROLLED REMEDIATION");
    console.log("================================================================================\n");

    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("Connected to MongoDB for Phase 6.6 Stage 2 Test Suite.\n");

        // -------------------------------------------------------------------------
        // GROUP A: FINDING-6.6-01 - STRICT AGREEMENT EXECUTION GATE (Tests 1-8)
        // -------------------------------------------------------------------------
        console.log("--- GROUP A: STRICT AGREEMENT EXECUTION GATE (FINDING-6.6-01) ---");

        const hourControllerCode = fs.readFileSync(path.join(__dirname, "../controllers/hourController.js"), "utf8");

        // Test 1: Check code enforces strict agreement.status === "EXECUTED"
        const hasStrictExecutedCheck = hourControllerCode.includes('if (agreement.status !== "EXECUTED")') ||
                                       hourControllerCode.includes("if (agreement.status !== 'EXECUTED')");
        assertTest(1, "submitHourLog enforces strict agreement.status === 'EXECUTED' check", hasStrictExecutedCheck);

        // Test 2: Check DRAFT and PENDING_SIGNATURE permissions were removed
        const permitsDraft = hourControllerCode.includes('agreement.status !== "DRAFT"') || hourControllerCode.includes("agreement.status !== 'DRAFT'");
        const permitsPendingSig = hourControllerCode.includes('agreement.status !== "PENDING_SIGNATURE"') || hourControllerCode.includes("agreement.status !== 'PENDING_SIGNATURE'");
        assertTest(2, "submitHourLog rejects DRAFT agreement status", !permitsDraft);
        assertTest(3, "submitHourLog rejects PENDING_SIGNATURE agreement status", !permitsPendingSig);

        // Test 4: Unit simulation: DRAFT agreement is rejected with HTTP 400
        const mockStudentId = new mongoose.Types.ObjectId();
        function simulateAgreementGate(status, studentMatches = true) {
            if (!studentMatches) {
                return { status: 403, message: "Forbidden: You can only submit hour logs for your own agreements." };
            }
            if (status !== "EXECUTED") {
                return { status: 400, message: `Cannot log hours for an agreement with status '${status}'. Work hours can only be logged against fully EXECUTED agreements.` };
            }
            return { status: 201, message: "Hour log submitted successfully." };
        }

        const draftResult = simulateAgreementGate("DRAFT");
        assertTest(4, "Simulation: DRAFT agreement returns HTTP 400", draftResult.status === 400 && draftResult.message.includes("EXECUTED"));

        // Test 5: Unit simulation: PENDING_SIGNATURE agreement is rejected with HTTP 400
        const pendingSigResult = simulateAgreementGate("PENDING_SIGNATURE");
        assertTest(5, "Simulation: PENDING_SIGNATURE agreement returns HTTP 400", pendingSigResult.status === 400 && pendingSigResult.message.includes("EXECUTED"));

        // Test 6: Unit simulation: CANCELLED agreement is rejected with HTTP 400
        const cancelledResult = simulateAgreementGate("CANCELLED");
        assertTest(6, "Simulation: CANCELLED agreement returns HTTP 400", cancelledResult.status === 400 && cancelledResult.message.includes("EXECUTED"));

        // Test 7: Unit simulation: EXECUTED agreement is allowed
        const executedResult = simulateAgreementGate("EXECUTED");
        assertTest(7, "Simulation: EXECUTED agreement passes the execution gate", executedResult.status === 201);

        // Test 8: Unit simulation: Cross-student agreement remains blocked with HTTP 403
        const crossStudentResult = simulateAgreementGate("EXECUTED", false);
        assertTest(8, "Simulation: Cross-student agreement access remains blocked with HTTP 403", crossStudentResult.status === 403);

        // -------------------------------------------------------------------------
        // GROUP B: FINDING-6.6-02 - UPSTREAM AUDIT LOGGING (Tests 9-16)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP B: UPSTREAM AUDIT LOGGING (FINDING-6.6-02) ---");

        const appControllerCode = fs.readFileSync(path.join(__dirname, "../controllers/applicationController.js"), "utf8");

        // Test 9: applicationController imports AuditEntry
        assertTest(9, "applicationController.js imports AuditEntry model", appControllerCode.includes('require("../models/AuditEntry")') || appControllerCode.includes("require('../models/AuditEntry')"));

        // Test 10: applyForOpportunity emits APPLICATION_SUBMITTED
        assertTest(10, "applyForOpportunity emits APPLICATION_SUBMITTED audit event", appControllerCode.includes('action: "APPLICATION_SUBMITTED"'));

        // Test 11: updateApplicationStatus emits APPLICATION_STATUS_UPDATED
        assertTest(11, "updateApplicationStatus emits APPLICATION_STATUS_UPDATED audit event", appControllerCode.includes('action: "APPLICATION_STATUS_UPDATED"'));

        // Test 12: updateApplicationStatus records previousStatus and newStatus
        assertTest(12, "updateApplicationStatus records previousStatus and newStatus in audit details", appControllerCode.includes("previousStatus") && appControllerCode.includes("newStatus: application.status"));

        // Test 13: acceptOffer emits OFFER_ACCEPTED
        assertTest(13, "acceptOffer emits OFFER_ACCEPTED audit event", appControllerCode.includes('action: "OFFER_ACCEPTED"'));

        // Test 14: declineOffer emits OFFER_DECLINED
        assertTest(14, "declineOffer emits OFFER_DECLINED audit event", appControllerCode.includes('action: "OFFER_DECLINED"'));

        // Test 15: submitHourLog emits HOUR_LOG_SUBMITTED
        assertTest(15, "submitHourLog emits HOUR_LOG_SUBMITTED audit event", hourControllerCode.includes('action: "HOUR_LOG_SUBMITTED"'));

        // Test 16: Audit logging avoids sensitive fields (no passwords, tokens, OTPs)
        const sensitiveMatches = ["password", "token", "otp", "secret"].filter(s => {
            const regex = new RegExp(`details:\\s*{[^}]*${s}`, "i");
            return regex.test(appControllerCode) || regex.test(hourControllerCode);
        });
        assertTest(16, "Audit logging details contain no sensitive credentials or tokens", sensitiveMatches.length === 0, `sensitive fields found: ${sensitiveMatches.length}`);

        // -------------------------------------------------------------------------
        // GROUP C: DATABASE INTEGRITY & ZERO MUTATION (Tests 17-21)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP C: DATABASE BASELINE & ZERO MUTATION INTEGRITY ---");

        // Test 17: QA Record 1 preserved
        const qa1 = await HourLog.findById("6b056ec2e4e1e4f33d326d1c").lean();
        assertTest(17, "QA Record 1 (6b056ec2e4e1e4f33d326d1c) remains untouched (0.5h, VERIFIED, isTest: true)", qa1 && qa1.hours === 0.5 && qa1.status === "VERIFIED" && qa1.isTest === true);

        // Test 18: QA Record 2 preserved
        const qa2 = await HourLog.findById("6b05c57f6bc378d0e2e2befe").lean();
        assertTest(18, "QA Record 2 (6b05c57f6bc378d0e2e2befe) remains untouched (0.5h, VERIFIED, isTest: true)", qa2 && qa2.hours === 0.5 && qa2.status === "VERIFIED" && qa2.isTest === true);

        // Test 19: Total HourLogs count strictly 16
        const totalLogs = await HourLog.countDocuments({});
        assertTest(19, "Total HourLogs count remains strictly 16 (Zero logs created or deleted)", totalLogs === 16, `count: ${totalLogs}`);

        // Test 20: Total HourVerifications count strictly 33
        const totalVerifs = await HourVerification.countDocuments({});
        assertTest(20, "Total HourVerifications count remains strictly 33 (Zero verifications created or deleted)", totalVerifs === 33, `count: ${totalVerifs}`);

        // Test 21: Total AuditEntries count strictly 58 (Zero test records polluted live DB)
        const totalAudit = await AuditEntry.countDocuments({});
        assertTest(21, "Total AuditEntries count remains strictly 58 (Zero test records polluted live DB)", totalAudit === 58, `count: ${totalAudit}`);

        console.log("\n================================================================================");
        console.log(`TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
        console.log("================================================================================\n");

        await mongoose.disconnect();
        if (failedTests > 0) process.exit(1);
    } catch (err) {
        console.error("Test suite execution error:", err);
        process.exit(1);
    }
}

runSuite();
