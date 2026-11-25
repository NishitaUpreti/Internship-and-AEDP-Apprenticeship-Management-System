const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const assert = require("assert");
const mongoose = require("mongoose");
const http = require("http");
const express = require("express");

const connectDB = require("../config/database");
const User = require("../models/User");
const Employer = require("../models/Employer");
const Opportunity = require("../models/Opportunity");
const Application = require("../models/Application");
const apiRoutes = require("../routes");

const app = express();
app.use(express.json());
app.use("/api", apiRoutes);

let server;
let serverPort;

function request(method, path, body = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const payload = body ? JSON.stringify(body) : null;
        const reqHeaders = { ...headers };
        if (payload) {
            reqHeaders["Content-Type"] = "application/json";
            reqHeaders["Content-Length"] = Buffer.byteLength(payload);
        }

        const req = http.request(
            {
                hostname: "127.0.0.1",
                port: serverPort,
                path,
                method,
                headers: reqHeaders
            },
            (res) => {
                let data = "";
                res.on("data", (chunk) => (data += chunk));
                res.on("end", () => {
                    let parsed = null;
                    try {
                        parsed = JSON.parse(data);
                    } catch {
                        parsed = data;
                    }
                    resolve({ status: res.statusCode, headers: res.headers, body: parsed });
                });
            }
        );

        req.on("error", reject);
        if (payload) req.write(payload);
        req.end();
    });
}

async function runOpportunitiesTests() {
    console.log("============================================================");
    console.log(" OPPORTUNITIES MODULE: BACKEND INTEGRATION & SECURITY TESTS  ");
    console.log("============================================================\n");

    process.env.NODE_ENV = "test";
    const testDbUri = process.env.MONGODB_TEST_URI || process.env.MONGODB_URI;
    assert.ok(testDbUri.includes("test"), "Must target test database");

    await connectDB(testDbUri);

    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            serverPort = server.address().port;
            console.log(`[Setup] Test server listening on 127.0.0.1:${serverPort}\n`);
            resolve();
        });
    });

    const cleanupUserIds = [];
    const cleanupOppIds = [];
    const cleanupAppIds = [];
    const cleanupEmployerIds = [];
    let testsPassed = 0;

    try {
        // ---------------------------------------------------------------------
        // Setup Test Accounts
        // ---------------------------------------------------------------------
        console.log("[Setup] Registering test accounts for Student, Employer A, and Employer B...");
        const time = Date.now();

        // 1. Student
        const resStudent = await request("POST", "/api/auth/signup", {
            name: "Test Student Ops",
            email: `student.ops.${time}@example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "student",
            universityId: `UNIV-${time}`
        });
        assert.strictEqual(resStudent.status, 201, `Student registration failed: ${resStudent.body?.message}`);
        const studentToken = resStudent.body.token;
        const studentUser = resStudent.body.user;
        cleanupUserIds.push(studentUser.id || studentUser._id);

        // 2. Employer A
        const resEmpA = await request("POST", "/api/auth/signup", {
            name: "Acme Tech Enterprise",
            email: `employer.a.${time}@example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "employer"
        });
        assert.strictEqual(resEmpA.status, 201, `Employer A registration failed: ${resEmpA.body?.message}`);
        const empAToken = resEmpA.body.token;
        const empAUser = resEmpA.body.user;
        cleanupUserIds.push(empAUser.id || empAUser._id);

        // 3. Employer B
        const resEmpB = await request("POST", "/api/auth/signup", {
            name: "Globex Industries",
            email: `employer.b.${time}@example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "employer"
        });
        assert.strictEqual(resEmpB.status, 201, `Employer B registration failed: ${resEmpB.body?.message}`);
        const empBToken = resEmpB.body.token;
        const empBUser = resEmpB.body.user;
        cleanupUserIds.push(empBUser.id || empBUser._id);

        console.log("  ✓ Setup complete: Student, Employer A, and Employer B tokens active.");

        // ---------------------------------------------------------------------
        // Test 1: Opportunity Creation by Employer A
        // ---------------------------------------------------------------------
        console.log("\n[Test 1] Testing Opportunity Creation by Employer A (EMPLOYER_ADMIN)...");
        const resCreateOpp = await request(
            "POST",
            "/api/opportunities",
            {
                title: "Software Engineering Intern - Cloud & Node.js",
                description: "Full-stack development internship working on high-throughput microservices.",
                type: "INTERNSHIP",
                skills: ["Node.js", "Express", "MongoDB", "React"],
                location: "Hybrid - Bangalore",
                duration: "6 Months",
                stipend: { amount: 35000, currency: "INR", period: "MONTHLY" },
                openPositions: 3,
                eligibility: {
                    departments: ["Computer Science", "Information Technology"],
                    minCgpa: 7.5,
                    requirements: "Basic knowledge of asynchronous JavaScript."
                }
            },
            { Authorization: `Bearer ${empAToken}` }
        );

        assert.strictEqual(resCreateOpp.status, 201, `Expected HTTP 201, got ${resCreateOpp.status}`);
        assert.strictEqual(resCreateOpp.body.success, true);
        const oppA = resCreateOpp.body.opportunity;
        cleanupOppIds.push(oppA._id);
        cleanupEmployerIds.push(oppA.employerId._id || oppA.employerId);

        assert.strictEqual(oppA.title, "Software Engineering Intern - Cloud & Node.js");
        assert.strictEqual(oppA.openPositions, 3);
        assert.strictEqual(oppA.status, "OPEN");
        console.log(`  ✓ Opportunity successfully created (ID: ${oppA._id}).`);
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 2: Role Authorization - Student Blocked from Creating Opportunity
        // ---------------------------------------------------------------------
        console.log("\n[Test 2] Testing Security: Student Blocked from Creating Opportunities...");
        const resStudentCreate = await request(
            "POST",
            "/api/opportunities",
            {
                title: "Hacked Opportunity",
                description: "Unauthorized attempt by student role.",
                type: "INTERNSHIP"
            },
            { Authorization: `Bearer ${studentToken}` }
        );

        assert.strictEqual(resStudentCreate.status, 403, "Student must be rejected with HTTP 403 Forbidden");
        assert.strictEqual(resStudentCreate.body.success, false);
        console.log("  ✓ Security verified: Student rejected with HTTP 403 Forbidden.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 3: Unauthenticated Access Blocked
        // ---------------------------------------------------------------------
        console.log("\n[Test 3] Testing Security: Unauthenticated Opportunity Creation Blocked...");
        const resUnauthCreate = await request("POST", "/api/opportunities", {
            title: "Unauthenticated Posting",
            description: "No token provided."
        });
        assert.strictEqual(resUnauthCreate.status, 401, "Unauthenticated request must return HTTP 401");
        console.log("  ✓ Security verified: Unauthenticated request rejected with HTTP 401.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 4: Browse, Search and Filter Opportunities
        // ---------------------------------------------------------------------
        console.log("\n[Test 4] Testing Browse, Search, and Criteria Filtering...");
        // Search by keyword "Cloud"
        const resSearch = await request("GET", "/api/opportunities?search=Cloud");
        assert.strictEqual(resSearch.status, 200);
        assert.ok(resSearch.body.opportunities.length > 0, "Must return matching opportunity");
        assert.strictEqual(resSearch.body.opportunities[0]._id, oppA._id);

        // Filter by type
        const resType = await request("GET", "/api/opportunities?type=INTERNSHIP");
        assert.strictEqual(resType.status, 200);
        assert.ok(resType.body.opportunities.length > 0);

        // Filter by non-existent location
        const resNoMatch = await request("GET", "/api/opportunities?location=Antarctica");
        assert.strictEqual(resNoMatch.status, 200);
        assert.strictEqual(resNoMatch.body.opportunities.length, 0);

        console.log("  ✓ Search and filtering verified across keywords, types, and locations.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 5: Opportunity Details & Applied State Detection
        // ---------------------------------------------------------------------
        console.log("\n[Test 5] Testing Opportunity Details Retrieval...");
        const resDetails = await request("GET", `/api/opportunities/${oppA._id}`, null, {
            Authorization: `Bearer ${studentToken}`
        });
        assert.strictEqual(resDetails.status, 200);
        assert.strictEqual(resDetails.body.opportunity.title, oppA.title);
        assert.strictEqual(resDetails.body.userApplication, null, "Student has not applied yet");
        console.log("  ✓ Opportunity details correctly retrieved with employer info.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 6: Employer A Updates Opportunity
        // ---------------------------------------------------------------------
        console.log("\n[Test 6] Testing Employer Opportunity Update...");
        const resUpdate = await request(
            "PUT",
            `/api/opportunities/${oppA._id}`,
            { openPositions: 5, location: "Bangalore (On-Site)" },
            { Authorization: `Bearer ${empAToken}` }
        );
        assert.strictEqual(resUpdate.status, 200);
        assert.strictEqual(resUpdate.body.opportunity.openPositions, 5);
        assert.strictEqual(resUpdate.body.opportunity.location, "Bangalore (On-Site)");
        console.log("  ✓ Opportunity fields updated successfully by owner employer.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 7: Employer Ownership Protection (Employer B cannot edit Employer A's opp)
        // ---------------------------------------------------------------------
        console.log("\n[Test 7] Testing Security: Employer B Cannot Modify Employer A's Opportunity...");
        const resTamper = await request(
            "PUT",
            `/api/opportunities/${oppA._id}`,
            { title: "Hijacked by Employer B" },
            { Authorization: `Bearer ${empBToken}` }
        );
        assert.strictEqual(resTamper.status, 403, "Employer B must be rejected with HTTP 403 Forbidden");
        assert.ok(resTamper.body.message.includes("permission to modify"));
        console.log("  ✓ Employer ownership protection verified: HTTP 403 Forbidden.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 8: Student Applies for Opportunity
        // ---------------------------------------------------------------------
        console.log("\n[Test 8] Testing Student Application Submission...");
        const resApply = await request(
            "POST",
            "/api/applications",
            {
                opportunityId: oppA._id,
                coverNote: "I have 2 years of Node.js experience and high interest in distributed systems.",
                resumeUrl: "https://example.com/resumes/student-ops.pdf"
            },
            { Authorization: `Bearer ${studentToken}` }
        );

        assert.strictEqual(resApply.status, 201, `Application failed: ${resApply.body?.message}`);
        assert.strictEqual(resApply.body.success, true);
        const appRecord = resApply.body.application;
        cleanupAppIds.push(appRecord._id);

        assert.strictEqual(appRecord.status, "APPLIED");
        assert.strictEqual(appRecord.studentId, studentUser.id || studentUser._id);
        console.log(`  ✓ Application submitted successfully (ID: ${appRecord._id}).`);
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 9: Anti-Duplicate Application Protection (HTTP 409 Conflict)
        // ---------------------------------------------------------------------
        console.log("\n[Test 9] Testing Security: Duplicate Application Prevention (HTTP 409 Conflict)...");
        const resDupApply = await request(
            "POST",
            "/api/applications",
            {
                opportunityId: oppA._id,
                coverNote: "Second duplicate application attempt."
            },
            { Authorization: `Bearer ${studentToken}` }
        );

        assert.strictEqual(resDupApply.status, 409, "Duplicate application must be rejected with HTTP 409 Conflict");
        assert.ok(resDupApply.body.message.includes("already applied"));
        console.log("  ✓ Duplicate application correctly rejected with HTTP 409 Conflict.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 10: Student Retrieves Own Applications
        // ---------------------------------------------------------------------
        console.log("\n[Test 10] Testing Student Application History (/api/applications/my)...");
        const resMyApps = await request("GET", "/api/applications/my", null, {
            Authorization: `Bearer ${studentToken}`
        });
        assert.strictEqual(resMyApps.status, 200);
        assert.strictEqual(resMyApps.body.count, 1);
        assert.strictEqual(resMyApps.body.applications[0].opportunityId._id, oppA._id);
        console.log("  ✓ Student application history retrieved with populated opportunity details.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 11: Employer A Reviews Applicants
        // ---------------------------------------------------------------------
        console.log("\n[Test 11] Testing Employer Applicant Review (/api/applications/opportunity/:id)...");
        const resApplicants = await request(
            "GET",
            `/api/applications/opportunity/${oppA._id}`,
            null,
            { Authorization: `Bearer ${empAToken}` }
        );
        assert.strictEqual(resApplicants.status, 200);
        assert.strictEqual(resApplicants.body.count, 1);
        assert.strictEqual(resApplicants.body.applications[0].studentId.email, studentUser.email);
        console.log("  ✓ Employer A successfully reviewed applicant list.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 12: Employer B Cannot View Employer A's Applicants
        // ---------------------------------------------------------------------
        console.log("\n[Test 12] Testing Security: Employer B Cannot View Employer A's Applicants...");
        const resPeeping = await request(
            "GET",
            `/api/applications/opportunity/${oppA._id}`,
            null,
            { Authorization: `Bearer ${empBToken}` }
        );
        assert.strictEqual(resPeeping.status, 403, "Employer B must be blocked with HTTP 403");
        console.log("  ✓ Security verified: Employer B blocked with HTTP 403 Forbidden.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 13: Employer Updates Application Status (SHORTLISTED & REJECTED)
        // ---------------------------------------------------------------------
        console.log("\n[Test 13] Testing Application Status Transitions (SHORTLISTED)...");
        const resStatusUpdate = await request(
            "PATCH",
            `/api/applications/${appRecord._id}/status`,
            { status: "SHORTLISTED", reviewNotes: "Top candidate with strong Node.js foundation." },
            { Authorization: `Bearer ${empAToken}` }
        );
        assert.strictEqual(resStatusUpdate.status, 200);
        assert.strictEqual(resStatusUpdate.body.application.status, "SHORTLISTED");
        assert.strictEqual(resStatusUpdate.body.application.reviewNotes, "Top candidate with strong Node.js foundation.");
        console.log("  ✓ Status successfully transitioned to SHORTLISTED.");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 14: Employer Lists Own Opportunities with Counts (/employer/my)
        // ---------------------------------------------------------------------
        console.log("\n[Test 14] Testing Employer My Opportunities List with Live Counts...");
        const resEmpOpps = await request("GET", "/api/opportunities/employer/my", null, {
            Authorization: `Bearer ${empAToken}`
        });
        assert.strictEqual(resEmpOpps.status, 200);
        assert.strictEqual(resEmpOpps.body.count, 1);
        assert.strictEqual(resEmpOpps.body.opportunities[0].applicantCount, 1);
        console.log("  ✓ Employer list returns opportunity with live applicant count (1).");
        testsPassed++;

        // ---------------------------------------------------------------------
        // Test 15: Opportunity Stats Endpoint
        // ---------------------------------------------------------------------
        console.log("\n[Test 15] Testing Opportunity Stats (/api/opportunities/stats)...");
        const resStats = await request("GET", "/api/opportunities/stats", null, {
            Authorization: `Bearer ${empAToken}`
        });
        assert.strictEqual(resStats.status, 200);
        assert.ok(resStats.body.stats.totalOpportunities >= 1);
        assert.ok(resStats.body.stats.openOpportunities >= 1);
        console.log("  ✓ Opportunity statistics calculated accurately.");
        testsPassed++;

        console.log("\n============================================================");
        console.log(` ALL ${testsPassed} OPPORTUNITIES MODULE TESTS PASSED!`);
        console.log("============================================================\n");
    } catch (err) {
        console.error("\n❌ Opportunity test failed:", err);
        process.exitCode = 1;
    } finally {
        console.log("[Cleanup] Removing test artifacts from database...");
        if (cleanupAppIds.length > 0) await Application.deleteMany({ _id: { $in: cleanupAppIds } });
        if (cleanupOppIds.length > 0) await Opportunity.deleteMany({ _id: { $in: cleanupOppIds } });
        if (cleanupEmployerIds.length > 0) await Employer.deleteMany({ _id: { $in: cleanupEmployerIds } });
        if (cleanupUserIds.length > 0) await User.deleteMany({ _id: { $in: cleanupUserIds } });
        console.log("✓ Cleanup finished.");

        if (server) await new Promise((resolve) => server.close(resolve));
        if (mongoose.connection.readyState !== 0) await mongoose.connection.close();
        process.exit(process.exitCode || 0);
    }
}

runOpportunitiesTests();
