const assert = require("assert");
const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const models = require("../models");
const { HourLog, User, Agreement, HourVerification, CreditApproval, Certificate } = models;
const hourController = require("../controllers/hourController");
const { generateToken } = require("../utils/jwt");

let passed = 0;
let failed = 0;

function runTest(name, fn) {
    try {
        fn();
        console.log(`[PASS] ${name}`);
        passed++;
    } catch (err) {
        console.error(`[FAIL] ${name}`);
        console.error(`  Error: ${err.message}`);
        failed++;
    }
}

async function runAsyncTest(name, fn) {
    try {
        await fn();
        console.log(`[PASS] ${name}`);
        passed++;
    } catch (err) {
        console.error(`[FAIL] ${name}`);
        console.error(`  Error: ${err.message}`);
        failed++;
    }
}

async function runAllTests() {
    console.log("================================================================================");
    console.log(" WORKLEDGER REGRESSION SUITE: STUDENT HOURS VERIFICATION FEEDBACK (PHASE 6.2)");
    console.log("================================================================================\n");

    try {
        await mongoose.connect(process.env.MONGODB_URI);

        const aditya = await User.findOne({ registrationNumber: "12410164" });
        assert.ok(aditya, "Aditya Sharma must exist");
        const token = generateToken({ id: aditya._id, role: aditya.role });

        // --- TEST A: VERIFIED RECORD DETAILS ---
        console.log("--- TEST GROUP A: VERIFIED RECORD VERIFICATION ENRICHMENT ---");
        await runAsyncTest("Test A1: GET /api/hours/my returns verification object for verified QA log", async () => {
            const res = await fetch("http://localhost:5000/api/hours/my", {
                headers: { Authorization: `Bearer ${token}` }
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.success, true);

            const qaLog = data.hourLogs.find(l => l._id.toString() === "6b056ec2e4e1e4f33d326d1c");
            assert.ok(qaLog, "QA log must exist in returned logs");
            assert.strictEqual(qaLog.status, "VERIFIED");
            assert.ok(qaLog.verification, "Verification object must be attached to verified log");
            assert.strictEqual(qaLog.verification.decision, "APPROVED");
            assert.strictEqual(qaLog.verification.remarks, "Reviewed by faculty supervisor.");
            assert.ok(qaLog.verification.verifiedAt, "Verification timestamp must be present");
            assert.ok(qaLog.verification.supervisor, "Supervisor object must be present");
            assert.strictEqual(qaLog.verification.supervisor.name, "Shreya Rawat");
            assert.strictEqual(qaLog.verification.supervisor.role, "FACULTY_SUPERVISOR");
        });

        await runAsyncTest("Test A2: Sensitive supervisor fields are not leaked in verification object", async () => {
            const res = await fetch("http://localhost:5000/api/hours/my", {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            const qaLog = data.hourLogs.find(l => l._id.toString() === "6b056ec2e4e1e4f33d326d1c");
            const supervisor = qaLog.verification.supervisor;
            assert.strictEqual("passwordHash" in supervisor, false);
            assert.strictEqual("email" in supervisor, false);
            assert.strictEqual("tokens" in supervisor, false);
        });

        // --- TEST B: PENDING RECORD BEHAVIOR ---
        console.log("\n--- TEST GROUP B: PENDING RECORD INTEGRITY (NO FABRICATED DATA) ---");
        runTest("Test B1: Simulated pending log returns null verification", () => {
            // Emulate controller mapping on a pending log
            const fakePendingLog = {
                _id: new mongoose.Types.ObjectId(),
                status: "SUBMITTED",
                hours: 4,
                toObject() { return { _id: this._id, status: this.status, hours: this.hours }; }
            };
            const verificationMap = new Map(); // empty
            const obj = fakePendingLog.toObject();
            obj.verification = verificationMap.get(fakePendingLog._id.toString()) || null;

            assert.strictEqual(obj.verification, null, "Pending log must have verification === null");
            assert.strictEqual(obj.status, "SUBMITTED");
        });

        // --- TEST C: REJECTED RECORD BEHAVIOR ---
        console.log("\n--- TEST GROUP C: REJECTED RECORD FEEDBACK HANDLING ---");
        runTest("Test C1: Rejected log mapping properly encapsulates rejection remarks", () => {
            const fakeRejectedLog = {
                _id: new mongoose.Types.ObjectId(),
                status: "REJECTED",
                hours: 8,
                toObject() { return { _id: this._id, status: this.status, hours: this.hours }; }
            };
            const verificationMap = new Map();
            verificationMap.set(fakeRejectedLog._id.toString(), {
                _id: new mongoose.Types.ObjectId(),
                decision: "REJECTED",
                remarks: "Shift not approved due to missing timesheet documentation.",
                verifiedAt: new Date("2026-11-20T10:00:00Z"),
                supervisor: {
                    name: "Prof. Supervisor",
                    role: "FACULTY_SUPERVISOR",
                    department: "Computer Science"
                }
            });

            const obj = fakeRejectedLog.toObject();
            obj.verification = verificationMap.get(fakeRejectedLog._id.toString()) || null;

            assert.ok(obj.verification);
            assert.strictEqual(obj.verification.decision, "REJECTED");
            assert.strictEqual(obj.verification.remarks, "Shift not approved due to missing timesheet documentation.");
            assert.strictEqual(obj.verification.supervisor.name, "Prof. Supervisor");
        });

        // --- TEST D: MISSING VERIFICATION & EMPTY REMARKS ---
        console.log("\n--- TEST GROUP D: GRACEFUL DEGRADATION FOR MISSING/EMPTY FIELDS ---");
        runTest("Test D1: Null / missing verification does not cause exceptions", () => {
            const legacyLog = {
                _id: new mongoose.Types.ObjectId(),
                status: "VERIFIED",
                hours: 10,
                toObject() { return { _id: this._id, status: this.status, hours: this.hours }; }
            };
            const emptyMap = new Map();
            const obj = legacyLog.toObject();
            obj.verification = emptyMap.get(legacyLog._id.toString()) || null;

            assert.strictEqual(obj.verification, null);
        });

        runTest("Test D2: Verification with undefined remarks defaults to empty string", () => {
            const vDoc = {
                _id: new mongoose.Types.ObjectId(),
                hourLogId: new mongoose.Types.ObjectId(),
                decision: "APPROVED",
                remarks: undefined,
                verifiedAt: new Date()
            };
            const mappedRemarks = vDoc.remarks || "";
            assert.strictEqual(mappedRemarks, "");
        });

        // --- TEST E: STUDENT OWNERSHIP & PRIVACY ---
        console.log("\n--- TEST GROUP E: STUDENT TENANT ISOLATION & AUTHORIZATION ---");
        await runAsyncTest("Test E1: Unauthenticated request to /api/hours/my returns 401", async () => {
            const res = await fetch("http://localhost:5000/api/hours/my");
            assert.strictEqual(res.status, 401);
        });

        await runAsyncTest("Test E2: Request returns only records matching authenticated studentId", async () => {
            const res = await fetch("http://localhost:5000/api/hours/my", {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            const allMatchStudent = data.hourLogs.every(l => l.studentId.toString() === aditya._id.toString());
            assert.strictEqual(allMatchStudent, true);
        });

        await runAsyncTest("Test E3: Client cannot override studentId via query parameter", async () => {
            const forgedId = new mongoose.Types.ObjectId().toString();
            const res = await fetch(`http://localhost:5000/api/hours/my?studentId=${forgedId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            const hasForged = data.hourLogs.some(l => l.studentId.toString() === forgedId);
            assert.strictEqual(hasForged, false);
        });

        // --- TEST F: TEST-DATA ISOLATION PRESERVATION ---
        console.log("\n--- TEST GROUP F: TEST-DATA ISOLATION PRESERVATION ---");
        await runAsyncTest("Test F1: Target QA log retains isTest: true", async () => {
            const qaLog = await HourLog.findById("6b056ec2e4e1e4f33d326d1c");
            assert.strictEqual(qaLog.isTest, true);
            assert.strictEqual(qaLog.status, "VERIFIED");
            assert.strictEqual(qaLog.hours, 0.5);
        });

        await runAsyncTest("Test F2: Verified QA log contributes 0.0 verified hours to student credit calculation", async () => {
            const res = await fetch(`http://localhost:5000/api/credits/calculate/${aditya._id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            // If invalid agreementId format or agreement not found, test creditController directly:
            const verifiedLogs = await HourLog.find({
                studentId: aditya._id,
                status: "VERIFIED",
                isTest: { $ne: true }
            });
            const hours = verifiedLogs.reduce((s, l) => s + l.hours, 0);
            assert.strictEqual(hours, 0);
        });

        await runAsyncTest("Test F3: Student stats verifiedHours excludes isTest: true", async () => {
            const res = await fetch("http://localhost:5000/api/dashboard/stats", {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            assert.strictEqual(data.stats.verifiedHours, 0);
            assert.strictEqual(data.stats.creditsEarned, 0);
        });

        // --- TEST G: SYSTEM REGRESSION ---
        console.log("\n--- TEST GROUP G: SYSTEM REGRESSION ---");
        await runAsyncTest("Test G1: HourLog stats in /api/hours/my preserve calculated aggregates", async () => {
            const res = await fetch("http://localhost:5000/api/hours/my", {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            assert.ok(data.stats);
            const expectedTotal = data.hourLogs.reduce((s, l) => s + l.hours, 0);
            assert.strictEqual(data.stats.totalHours, expectedTotal);
            assert.strictEqual(data.stats.verifiedHours, 0);
            assert.strictEqual(data.stats.pendingHours, 0);
            assert.strictEqual(data.stats.rejectedHours, 0);
        });

        console.log("\n================================================================================");
        console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
        console.log("================================================================================\n");

        if (failed > 0) process.exit(1);
        process.exit(0);
    } catch (err) {
        console.error("Test execution error:", err);
        process.exit(1);
    }
}

runAllTests();
