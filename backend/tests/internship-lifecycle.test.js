const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const assert = require("assert");
const mongoose = require("mongoose");
const http = require("http");
const express = require("express");

const connectDB = require("../config/database");
const models = require("../models");
const apiRoutes = require("../routes");
const errorHandler = require("../middleware/errorHandler");
const { generateToken } = require("../utils/jwt");

const {
    User,
    Employer,
    Opportunity,
    Application,
    Offer,
    Agreement,
    Signature,
    HourLog,
    HourVerification,
    CreditApproval,
    Evaluation
} = models;

const app = express();
app.use(express.json());
app.use("/api", apiRoutes);
app.use(errorHandler);

let server;
let serverPort;

function request(method, urlPath, body = null, headers = {}) {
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
                path: urlPath,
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

async function runInternshipLifecycleTests() {
    console.log("============================================================");
    console.log(" MILESTONE 3: COMPLETE INTERNSHIP LIFECYCLE TEST SUITE       ");
    console.log("============================================================\n");

    process.env.NODE_ENV = "test";
    const testDbUri = process.env.MONGODB_TEST_URI || process.env.MONGODB_URI;
    await connectDB(testDbUri);

    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            serverPort = server.address().port;
            console.log(`[Setup] Lifecycle test server listening on 127.0.0.1:${serverPort}\n`);
            resolve();
        });
    });

    const time = Date.now();
    let testsPassed = 0;

    const cleanupUserIds = [];
    const cleanupAgreementIds = [];
    const cleanupOfferIds = [];
    const cleanupOppIds = [];
    const cleanupEmployerIds = [];

    try {
        console.log("[Setup] Registering role accounts for lifecycle verification...");

        // 1. Student
        const resStu = await request("POST", "/api/auth/signup", {
            firstName: "Lifecycle",
            lastName: "Student",
            email: `student.lc.${time}@test.example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "student"
        });
        assert.strictEqual(resStu.status, 201);
        const stuToken = resStu.body.token;
        const stuUser = resStu.body.user;
        cleanupUserIds.push(stuUser.id || stuUser._id);

        // 2. Employer Admin
        const resEmp = await request("POST", "/api/auth/signup", {
            name: "Apex Robotics Corp",
            email: `employer.lc.${time}@test.example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "employer"
        });
        assert.strictEqual(resEmp.status, 201);
        const empToken = resEmp.body.token;
        const empUser = resEmp.body.user;
        cleanupUserIds.push(empUser.id || empUser._id);

        // 3. Faculty Supervisor
        const resFac = await request("POST", "/api/auth/signup", {
            firstName: "Dr. Vikram",
            lastName: "Sarabhai",
            email: `faculty.lc.${time}@university.example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "FACULTY_SUPERVISOR",
            department: "Robotics"
        });
        assert.strictEqual(resFac.status, 201);
        const facToken = resFac.body.token;
        const facUser = resFac.body.user;
        cleanupUserIds.push(facUser.id || facUser._id);

        // 4. Industry Supervisor
        const resSup = await request("POST", "/api/auth/signup", {
            firstName: "Rajesh",
            lastName: "Mentor",
            email: `supervisor.lc.${time}@apex.example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "INDUSTRY_SUPERVISOR",
            externalIdentityRef: `SUP-${time}`
        });
        assert.strictEqual(resSup.status, 201);
        const supToken = resSup.body.token;
        const supUser = resSup.body.user;
        cleanupUserIds.push(supUser.id || supUser._id);

        // 5. Internship Coordinator (Institutional administrative role)
        const coordUser = await User.create({
            name: "Prof. Ananya Coordinator",
            email: `coordinator.lc.${time}@university.example.com`,
            passwordHash: "$2a$10$abcdefghijklmnopqrstuvwxyz123456",
            role: "INTERNSHIP_COORDINATOR",
            userType: "INTERNAL",
            universityId: `COORD-${time}`,
            department: "Engineering",
            isActive: true
        });
        const coordToken = generateToken(coordUser);
        cleanupUserIds.push(coordUser._id);

        console.log("  ✓ All 5 roles registered and authenticated.\n");

        // Employer creates Opportunity
        const resOpp = await request(
            "POST",
            "/api/opportunities",
            {
                title: "Robotics Engineering Intern",
                description: "Hands-on industrial automation internship in robotics lab.",
                type: "INTERNSHIP",
                location: "Pune, MH",
                stipend: { amount: 20000, currency: "INR", period: "MONTHLY" },
                openPositions: 2
            },
            { Authorization: `Bearer ${empToken}` }
        );
        assert.strictEqual(resOpp.status, 201);
        const opportunityId = resOpp.body.opportunity._id;
        const employerId = resOpp.body.opportunity.employerId._id || resOpp.body.opportunity.employerId;
        cleanupOppIds.push(opportunityId);
        cleanupEmployerIds.push(employerId);

        // Student applies
        const resApp = await request(
            "POST",
            "/api/applications",
            { opportunityId, coverNote: "Passionate about robotics." },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resApp.status, 201);
        const applicationId = resApp.body.application._id;

        // Employer creates Offer
        const offer = await Offer.create({
            applicationId,
            studentId: stuUser.id || stuUser._id,
            opportunityId,
            employerId,
            status: "PENDING",
            stipend: { amount: 20000, currency: "INR", period: "MONTHLY" }
        });
        cleanupOfferIds.push(offer._id);

        // -------------------------------------------------------------
        // WORKFLOW 1: TRIPARTITE AGREEMENT
        // -------------------------------------------------------------
        console.log("[Test 1] Generating Tripartite Agreement (/api/agreements)...");
        const resAgreement = await request(
            "POST",
            "/api/agreements",
            {
                offerId: offer._id,
                facultySupervisorId: facUser.id || facUser._id,
                templateVersion: "v1.0-NEP2020"
            },
            { Authorization: `Bearer ${empToken}` }
        );
        assert.strictEqual(resAgreement.status, 201);
        assert.strictEqual(resAgreement.body.agreement.status, "PENDING_SIGNATURE");
        assert.strictEqual(resAgreement.body.signatures.length, 3);
        const agreementId = resAgreement.body.agreement._id;
        cleanupAgreementIds.push(agreementId);
        console.log("  ✓ Tripartite agreement created with 3 digital signature slots.");
        testsPassed++;

        console.log("\n[Test 2] Retrieving Agreement Details & Signature Status...");
        const resGetAgreement = await request("GET", `/api/agreements/${agreementId}`, null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resGetAgreement.status, 200);
        assert.strictEqual(resGetAgreement.body.signatures.length, 3);
        console.log("  ✓ Agreement details retrieved with student, employer, and faculty.");
        testsPassed++;

        console.log("\n[Test 3] Student Signs Agreement...");
        const resStuSign = await request(
            "POST",
            `/api/agreements/${agreementId}/sign`,
            { signatureReference: "SIG-STUDENT-OK" },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resStuSign.status, 200);
        assert.strictEqual(resStuSign.body.isFullyExecuted, false);
        console.log("  ✓ Student digital signature recorded.");
        testsPassed++;

        console.log("\n[Test 4] Employer Admin Signs Agreement...");
        const resEmpSign = await request(
            "POST",
            `/api/agreements/${agreementId}/sign`,
            { signatureReference: "SIG-EMPLOYER-OK" },
            { Authorization: `Bearer ${empToken}` }
        );
        assert.strictEqual(resEmpSign.status, 200);
        assert.strictEqual(resEmpSign.body.isFullyExecuted, false);
        console.log("  ✓ Employer digital signature recorded.");
        testsPassed++;

        console.log("\n[Test 5] Faculty Supervisor Signs Agreement & Executes Document...");
        const resFacSign = await request(
            "POST",
            `/api/agreements/${agreementId}/sign`,
            { signatureReference: "SIG-FACULTY-OK" },
            { Authorization: `Bearer ${facToken}` }
        );
        assert.strictEqual(resFacSign.status, 200);
        assert.strictEqual(resFacSign.body.isFullyExecuted, true);
        assert.strictEqual(resFacSign.body.agreement.status, "EXECUTED");
        console.log("  ✓ Faculty signature recorded and Agreement transitioned to EXECUTED!");
        testsPassed++;

        // -------------------------------------------------------------
        // WORKFLOW 2: WORKING HOURS
        // -------------------------------------------------------------
        console.log("\n[Test 6] Student Submits Hour Logs (/api/hours)...");
        const resHour1 = await request(
            "POST",
            "/api/hours",
            {
                agreementId,
                date: new Date(Date.now() - 86400000).toISOString(),
                hours: 40,
                description: "Week 1: Mechanical arm calibration and sensor testing."
            },
            { Authorization: `Bearer ${stuToken}` }
        );
        // Exceeding 24 hours per day must fail
        assert.strictEqual(resHour1.status, 400);

        const resHourValid = await request(
            "POST",
            "/api/hours",
            {
                agreementId,
                date: new Date(Date.now() - 86400000).toISOString(),
                hours: 8,
                description: "Day 1: Industrial robot controller setup and safety checklist."
            },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resHourValid.status, 201);
        assert.strictEqual(resHourValid.body.hourLog.status, "SUBMITTED");
        const hourLogId = resHourValid.body.hourLog._id;
        console.log("  ✓ Hour log validated (<=24 hrs) and submitted.");
        testsPassed++;

        // Add more hours for NEP credit testing (totaling 68 hours)
        await HourLog.create([
            {
                studentId: stuUser.id || stuUser._id,
                agreementId,
                date: new Date(Date.now() - 2 * 86400000),
                hours: 20,
                status: "SUBMITTED"
            },
            {
                studentId: stuUser.id || stuUser._id,
                agreementId,
                date: new Date(Date.now() - 3 * 86400000),
                hours: 20,
                status: "SUBMITTED"
            },
            {
                studentId: stuUser.id || stuUser._id,
                agreementId,
                date: new Date(Date.now() - 4 * 86400000),
                hours: 20,
                status: "SUBMITTED"
            }
        ]);

        console.log("\n[Test 7] Student Views Hour Log History (/api/hours/my)...");
        const resMyHours = await request("GET", "/api/hours/my", null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resMyHours.status, 200);
        assert.ok(resMyHours.body.stats.totalHours >= 8);
        console.log("  ✓ Student hour history and aggregate stats retrieved.");
        testsPassed++;

        console.log("\n[Test 8] Faculty / Supervisor Views Pending Hour Logs (/api/hours/pending)...");
        const resPendingHours = await request("GET", "/api/hours/pending", null, {
            Authorization: `Bearer ${facToken}`
        });
        assert.strictEqual(resPendingHours.status, 200);
        assert.ok(resPendingHours.body.count >= 1);
        console.log("  ✓ Supervisor pending hour logs retrieved with populated student info.");
        testsPassed++;

        console.log("\n[Test 9] Supervisor Approves Hour Log with Remarks (/api/hours/:id/verify)...");
        const resVerify = await request(
            "POST",
            `/api/hours/${hourLogId}/verify`,
            {
                decision: "APPROVED",
                remarks: "Verified against lab biometric log."
            },
            { Authorization: `Bearer ${facToken}` }
        );
        assert.strictEqual(resVerify.status, 200);
        assert.strictEqual(resVerify.body.hourLog.status, "VERIFIED");
        assert.strictEqual(resVerify.body.verification.decision, "APPROVED");
        console.log("  ✓ Hour log verified and immutable audit trail entry generated.");
        testsPassed++;

        console.log("\n[Test 10] Security: Attempting to Edit a Verified Hour Log Fails...");
        const resEditVerified = await request(
            "PUT",
            `/api/hours/${hourLogId}`,
            { hours: 10 },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resEditVerified.status, 400);
        console.log("  ✓ Immutability confirmed: Verified hour log cannot be modified.");
        testsPassed++;

        console.log("\n[Test 11] Security: Student Cannot Self-Verify Hour Logs...");
        const resStuSelfVerify = await request(
            "POST",
            `/api/hours/${hourLogId}/verify`,
            { decision: "APPROVED" },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resStuSelfVerify.status, 403);
        console.log("  ✓ Security verified: Student rejected with HTTP 403 Forbidden.");
        testsPassed++;

        // -------------------------------------------------------------
        // WORKFLOW 3: ACADEMIC CREDITS
        // -------------------------------------------------------------
        console.log("\n[Test 12] Fetching NEP Credit Mappings (/api/credits/mappings)...");
        const resMappings = await request("GET", "/api/credits/mappings", null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resMappings.status, 200);
        assert.ok(resMappings.body.count >= 1);
        const targetMapping = resMappings.body.mappings[0];
        console.log("  ✓ NEP credit mappings active (found " + resMappings.body.count + " tiers).");
        testsPassed++;

        // Ensure student has sufficient verified hours for tier (e.g. 64 verified hours)
        await HourLog.updateMany(
            { agreementId, studentId: stuUser.id || stuUser._id },
            { status: "VERIFIED" }
        );

        console.log("\n[Test 13] Calculating Eligible NEP Credits (/api/credits/calculate/:agreementId)...");
        const resCalc = await request("GET", `/api/credits/calculate/${agreementId}`, null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resCalc.status, 200);
        assert.ok(resCalc.body.totalVerifiedHours >= 60);
        assert.ok(resCalc.body.eligibleCredits >= 2);
        console.log(`  ✓ Eligible credits calculated: ${resCalc.body.eligibleCredits} credits for ${resCalc.body.totalVerifiedHours} verified hours.`);
        testsPassed++;

        console.log("\n[Test 14] Student Submits NEP Credit Approval Claim (/api/credits/request)...");
        const resClaim = await request(
            "POST",
            "/api/credits/request",
            {
                agreementId,
                creditMappingId: targetMapping._id,
                remarks: "Completed 60+ verified industrial work hours."
            },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resClaim.status, 201);
        assert.strictEqual(resClaim.body.creditApproval.status, "PENDING");
        const creditApprovalId = resClaim.body.creditApproval._id;
        console.log("  ✓ Credit claim submitted with status PENDING.");
        testsPassed++;

        console.log("\n[Test 15] Faculty Supervisor Endorses Academic Credits (/api/credits/:id/decision)...");
        const resDecision = await request(
            "PATCH",
            `/api/credits/${creditApprovalId}/decision`,
            {
                decision: "APPROVED",
                remarks: "Verified performance, deliverables, and supervisor evaluation."
            },
            { Authorization: `Bearer ${facToken}` }
        );
        assert.strictEqual(resDecision.status, 200);
        assert.strictEqual(resDecision.body.creditApproval.status, "APPROVED");
        console.log("  ✓ Faculty endorsed credit claim and audit entry recorded.");
        testsPassed++;

        console.log("\n[Test 16] Student Views Earned Credits Summary (/api/credits/my)...");
        const resMyCredits = await request("GET", "/api/credits/my", null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resMyCredits.status, 200);
        assert.strictEqual(resMyCredits.body.approvedCredits, targetMapping.credits);
        console.log(`  ✓ Student academic record reflects ${resMyCredits.body.approvedCredits} NEP credits.`);
        testsPassed++;

        // -------------------------------------------------------------
        // WORKFLOW 4: EVALUATIONS
        // -------------------------------------------------------------
        console.log("\n[Test 17] Retrieving Active Rubrics (/api/evaluations/rubrics)...");
        const resRubrics = await request("GET", "/api/evaluations/rubrics", null, {
            Authorization: `Bearer ${facToken}`
        });
        assert.strictEqual(resRubrics.status, 200);
        assert.ok(resRubrics.body.rubrics.length >= 1);
        const rubricId = resRubrics.body.rubrics[0]._id;
        console.log("  ✓ Active NEP evaluation rubric retrieved.");
        testsPassed++;

        console.log("\n[Test 18] Supervisor Submits Student Performance Evaluation (/api/evaluations)...");
        const resEval = await request(
            "POST",
            "/api/evaluations",
            {
                agreementId,
                studentId: stuUser.id || stuUser._id,
                rubricId,
                score: 92,
                remarks: "Exceptional diligence, demonstrated deep proficiency in robotics automation.",
                status: "COMPLETED"
            },
            { Authorization: `Bearer ${supToken}` }
        );
        assert.strictEqual(resEval.status, 200);
        assert.strictEqual(resEval.body.evaluation.score, 92);
        console.log("  ✓ Performance evaluation submitted with score 92/100.");
        testsPassed++;

        console.log("\n[Test 19] Student Views Completed Evaluation (/api/evaluations/my)...");
        const resMyEval = await request("GET", "/api/evaluations/my", null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resMyEval.status, 200);
        assert.strictEqual(resMyEval.body.evaluations[0].score, 92);
        console.log("  ✓ Student received verified evaluation.");
        testsPassed++;

        // -------------------------------------------------------------
        // WORKFLOW 5: DASHBOARD STATISTICS
        // -------------------------------------------------------------
        console.log("\n[Test 20] Checking Student Dashboard Stats (/api/dashboard/stats)...");
        const resStuStats = await request("GET", "/api/dashboard/stats", null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resStuStats.status, 200);
        assert.strictEqual(resStuStats.body.stats.agreementStatus, "EXECUTED");
        assert.strictEqual(resStuStats.body.stats.creditsEarned, targetMapping.credits);
        console.log("  ✓ Student live KPIs accurately reflect agreement, hours, and credits.");
        testsPassed++;

        console.log("\n[Test 21] Checking Employer Dashboard Stats (/api/dashboard/stats)...");
        const resEmpStats = await request("GET", "/api/dashboard/stats", null, {
            Authorization: `Bearer ${empToken}`
        });
        assert.strictEqual(resEmpStats.status, 200);
        assert.strictEqual(resEmpStats.body.stats.activePlacements, 1);
        console.log("  ✓ Employer KPIs accurately reflect active placements and postings.");
        testsPassed++;

        console.log("\n[Test 22] Checking Faculty Dashboard Stats (/api/dashboard/stats)...");
        const resFacStats = await request("GET", "/api/dashboard/stats", null, {
            Authorization: `Bearer ${facToken}`
        });
        assert.strictEqual(resFacStats.status, 200);
        assert.strictEqual(resFacStats.body.stats.assignedStudents, 1);
        console.log("  ✓ Faculty KPIs accurately reflect assigned student cohort.");
        testsPassed++;

        console.log("\n[Test 23] Checking Coordinator / Institutional Oversight Stats (/api/dashboard/stats)...");
        const resCoordStats = await request("GET", "/api/dashboard/stats", null, {
            Authorization: `Bearer ${coordToken}`
        });
        assert.strictEqual(resCoordStats.status, 200);
        assert.ok(resCoordStats.body.stats.activePlacements >= 1);
        assert.strictEqual(resCoordStats.body.stats.complianceRate, "100%");
        console.log("  ✓ Institutional KPIs accurately reflect university placement metrics.");
        testsPassed++;

        console.log("\n============================================================");
        console.log(` ALL ${testsPassed} MILESTONE 3 LIFECYCLE TESTS PASSED!`);
        console.log("============================================================\n");
    } catch (err) {
        console.error("\n❌ Lifecycle test failed:", err);
        process.exitCode = 1;
    } finally {
        console.log("[Cleanup] Cleaning up isolated test artifacts...");
        if (cleanupAgreementIds.length > 0) {
            await Signature.deleteMany({ agreementId: { $in: cleanupAgreementIds } });
            await HourLog.deleteMany({ agreementId: { $in: cleanupAgreementIds } });
            await CreditApproval.deleteMany({ agreementId: { $in: cleanupAgreementIds } });
            await Evaluation.deleteMany({ agreementId: { $in: cleanupAgreementIds } });
            await Agreement.deleteMany({ _id: { $in: cleanupAgreementIds } });
        }
        if (cleanupOfferIds.length > 0) await Offer.deleteMany({ _id: { $in: cleanupOfferIds } });
        if (cleanupOppIds.length > 0) await Opportunity.deleteMany({ _id: { $in: cleanupOppIds } });
        if (cleanupEmployerIds.length > 0) await Employer.deleteMany({ _id: { $in: cleanupEmployerIds } });
        if (cleanupUserIds.length > 0) await User.deleteMany({ _id: { $in: cleanupUserIds } });
        console.log("✓ Cleanup finished.");

        if (server) await new Promise((resolve) => server.close(resolve));
        if (mongoose.connection.readyState !== 0) await mongoose.connection.close();
        process.exit(process.exitCode || 0);
    }
}

runInternshipLifecycleTests();
