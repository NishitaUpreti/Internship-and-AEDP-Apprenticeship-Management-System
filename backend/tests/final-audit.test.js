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

async function runFinalAuditTests() {
    console.log("============================================================");
    console.log(" MILESTONE 4: FINAL INTEGRATION & SECURITY AUDIT TEST SUITE ");
    console.log("============================================================\n");

    process.env.NODE_ENV = "test";
    const testDbUri = process.env.MONGODB_TEST_URI || process.env.MONGODB_URI;
    await connectDB(testDbUri);

    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            serverPort = server.address().port;
            console.log(`[Setup] Audit test server listening on 127.0.0.1:${serverPort}\n`);
            resolve();
        });
    });

    const time = Date.now();
    let stepsPassed = 0;

    const cleanupUserIds = [];
    const cleanupAgreementIds = [];
    const cleanupOfferIds = [];
    const cleanupOppIds = [];
    const cleanupEmployerIds = [];

    try {
        // =============================================================
        // SECTION 1: COMPLETE END-TO-END WORKFLOW VERIFICATION (15 STEPS)
        // =============================================================
        console.log("--- SECTION 1: 15-STEP END-TO-END WORKFLOW ---");

        // Step 1: Student registration & login
        console.log("[Step 1] Student registration and login...");
        const resRegStu = await request("POST", "/api/auth/signup", {
            firstName: "Siddharth",
            lastName: "Verma",
            email: `student.audit.${time}@univ.example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "student"
        });
        assert.strictEqual(resRegStu.status, 201);
        const stuToken = resRegStu.body.token;
        const stuUser = resRegStu.body.user;
        cleanupUserIds.push(stuUser.id || stuUser._id);

        const resLoginStu = await request("POST", "/api/auth/login", {
            email: `student.audit.${time}@univ.example.com`,
            password: "Password123!"
        });
        assert.strictEqual(resLoginStu.status, 200);
        console.log("  ✓ Step 1 Passed: Student successfully registered and authenticated.");
        stepsPassed++;

        // Setup Employer Admin
        const resRegEmp = await request("POST", "/api/auth/signup", {
            name: "Audit Corp Lead",
            email: `employer.audit.${time}@auditcorp.example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "employer"
        });
        assert.strictEqual(resRegEmp.status, 201);
        const empToken = resRegEmp.body.token;
        const empUser = resRegEmp.body.user;
        cleanupUserIds.push(empUser.id || empUser._id);

        // Employer creates opportunity
        const resOpp = await request(
            "POST",
            "/api/opportunities",
            {
                title: "Autonomous Vehicle Systems Intern",
                description: "Embedded systems development and CAN-bus telemetry analysis.",
                type: "INTERNSHIP",
                location: "Bengaluru, Karnataka",
                stipend: { amount: 35000, currency: "INR", period: "MONTHLY" },
                openPositions: 2
            },
            { Authorization: `Bearer ${empToken}` }
        );
        assert.strictEqual(resOpp.status, 201);
        const oppId = resOpp.body.opportunity._id;
        cleanupOppIds.push(oppId);

        // Step 2: Student browses opportunities
        console.log("[Step 2] Student browses opportunities...");
        const resBrowse = await request("GET", "/api/opportunities?search=Autonomous");
        assert.strictEqual(resBrowse.status, 200);
        assert.ok(resBrowse.body.count >= 1);
        console.log("  ✓ Step 2 Passed: Student browses open opportunities.");
        stepsPassed++;

        // Step 3: Student applies for opportunity
        console.log("[Step 3] Student applies for an opportunity...");
        const resApply = await request(
            "POST",
            "/api/applications",
            {
                opportunityId: oppId,
                coverNote: "Passionate about autonomous vehicles and ROS2 middleware."
            },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resApply.status, 201);
        const appId = resApply.body.application._id;
        console.log("  ✓ Step 3 Passed: Application submitted successfully.");
        stepsPassed++;

        // Step 4: Employer reviews the application
        console.log("[Step 4] Employer reviews the application...");
        const resReview = await request("GET", `/api/applications/opportunity/${oppId}`, null, {
            Authorization: `Bearer ${empToken}`
        });
        assert.strictEqual(resReview.status, 200);
        const appList = resReview.body.applications || resReview.body.applicants || [];
        assert.ok(appList.some((a) => a._id === appId));
        console.log("  ✓ Step 4 Passed: Employer reviews applicant pool.");
        stepsPassed++;

        // Step 5: Employer updates application status to OFFERED
        console.log("[Step 5] Employer updates application status to OFFERED...");
        const resOffer = await request(
            "PATCH",
            `/api/applications/${appId}/status`,
            {
                status: "OFFERED",
                reviewNotes: "Passed technical screening with distinction. Formal offer extended."
            },
            { Authorization: `Bearer ${empToken}` }
        );
        assert.strictEqual(resOffer.status, 200);
        assert.strictEqual(resOffer.body.application.status, "OFFERED");
        assert.ok(resOffer.body.offer !== undefined);
        const offerId = resOffer.body.offer._id;
        cleanupOfferIds.push(offerId);
        console.log("  ✓ Step 5 Passed: Offer extended and Offer record generated.");
        stepsPassed++;

        // Step 6: Offer is accepted by student
        console.log("[Step 6] Student accepts the offer...");
        const resAccept = await request(
            "POST",
            `/api/applications/${appId}/accept-offer`,
            null,
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resAccept.status, 200);
        assert.strictEqual(resAccept.body.application.status, "ACCEPTED");
        assert.strictEqual(resAccept.body.offer.status, "ACCEPTED");
        console.log("  ✓ Step 6 Passed: Offer officially accepted by student.");
        stepsPassed++;

        // Setup Faculty Supervisor
        const resRegFac = await request("POST", "/api/auth/signup", {
            firstName: "Dr. Homi",
            lastName: "Bhabha",
            email: `faculty.audit.${time}@univ.example.com`,
            password: "Password123!",
            confirmPassword: "Password123!",
            role: "FACULTY_SUPERVISOR",
            department: "Electrical Engineering"
        });
        assert.strictEqual(resRegFac.status, 201);
        const facToken = resRegFac.body.token;
        const facUser = resRegFac.body.user;
        cleanupUserIds.push(facUser.id || facUser._id);

        // Step 7: Tripartite agreement is created
        console.log("[Step 7] Tripartite agreement is created...");
        const resAgreement = await request(
            "POST",
            "/api/agreements",
            {
                offerId,
                facultySupervisorId: facUser.id || facUser._id,
                templateVersion: "v1.0-NEP"
            },
            { Authorization: `Bearer ${empToken}` }
        );
        assert.strictEqual(resAgreement.status, 201);
        const agreementId = resAgreement.body.agreement._id;
        cleanupAgreementIds.push(agreementId);
        assert.strictEqual(resAgreement.body.agreement.status, "PENDING_SIGNATURE");
        console.log("  ✓ Step 7 Passed: Tripartite agreement created with 3 signature slots.");
        stepsPassed++;

        // Step 8: Student, employer, and faculty supervisor sign
        console.log("[Step 8] Student, employer, and faculty supervisor sign...");
        const signStu = await request(
            "POST",
            `/api/agreements/${agreementId}/sign`,
            { signatureReference: "SIG-STU-FINAL" },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(signStu.status, 200);
        assert.strictEqual(signStu.body.isFullyExecuted, false);

        const signEmp = await request(
            "POST",
            `/api/agreements/${agreementId}/sign`,
            { signatureReference: "SIG-EMP-FINAL" },
            { Authorization: `Bearer ${empToken}` }
        );
        assert.strictEqual(signEmp.status, 200);
        assert.strictEqual(signEmp.body.isFullyExecuted, false);

        const signFac = await request(
            "POST",
            `/api/agreements/${agreementId}/sign`,
            { signatureReference: "SIG-FAC-FINAL" },
            { Authorization: `Bearer ${facToken}` }
        );
        assert.strictEqual(signFac.status, 200);

        // Step 9: Agreement becomes EXECUTED only after all required signatures
        console.log("[Step 9] Verifying Agreement is EXECUTED...");
        assert.strictEqual(signFac.body.isFullyExecuted, true);
        assert.strictEqual(signFac.body.agreement.status, "EXECUTED");
        console.log("  ✓ Step 8 & 9 Passed: All 3 parties signed, agreement EXECUTED.");
        stepsPassed += 2;

        // Step 10: Student submits working hours
        console.log("[Step 10] Student submits working hours...");
        const resHour = await request(
            "POST",
            "/api/hours",
            {
                agreementId,
                date: new Date(Date.now() - 86400000).toISOString(),
                hours: 8,
                description: "Configured CAN bus telemetry filters."
            },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resHour.status, 201);
        const hourLogId = resHour.body.hourLog._id;
        console.log("  ✓ Step 10 Passed: Work hours logged successfully.");
        stepsPassed++;

        // Step 11: Assigned supervisor approves or rejects hours
        console.log("[Step 11] Assigned supervisor approves hours...");
        const resVerifyHour = await request(
            "POST",
            `/api/hours/${hourLogId}/verify`,
            { decision: "APPROVED", remarks: "Timesheet confirmed against lab log." },
            { Authorization: `Bearer ${facToken}` }
        );
        assert.strictEqual(resVerifyHour.status, 200);
        assert.strictEqual(resVerifyHour.body.hourLog.status, "VERIFIED");
        console.log("  ✓ Step 11 Passed: Hours verified with supervisor remarks.");
        stepsPassed++;

        // Add verified hours to qualify for NEP credits
        await HourLog.create([
            {
                studentId: stuUser.id || stuUser._id,
                agreementId,
                date: new Date(Date.now() - 2 * 86400000),
                hours: 20,
                status: "VERIFIED"
            },
            {
                studentId: stuUser.id || stuUser._id,
                agreementId,
                date: new Date(Date.now() - 3 * 86400000),
                hours: 20,
                status: "VERIFIED"
            },
            {
                studentId: stuUser.id || stuUser._id,
                agreementId,
                date: new Date(Date.now() - 4 * 86400000),
                hours: 20,
                status: "VERIFIED"
            }
        ]);

        // Step 12: Student requests academic credits based on verified hours
        console.log("[Step 12] Student requests academic credits...");
        const resMappings = await request("GET", "/api/credits/mappings", null, {
            Authorization: `Bearer ${stuToken}`
        });
        const mappingId = resMappings.body.mappings[0]._id;

        const resCreditReq = await request(
            "POST",
            "/api/credits/request",
            {
                agreementId,
                creditMappingId: mappingId,
                remarks: "Completed 68 verified work hours."
            },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resCreditReq.status, 201);
        const creditApprovalId = resCreditReq.body.creditApproval._id;
        console.log("  ✓ Step 12 Passed: NEP credit endorsement request submitted.");
        stepsPassed++;

        // Step 13: Authorized faculty/coordinator approves or rejects request
        console.log("[Step 13] Faculty supervisor approves credit endorsement...");
        const resApproveCredit = await request(
            "PATCH",
            `/api/credits/${creditApprovalId}/decision`,
            { decision: "APPROVED", remarks: "Approved for semester credit conversion." },
            { Authorization: `Bearer ${facToken}` }
        );
        assert.strictEqual(resApproveCredit.status, 200);
        assert.strictEqual(resApproveCredit.body.creditApproval.status, "APPROVED");
        console.log("  ✓ Step 13 Passed: Academic credits officially endorsed.");
        stepsPassed++;

        // Step 14: Workplace evaluation is submitted
        console.log("[Step 14] Workplace performance evaluation is submitted...");
        const resEval = await request(
            "POST",
            "/api/evaluations",
            {
                agreementId,
                studentId: stuUser.id || stuUser._id,
                score: 95,
                remarks: "Outstanding problem solver and collaborator.",
                status: "COMPLETED"
            },
            { Authorization: `Bearer ${facToken}` }
        );
        assert.strictEqual(resEval.status, 200);
        assert.strictEqual(resEval.body.evaluation.score, 95);
        console.log("  ✓ Step 14 Passed: Workplace evaluation scored and recorded.");
        stepsPassed++;

        // Step 15: Student views updated internship, hours, evaluation, and credits
        console.log("[Step 15] Student views updated dashboard information...");
        const resStuStats = await request("GET", "/api/dashboard/stats", null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resStuStats.status, 200);
        assert.strictEqual(resStuStats.body.stats.agreementStatus, "EXECUTED");
        assert.ok(resStuStats.body.stats.verifiedHours >= 68);
        assert.ok(resStuStats.body.stats.creditsEarned >= 2);

        const resMyCredits = await request("GET", "/api/credits/my", null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resMyCredits.status, 200);
        assert.ok(resMyCredits.body.approvedCredits >= 2);

        const resMyEvals = await request("GET", "/api/evaluations/my", null, {
            Authorization: `Bearer ${stuToken}`
        });
        assert.strictEqual(resMyEvals.status, 200);
        assert.strictEqual(resMyEvals.body.evaluations[0].score, 95);
        console.log("  ✓ Step 15 Passed: Student dashboard shows real-time verified hours, agreement, credits, and evaluations.");
        stepsPassed++;

        // =============================================================
        // SECTION 2: EIGHT-ROLE AUTHORIZATION MATRIX
        // =============================================================
        console.log("\n--- SECTION 2: EIGHT-ROLE AUTHORIZATION MATRIX ---");

        const roles = [
            "STUDENT",
            "EMPLOYER_ADMIN",
            "INDUSTRY_SUPERVISOR",
            "FACULTY_SUPERVISOR",
            "INTERNSHIP_COORDINATOR",
            "HOD",
            "DEAN",
            "ADMIN"
        ];

        const roleTokens = {};
        for (const r of roles) {
            const u = await User.create({
                name: `User ${r}`,
                email: `role.${r.toLowerCase()}.${time}@test.example.com`,
                passwordHash: "$2a$10$abcdefghijklmnopqrstuvwxyz123456",
                role: r,
                userType: ["EMPLOYER_ADMIN", "INDUSTRY_SUPERVISOR"].includes(r) ? "EXTERNAL" : "INTERNAL",
                universityId: !["EMPLOYER_ADMIN", "INDUSTRY_SUPERVISOR"].includes(r) ? `U-${r}-${time}` : undefined,
                externalIdentityRef: ["EMPLOYER_ADMIN", "INDUSTRY_SUPERVISOR"].includes(r) ? `E-${r}-${time}` : undefined,
                isActive: true
            });
            cleanupUserIds.push(u._id);
            roleTokens[r] = generateToken(u);
        }

        // Test Student role: cannot create opportunities
        const resStuOpp = await request("POST", "/api/opportunities", { title: "Hacked" }, {
            Authorization: `Bearer ${roleTokens.STUDENT}`
        });
        assert.strictEqual(resStuOpp.status, 403);
        console.log("  ✓ Role STUDENT: Correctly denied opportunity creation (HTTP 403).");

        // Test Student role: cannot verify hours
        const resStuVerifyH = await request("POST", `/api/hours/${hourLogId}/verify`, { decision: "APPROVED" }, {
            Authorization: `Bearer ${roleTokens.STUDENT}`
        });
        assert.strictEqual(resStuVerifyH.status, 403);
        console.log("  ✓ Role STUDENT: Correctly denied hour verification (HTTP 403).");

        // Test Supervisor: can view pending hours
        const resSupPending = await request("GET", "/api/hours/pending", null, {
            Authorization: `Bearer ${roleTokens.INDUSTRY_SUPERVISOR}`
        });
        assert.strictEqual(resSupPending.status, 200);
        console.log("  ✓ Role INDUSTRY_SUPERVISOR: Permitted pending hours access.");

        // Test Faculty: can evaluate
        const resFacEval = await request("GET", "/api/evaluations/rubrics", null, {
            Authorization: `Bearer ${roleTokens.FACULTY_SUPERVISOR}`
        });
        assert.strictEqual(resFacEval.status, 200);
        console.log("  ✓ Role FACULTY_SUPERVISOR: Permitted rubric access.");

        // Test Coordinator, HOD, Dean, Admin: all get dashboard stats
        for (const adminRole of ["INTERNSHIP_COORDINATOR", "HOD", "DEAN", "ADMIN"]) {
            const resStats = await request("GET", "/api/dashboard/stats", null, {
                Authorization: `Bearer ${roleTokens[adminRole]}`
            });
            assert.strictEqual(resStats.status, 200);
            assert.strictEqual(resStats.body.stats.complianceRate, "100%");
        }
        console.log("  ✓ Roles COORDINATOR, HOD, DEAN, ADMIN: Institutional governance active.");
        stepsPassed += 5;

        // =============================================================
        // SECTION 3: SECURITY BOUNDARY & INTEGRITY TESTS
        // =============================================================
        console.log("\n--- SECTION 3: SECURITY AUDIT & DEFENSE-IN-DEPTH ---");

        // 1. Unauthenticated request rejection
        const resUnauth = await request("GET", "/api/dashboard/stats");
        assert.strictEqual(resUnauth.status, 401);
        console.log("  ✓ Unauthenticated requests rejected with HTTP 401.");

        // 2. Duplicate agreement prevention
        const resDupAgreement = await request(
            "POST",
            "/api/agreements",
            { offerId, facultySupervisorId: facUser.id || facUser._id },
            { Authorization: `Bearer ${empToken}` }
        );
        assert.strictEqual(resDupAgreement.status, 409);
        console.log("  ✓ Duplicate tripartite agreement rejected with HTTP 409 Conflict.");

        // 3. Immutability of verified hours
        const resModHour = await request(
            "PUT",
            `/api/hours/${hourLogId}`,
            { hours: 10 },
            { Authorization: `Bearer ${stuToken}` }
        );
        assert.strictEqual(resModHour.status, 400);
        console.log("  ✓ Immutability enforced: Approved hour logs locked against modification.");

        // 4. IDOR Protection: Competitor cannot sign another employer's agreement
        const resCompSign = await request(
            "POST",
            `/api/agreements/${agreementId}/sign`,
            { signatureReference: "COMP-HACK" },
            { Authorization: `Bearer ${roleTokens.EMPLOYER_ADMIN}` }
        );
        assert.strictEqual(resCompSign.status, 403);
        console.log("  ✓ IDOR Protection: Cross-employer agreement signing blocked with HTTP 403.");

        // 5. Audit Trail Integrity
        const auditEntries = await models.AuditEntry.find({
            entityId: { $in: [agreementId, creditApprovalId] }
        });
        assert.ok(auditEntries.length >= 2);
        console.log(`  ✓ Audit Trail Integrity: ${auditEntries.length} immutable audit entries verified.`);
        stepsPassed += 5;

        console.log("\n============================================================");
        console.log(` ALL ${stepsPassed} FINAL AUDIT & VERIFICATION CHECKS PASSED!`);
        console.log("============================================================\n");
    } catch (err) {
        console.error("\n❌ Final audit test failed:", err);
        process.exitCode = 1;
    } finally {
        console.log("[Cleanup] Cleaning up isolated audit artifacts...");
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

runFinalAuditTests();
