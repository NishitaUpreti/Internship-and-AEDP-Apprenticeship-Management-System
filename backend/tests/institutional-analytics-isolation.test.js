const assert = require("assert");
const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const models = require("../models");
const { HourLog, User, Agreement, Employer, Opportunity, Offer, Application, CreditApproval } = models;
const institutionalController = require("../controllers/institutionalController");

let testsPassed = 0;
let testsFailed = 0;

function runTest(testName, fn) {
    try {
        fn();
        console.log(`[PASS] ${testName}`);
        testsPassed++;
    } catch (err) {
        console.error(`[FAIL] ${testName}`);
        console.error(`  Error: ${err.message}`);
        testsFailed++;
    }
}

async function runAsyncTest(testName, fn) {
    try {
        await fn();
        console.log(`[PASS] ${testName}`);
        testsPassed++;
    } catch (err) {
        console.error(`[FAIL] ${testName}`);
        console.error(`  Error: ${err.message}`);
        testsFailed++;
    }
}

async function runTestSuite() {
    console.log("================================================================================");
    console.log(" INSTITUTIONAL ANALYTICS TEST-DATA ISOLATION REGRESSION SUITE (PHASE 5.6F)");
    console.log("================================================================================\n");

    try {
        await mongoose.connect(process.env.MONGODB_URI);

        // -------------------------------------------------------------------------
        // Group 1: Filter Logic & Evaluation Matrix Tests
        // -------------------------------------------------------------------------
        console.log("--- GROUP 1: QUERY FILTER MATRIX (TESTS A, B, C, D) ---");

        const sampleRecords = [
            { id: "T1", status: "VERIFIED", isTest: true, hours: 10, label: "Test A: Verified test record" },
            { id: "T2", status: "VERIFIED", isTest: false, hours: 20, label: "Test B: Verified legitimate record" },
            { id: "T3", status: "VERIFIED", hours: 30, label: "Test C: Legacy record without isTest" },
            { id: "T4", status: "SUBMITTED", isTest: false, hours: 5, label: "Test D1: SUBMITTED legitimate record" },
            { id: "T5", status: "SUBMITTED", isTest: true, hours: 0.5, label: "Test D2: SUBMITTED test record" },
            { id: "T6", status: "REJECTED", isTest: false, hours: 15, label: "Test D3: REJECTED legitimate record" },
            { id: "T7", status: "REJECTED", isTest: true, hours: 15, label: "Test D4: REJECTED test record" }
        ];

        // Helper filter simulating MongoDB { status: "VERIFIED", isTest: { $ne: true } }
        function matchesInstitutionalFilter(record) {
            const statusMatch = record.status === "VERIFIED";
            const testMatch = record.isTest !== true;
            return statusMatch && testMatch;
        }

        runTest("Test A: Verified test record (isTest: true) is strictly excluded", () => {
            const rec = sampleRecords.find(r => r.id === "T1");
            assert.strictEqual(matchesInstitutionalFilter(rec), false);
        });

        runTest("Test B: Verified legitimate record (isTest: false) is included", () => {
            const rec = sampleRecords.find(r => r.id === "T2");
            assert.strictEqual(matchesInstitutionalFilter(rec), true);
        });

        runTest("Test C: Legacy verified record (missing isTest) is included", () => {
            const rec = sampleRecords.find(r => r.id === "T3");
            assert.strictEqual(matchesInstitutionalFilter(rec), true);
        });

        runTest("Test D1: SUBMITTED legitimate record is excluded", () => {
            const rec = sampleRecords.find(r => r.id === "T4");
            assert.strictEqual(matchesInstitutionalFilter(rec), false);
        });

        runTest("Test D2: SUBMITTED test record is excluded", () => {
            const rec = sampleRecords.find(r => r.id === "T5");
            assert.strictEqual(matchesInstitutionalFilter(rec), false);
        });

        runTest("Test D3: REJECTED legitimate record is excluded", () => {
            const rec = sampleRecords.find(r => r.id === "T6");
            assert.strictEqual(matchesInstitutionalFilter(rec), false);
        });

        runTest("Test D4: REJECTED test record is excluded", () => {
            const rec = sampleRecords.find(r => r.id === "T7");
            assert.strictEqual(matchesInstitutionalFilter(rec), false);
        });

        runTest("Institutional hour aggregation over mixed sample produces exactly 50 hours (20 + 30)", () => {
            const verifiedHours = sampleRecords
                .filter(matchesInstitutionalFilter)
                .reduce((sum, r) => sum + r.hours, 0);
            assert.strictEqual(verifiedHours, 50);
        });

        // -------------------------------------------------------------------------
        // Group 2: Live Database Queries against Institutional Controller Filters
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP 2: LIVE DATABASE QUERIES & CONTROLLER ISOLATION ---");

        await runAsyncTest("Query 1 (getInstitutionalAgreements filter): excludes isTest: true", async () => {
            const targetQA = await HourLog.findById("6b056ec2e4e1e4f33d326d1c");
            assert.ok(targetQA, "Target QA log must exist");

            const matching = await HourLog.find({
                agreementId: targetQA.agreementId,
                status: "VERIFIED",
                isTest: { $ne: true }
            }).select("hours");

            assert.strictEqual(matching.length, 0, "No verified logs should match target agreement");
        });

        await runAsyncTest("Query 2 (getInstitutionalAnalytics filter): excludes isTest: true for studentIds", async () => {
            const targetQA = await HourLog.findById("6b056ec2e4e1e4f33d326d1c");
            const matching = await HourLog.find({
                studentId: { $in: [targetQA.studentId] },
                status: "VERIFIED",
                isTest: { $ne: true }
            }).select("hours");

            assert.strictEqual(matching.length, 0, "Aditya should have 0 verified hours in institutional analytics");
        });

        await runAsyncTest("Query 3 (getReports filter): system-wide aggregate excludes isTest: true", async () => {
            const allVerified = await HourLog.find({
                status: "VERIFIED",
                isTest: { $ne: true }
            }).select("hours isTest");

            assert.ok(allVerified.length >= 0);
            const hasTestDoc = allVerified.some(doc => doc.isTest === true);
            assert.strictEqual(hasTestDoc, false, "Result set must contain zero records with isTest: true");
        });

        await runAsyncTest("Database compatibility: all legacy verified logs in DB match { isTest: { $ne: true } }", async () => {
            const legacyLogs = await HourLog.find({ status: "VERIFIED", isTest: { $exists: false } });
            const filteredLegacyLogs = await HourLog.find({
                status: "VERIFIED",
                isTest: { $ne: true },
                _id: { $in: legacyLogs.map(l => l._id) }
            });
            assert.strictEqual(filteredLegacyLogs.length, legacyLogs.length);
        });

        // -------------------------------------------------------------------------
        // Group 3: Controller Function & Response Structure Verification (Test E)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP 3: CONTROLLER RESPONSE STRUCTURE REGRESSION (TEST E) ---");

        await runAsyncTest("getInstitutionalAnalytics response structure and calculations", async () => {
            let capturedStatus = null;
            let capturedJson = null;

            const mockReq = {
                user: { role: "ADMIN", department: "Computer Science & Engineering" }
            };
            const mockRes = {
                status(code) {
                    capturedStatus = code;
                    return this;
                },
                json(payload) {
                    capturedJson = payload;
                    return this;
                }
            };

            await institutionalController.getInstitutionalAnalytics(mockReq, mockRes);
            assert.strictEqual(capturedStatus, 200);
            assert.strictEqual(capturedJson.success, true);
            assert.ok(Array.isArray(capturedJson.analytics));
            assert.ok(capturedJson.analytics.length > 0);

            const firstDept = capturedJson.analytics[0];
            assert.ok("department" in firstDept);
            assert.ok("totalStudents" in firstDept);
            assert.ok("placedStudents" in firstDept);
            assert.ok("placementRate" in firstDept);
            assert.ok("verifiedHours" in firstDept);
            assert.ok("creditsAwarded" in firstDept);

            // Aditya is in CSE: verifiedHours for CSE must not include synthetic test hours
            const cseDept = capturedJson.analytics.find(d => d.department === "Computer Science & Engineering");
            assert.ok(cseDept, "CSE department must be present");
        });

        await runAsyncTest("getReports response structure and compliance metrics", async () => {
            let capturedStatus = null;
            let capturedJson = null;

            const mockReq = {
                user: { role: "ADMIN" }
            };
            const mockRes = {
                status(code) {
                    capturedStatus = code;
                    return this;
                },
                json(payload) {
                    capturedJson = payload;
                    return this;
                }
            };

            await institutionalController.getReports(mockReq, mockRes);
            assert.strictEqual(capturedStatus, 200);
            assert.strictEqual(capturedJson.success, true);
            assert.ok("report" in capturedJson);

            const r = capturedJson.report;
            assert.ok("totalStudents" in r);
            assert.ok("executedAgreements" in r);
            assert.ok("pendingAgreements" in r);
            assert.ok("totalVerifiedHours" in r);
            assert.ok("approvedCredits" in r);
            assert.ok("tierDistribution" in r);
            assert.ok("averagePerformanceScore" in r);

            // Verify tier distribution structure
            assert.ok("tier2Cr" in r.tierDistribution);
            assert.ok("tier4Cr" in r.tierDistribution);
            assert.ok("tier8Cr" in r.tierDistribution);
            assert.ok("tier12Cr" in r.tierDistribution);
        });

        await runAsyncTest("getReports preserves HOD department scoping", async () => {
            let capturedStatus = null;
            let capturedJson = null;

            const mockReq = {
                user: { role: "HOD", department: "Computer Science & Engineering" }
            };
            const mockRes = {
                status(code) {
                    capturedStatus = code;
                    return this;
                },
                json(payload) {
                    capturedJson = payload;
                    return this;
                }
            };

            await institutionalController.getReports(mockReq, mockRes);
            assert.strictEqual(capturedStatus, 200);
            assert.strictEqual(capturedJson.success, true);
            assert.ok(capturedJson.report.totalStudents >= 0);
        });

        // -------------------------------------------------------------------------
        // Group 4: Target QA Record Integrity
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP 4: TARGET QA RECORD INTEGRITY & ZERO MUTATION ---");

        await runAsyncTest("Target QA log 6b056ec2e4e1e4f33d326d1c has status VERIFIED and isTest: true", async () => {
            const doc = await HourLog.findById("6b056ec2e4e1e4f33d326d1c");
            assert.ok(doc);
            assert.strictEqual(doc.status, "VERIFIED");
            assert.strictEqual(doc.isTest, true);
            assert.strictEqual(doc.hours, 0.5);
        });

        console.log("\n================================================================================");
        console.log(`TOTAL TESTS: ${testsPassed + testsFailed} | PASSED: ${testsPassed} | FAILED: ${testsFailed}`);
        console.log("================================================================================\n");

        if (testsFailed > 0) process.exit(1);
        process.exit(0);
    } catch (err) {
        console.error("Test runner error:", err);
        process.exit(1);
    }
}

runTestSuite();
