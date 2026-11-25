const assert = require("assert");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const HourLog = require("../models/HourLog");
const HourVerification = require("../models/HourVerification");
const AuditEntry = require("../models/AuditEntry");
const { otpRateLimiter } = require("../middleware/otpRateLimiter");
const { generateToken, verifyToken } = require("../utils/jwt");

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
    console.log("WORKLEDGER TEST SUITE: PHASE 7 STAGE 2 CONTROLLED REMEDIATION");
    console.log("================================================================================\n");

    try {
        // -------------------------------------------------------------------------
        // GROUP A: SECURITY REMEDIATION - OTP RATE LIMITER TEST BYPASS (Tests 1-3)
        // -------------------------------------------------------------------------
        console.log("--- GROUP A: OTP RATE LIMITER TEST BYPASS REMEDIATION (FINDING-7.1-01) ---");

        const limiterCode = fs.readFileSync(path.join(__dirname, "../middleware/otpRateLimiter.js"), "utf8");
        const hasEnvGuard = limiterCode.includes('process.env.NODE_ENV === "test"') || limiterCode.includes("process.env.NODE_ENV === 'test'");
        assertTest(1, "otpRateLimiter strictly restricts test bypass to NODE_ENV === 'test'", hasEnvGuard);

        // Test 2: In production mode, bypass header is ignored
        const origEnv = process.env.NODE_ENV;
        process.env.NODE_ENV = "production";
        const limiterProd = otpRateLimiter({ maxRequests: 2, windowMs: 60000 });
        let nextCalledProd = 0;
        const fakeReqProd = {
            ip: "10.0.0.1",
            body: { registrationNumber: "12499999" },
            headers: { "x-bypass-rate-limit": "test-secret" }
        };
        const fakeResProd = {
            setHeader: () => {},
            status: function(code) { this.statusCode = code; return this; },
            json: function(data) { this.body = data; return this; }
        };

        limiterProd(fakeReqProd, fakeResProd, () => { nextCalledProd++; });
        limiterProd(fakeReqProd, fakeResProd, () => { nextCalledProd++; });
        limiterProd(fakeReqProd, fakeResProd, () => { nextCalledProd++; });

        assertTest(2, "In production mode, bypass header is rejected and rate limiting triggers 429", fakeResProd.statusCode === 429 && nextCalledProd === 2);

        // Test 3: In test mode, bypass header succeeds
        process.env.NODE_ENV = "test";
        const limiterTest = otpRateLimiter({ maxRequests: 1, windowMs: 60000 });
        let nextCalledTest = 0;
        const fakeReqTest = {
            ip: "10.0.0.2",
            body: { registrationNumber: "12488888" },
            headers: { "x-bypass-rate-limit": "test-secret" }
        };
        limiterTest(fakeReqTest, {}, () => { nextCalledTest++; });
        limiterTest(fakeReqTest, {}, () => { nextCalledTest++; });
        assertTest(3, "In test mode, bypass header is permitted for automated testing", nextCalledTest === 2);

        process.env.NODE_ENV = origEnv;

        // -------------------------------------------------------------------------
        // GROUP B: SECURITY REMEDIATION - JWT FALLBACK SECRET (Tests 4-6)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP B: JWT FALLBACK SECRET REMEDIATION (FINDING-7.1-02) ---");

        const jwtCode = fs.readFileSync(path.join(__dirname, "../utils/jwt.js"), "utf8");
        const hasFatalCheck = jwtCode.includes('throw new Error') && jwtCode.includes("JWT_SECRET");
        assertTest(4, "jwt.js throws fatal exception in production if JWT_SECRET is missing", hasFatalCheck);

        // Test 5: Verify fatal throw when NODE_ENV is production and JWT_SECRET is unset
        const origSecret = process.env.JWT_SECRET;
        delete process.env.JWT_SECRET;
        process.env.NODE_ENV = "production";
        let threwInProduction = false;
        try {
            generateToken({ _id: "6b0518e2e4e1e4f33d326cd7", email: "test@geu.edu", role: "STUDENT" });
        } catch (e) {
            threwInProduction = e.message.includes("FATAL CONFIGURATION ERROR");
        }
        assertTest(5, "generateToken throws in production when JWT_SECRET is unset", threwInProduction);

        // Test 6: In development mode, fallback secret allows local execution
        process.env.NODE_ENV = "development";
        delete process.env.JWT_SECRET;
        let tokenDev = null;
        try {
            tokenDev = generateToken({ _id: "6b0518e2e4e1e4f33d326cd7", email: "test@geu.edu", role: "STUDENT" });
        } catch {}
        assertTest(6, "In development mode, token generation succeeds with fallback", typeof tokenDev === "string" && tokenDev.length > 20);

        // Restore original env
        process.env.JWT_SECRET = origSecret;
        process.env.NODE_ENV = origEnv;

        // -------------------------------------------------------------------------
        // GROUP C: DOCUMENTATION COMPLETENESS (Tests 7-8)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP C: DOCUMENTATION COMPLETION (FINDING-7.1-06) ---");

        const readmePath = path.join(__dirname, "../../README.md");
        const readmeContent = fs.readFileSync(readmePath, "utf8");
        const readmeHasSetup = readmeContent.includes("Quick Start & Local Setup") &&
                               readmeContent.includes("Demonstration & Review Accounts") &&
                               readmeContent.includes("Aditya Sharma") &&
                               readmeContent.includes("Docker Compose");
        assertTest(7, "README.md is comprehensive with Quick Start, Demo Accounts, and Docker guides", readmeHasSetup && readmeContent.length > 3000, `size: ${readmeContent.length} bytes`);

        const apiDocPath = path.join(__dirname, "../../docs/API.md");
        const apiDocContent = fs.readFileSync(apiDocPath, "utf8");
        const apiDocHasEndpoints = apiDocContent.includes("/api/auth/login") &&
                                   apiDocContent.includes("/api/hours") &&
                                   apiDocContent.includes("/api/agreements") &&
                                   apiDocContent.includes("/api/credits") &&
                                   apiDocContent.includes("/api/certificates");
        assertTest(8, "docs/API.md is populated with complete REST API specifications", apiDocHasEndpoints && apiDocContent.length > 4000, `size: ${apiDocContent.length} bytes`);

        // -------------------------------------------------------------------------
        // GROUP D: MODAL ACCESSIBILITY (Tests 9-11)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP D: MODAL ACCESSIBILITY ENHANCEMENTS (FINDING-7.1-05) ---");

        const detailsModalCode = fs.readFileSync(path.join(__dirname, "../../frontend/components/opportunities/OpportunityDetailsModal.jsx"), "utf8");
        const detailsHasAria = detailsModalCode.includes('role="dialog"') &&
                               detailsModalCode.includes('aria-modal="true"') &&
                               detailsModalCode.includes('Escape');
        assertTest(9, "OpportunityDetailsModal implements role='dialog', aria-modal, and Escape listener", detailsHasAria);

        const formModalCode = fs.readFileSync(path.join(__dirname, "../../frontend/components/opportunities/OpportunityFormModal.jsx"), "utf8");
        const formHasAria = formModalCode.includes('role="dialog"') &&
                            formModalCode.includes('aria-modal="true"') &&
                            formModalCode.includes('Escape');
        assertTest(10, "OpportunityFormModal implements role='dialog', aria-modal, and Escape listener", formHasAria);

        const listModalCode = fs.readFileSync(path.join(__dirname, "../../frontend/components/opportunities/ApplicantListModal.jsx"), "utf8");
        const listHasAria = listModalCode.includes('role="dialog"') &&
                            listModalCode.includes('aria-modal="true"') &&
                            listModalCode.includes('Escape');
        assertTest(11, "ApplicantListModal implements role='dialog', aria-modal, and Escape listener", listHasAria);

        // -------------------------------------------------------------------------
        // GROUP E: DATABASE BASELINE & ZERO LIVE MUTATION (Tests 12-17)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP E: DATABASE BASELINE & ZERO LIVE MUTATION INTEGRITY ---");

        await mongoose.connect(process.env.MONGODB_URI);

        const qa1 = await HourLog.findById("6b056ec2e4e1e4f33d326d1c").lean();
        assertTest(12, "QA Record 1 (6b056ec2e4e1e4f33d326d1c) remains intact (0.5h, VERIFIED, isTest: true)", qa1 && qa1.hours === 0.5 && qa1.status === "VERIFIED" && qa1.isTest === true);

        const qa2 = await HourLog.findById("6b05c57f6bc378d0e2e2befe").lean();
        assertTest(13, "QA Record 2 (6b05c57f6bc378d0e2e2befe) remains intact (0.5h, VERIFIED, isTest: true)", qa2 && qa2.hours === 0.5 && qa2.status === "VERIFIED" && qa2.isTest === true);

        const totalLogs = await HourLog.countDocuments({});
        assertTest(14, "Total HourLogs count strictly 16 (0 added, 0 deleted)", totalLogs === 16, `count: ${totalLogs}`);

        const totalVerifs = await HourVerification.countDocuments({});
        assertTest(15, "Total HourVerifications count strictly 33 (0 added, 0 deleted)", totalVerifs === 33, `count: ${totalVerifs}`);

        const totalAudits = await AuditEntry.countDocuments({});
        assertTest(16, "Total AuditEntries count strictly 58 (0 test records added)", totalAudits === 58, `count: ${totalAudits}`);

        const adityaLogs = await HourLog.find({ studentId: "6b0518e2e4e1e4f33d326cd7" }).lean();
        const adityaLegitHours = adityaLogs.filter(l => l.status === "VERIFIED" && !l.isTest).reduce((s, l) => s + l.hours, 0);
        assertTest(17, "Aditya Sharma verified academic hours strictly 0.0h (0 Cr)", adityaLegitHours === 0, `verified: ${adityaLegitHours}h`);

        await mongoose.disconnect();

        console.log("\n================================================================================");
        console.log(`TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
        console.log("================================================================================\n");

        if (failedTests > 0) process.exit(1);
    } catch (err) {
        console.error("Test execution error:", err);
        process.exit(1);
    }
}

runSuite();
