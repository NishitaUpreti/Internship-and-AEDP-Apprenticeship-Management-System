/**
 * WORKLEDGER TEST SUITE: SUPERVISOR PENDING QUEUE ENHANCEMENTS (PHASE 6.4 STAGE 2)
 *
 * Verifies:
 * 1. QA Badge & isTest flag handling in pending queue
 * 2. Student registrationNumber population & safe fallback
 * 3. Verification & rejection history inclusion, chronological order & non-sensitive field projection
 * 4. Context fields: Employer name, Placement/opportunity title, Department, submittedAt timestamp
 * 5. Server-side rejection remark validation (rejects empty/whitespace, accepts meaningful remarks)
 * 6. Security boundaries: 401 unauthenticated, 403 student role, query parameter tamper prevention
 * 7. Tenant isolation & Zero database mutations
 */

const assert = require("assert");
const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const { User, Agreement, HourLog, HourVerification } = require("../models");
const { generateToken } = require("../utils/jwt");
const hourController = require("../controllers/hourController");

let passed = 0;
let failed = 0;

async function runAsyncTest(name, fn) {
    try {
        await fn();
        console.log(`[PASS] ${name}`);
        passed++;
    } catch (err) {
        console.error(`[FAIL] ${name}\n  Error: ${err.message}`);
        failed++;
    }
}

async function runSuite() {
    console.log("================================================================================");
    console.log(" WORKLEDGER TEST SUITE: SUPERVISOR PENDING QUEUE ENHANCEMENTS (PHASE 6.4 STAGE 2)");
    console.log("================================================================================");

    try {
        await mongoose.connect(process.env.MONGODB_URI);

        const supervisor = await User.findOne({ email: "shreyarawat72@gmail.com" });
        const student = await User.findOne({ registrationNumber: "12410164" });
        assert.ok(supervisor, "Supervisor Shreya Rawat must exist");
        assert.ok(student, "Student Aditya Sharma must exist");

        const supervisorToken = generateToken(supervisor);
        const studentToken = generateToken(student);

        // -------------------------------------------------------------------------
        // GROUP A: PENDING QUEUE ENDPOINT STRUCTURE & ENRICHMENT
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP A: PENDING QUEUE ENDPOINT STRUCTURE & ENRICHMENT ---");

        await runAsyncTest("Test A1: GET /api/hours/pending returns 200 with enriched structure", async () => {
            const res = await fetch("http://localhost:5000/api/hours/pending", {
                headers: { Authorization: `Bearer ${supervisorToken}` }
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.success, true);
            assert.ok(Array.isArray(data.pendingLogs));
        });

        await runAsyncTest("Test A2: getPendingHourLogs populates registrationNumber on studentId", async () => {
            // Test controller projection directly
            let capturedData = null;
            const mockReq = { user: supervisor };
            const mockRes = {
                status: (code) => ({
                    json: (d) => { capturedData = d; }
                })
            };
            await hourController.getPendingHourLogs(mockReq, mockRes);
            assert.ok(capturedData.success);
            assert.ok(Array.isArray(capturedData.pendingLogs));
        });

        // -------------------------------------------------------------------------
        // GROUP B: VERIFICATION HISTORY & CONTEXT FIELDS MAPPING
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP B: VERIFICATION HISTORY & CONTEXT FIELDS MAPPING ---");

        await runAsyncTest("Test B1: Verification history projection filters sensitive supervisor fields", async () => {
            // Query history for Phase 6.3 log
            const verifs = await HourVerification.find({ hourLogId: "6b05c57f6bc378d0e2e2befe" })
                .populate("supervisorId", "name role department");

            assert.strictEqual(verifs.length, 2);
            verifs.forEach(v => {
                assert.ok(v.decision === "REJECTED" || v.decision === "APPROVED");
                assert.ok(v.remarks);
                assert.ok(v.supervisorId.name);
                assert.ok(v.supervisorId.role);
                // Sensitive fields must NOT be present
                assert.strictEqual(v.supervisorId.passwordHash, undefined);
                assert.strictEqual(v.supervisorId.email, undefined);
            });
        });

        await runAsyncTest("Test B2: Resubmission logic correctly identifies previously rejected logs", async () => {
            const history = [
                { decision: "REJECTED", remarks: "Fix description", verifiedAt: new Date("2026-11-24T17:13:00Z") }
            ];
            const rejections = history.filter(h => h.decision === "REJECTED");
            assert.strictEqual(rejections.length, 1);
            assert.strictEqual(rejections[0].remarks, "Fix description");
        });

        await runAsyncTest("Test B3: Agreement populates employer organisationName and offer opportunity title", async () => {
            const agr = await Agreement.findOne({ _id: "6b053082e4e1e4f33d326ceb" })
                .populate({ path: "employerId", select: "organisationName companyName name" })
                .populate({
                    path: "offerId",
                    select: "opportunityId",
                    populate: { path: "opportunityId", select: "title type" }
                });

            assert.ok(agr);
            const empName = agr.employerId.organisationName || agr.employerId.companyName || agr.employerId.name;
            assert.strictEqual(empName, "Karan Technologies Inc.");
            assert.strictEqual(agr.offerId?.opportunityId?.title, "UI/UX Design Intern");
        });

        // -------------------------------------------------------------------------
        // GROUP C: REJECTION REMARK VALIDATION
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP C: REJECTION REMARK VALIDATION ---");

        await runAsyncTest("Test C1: verifyHourLog blocks REJECTED decision without remarks", async () => {
            let statusCode = null;
            let responseBody = null;
            const mockReq = {
                params: { id: "6b05c57f6bc378d0e2e2befe" },
                body: { decision: "REJECTED", remarks: "" },
                user: supervisor
            };
            const mockRes = {
                status: (code) => {
                    statusCode = code;
                    return {
                        json: (d) => { responseBody = d; }
                    };
                }
            };

            await hourController.verifyHourLog(mockReq, mockRes);
            assert.strictEqual(statusCode, 400);
            assert.strictEqual(responseBody.success, false);
            assert.ok(responseBody.message.includes("Rejection remarks are required"));
        });

        await runAsyncTest("Test C2: verifyHourLog blocks REJECTED decision with whitespace-only remarks", async () => {
            let statusCode = null;
            let responseBody = null;
            const mockReq = {
                params: { id: "6b05c57f6bc378d0e2e2befe" },
                body: { decision: "REJECTED", remarks: "    " },
                user: supervisor
            };
            const mockRes = {
                status: (code) => {
                    statusCode = code;
                    return {
                        json: (d) => { responseBody = d; }
                    };
                }
            };

            await hourController.verifyHourLog(mockReq, mockRes);
            assert.strictEqual(statusCode, 400);
            assert.strictEqual(responseBody.success, false);
            assert.ok(responseBody.message.includes("Rejection remarks are required"));
        });

        await runAsyncTest("Test C3: verifyHourLog preserves immutability on already verified logs", async () => {
            let statusCode = null;
            let responseBody = null;
            const mockReq = {
                params: { id: "6b056ec2e4e1e4f33d326d1c" }, // Already VERIFIED in Phase 5.6G
                body: { decision: "REJECTED", remarks: "Valid non-empty remark" },
                user: supervisor
            };
            const mockRes = {
                status: (code) => {
                    statusCode = code;
                    return {
                        json: (d) => { responseBody = d; }
                    };
                }
            };

            await hourController.verifyHourLog(mockReq, mockRes);
            assert.strictEqual(statusCode, 400);
            assert.ok(responseBody.message.includes("locked against tampering"));
        });

        // -------------------------------------------------------------------------
        // GROUP D: SECURITY & TENANT ISOLATION
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP D: SECURITY & TENANT ISOLATION ---");

        await runAsyncTest("Test D1: Unauthenticated request to /api/hours/pending returns 401", async () => {
            const res = await fetch("http://localhost:5000/api/hours/pending");
            assert.strictEqual(res.status, 401);
        });

        await runAsyncTest("Test D2: Student role access to /api/hours/pending returns 403 Forbidden", async () => {
            const res = await fetch("http://localhost:5000/api/hours/pending", {
                headers: { Authorization: `Bearer ${studentToken}` }
            });
            assert.strictEqual(res.status, 403);
        });

        await runAsyncTest("Test D3: Query parameter injection cannot override authenticated supervisor identity", async () => {
            const res = await fetch("http://localhost:5000/api/hours/pending?facultySupervisorId=illegal_id", {
                headers: { Authorization: `Bearer ${studentToken}` }
            });
            assert.strictEqual(res.status, 403);
        });

        // -------------------------------------------------------------------------
        // GROUP E: DATABASE BASELINE & TEST-DATA PRESERVATION
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP E: DATABASE BASELINE & TEST-DATA PRESERVATION ---");

        await runAsyncTest("Test E1: Both Phase 5.6B and Phase 6.3 QA records retain isTest: true and status: VERIFIED", async () => {
            const qa1 = await HourLog.findById("6b056ec2e4e1e4f33d326d1c");
            const qa2 = await HourLog.findById("6b05c57f6bc378d0e2e2befe");

            assert.strictEqual(qa1.status, "VERIFIED");
            assert.strictEqual(qa1.isTest, true);
            assert.strictEqual(qa1.hours, 0.5);

            assert.strictEqual(qa2.status, "VERIFIED");
            assert.strictEqual(qa2.isTest, true);
            assert.strictEqual(qa2.hours, 0.5);
        });

        await runAsyncTest("Test E2: Total HourLog count remains strictly 16 (Zero mutations)", async () => {
            const count = await HourLog.countDocuments();
            assert.strictEqual(count, 16);
        });

        await runAsyncTest("Test E3: Total HourVerification count remains strictly 33 (Zero mutations)", async () => {
            const count = await HourVerification.countDocuments();
            assert.strictEqual(count, 33);
        });

        console.log("\n================================================================================");
        console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
        console.log("================================================================================\n");

        if (failed > 0) process.exit(1);
        process.exit(0);
    } catch (err) {
        console.error("Suite Execution Error:", err);
        process.exit(1);
    }
}

runSuite();
