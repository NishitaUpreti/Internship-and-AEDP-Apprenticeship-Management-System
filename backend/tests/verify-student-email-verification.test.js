require("dotenv").config({ path: "./backend/.env" });
process.env.ALLOW_DEV_EMAIL_SIMULATION = "true";
const assert = require("assert");
const mongoose = require("mongoose");
const http = require("http");
const express = require("express");

const { getDemoConnection } = require("../config/demoDatabase");
const { getDemoStudentModel } = require("../models/demo/DemoStudent");
const EmailVerification = require("../models/EmailVerification");
const User = require("../models/User");
const authRoutes = require("../routes/authRoutes");
const { getLastSentOtpForTesting, clearEmailHistoryForTesting } = require("../services/emailService");
const { resetOtpRateLimits } = require("../middleware/otpRateLimiter");

const app = express();
app.use(express.json());
app.use("/api/auth", authRoutes);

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
        if (payload) {
            req.write(payload);
        }
        req.end();
    });
}

async function runTests() {
    console.log("================================================================================");
    console.log("   STUDENT UNIVERSITY VERIFICATION & OTP REGISTRATION TEST SUITE");
    console.log("================================================================================");

    // Connect to databases
    await mongoose.connect(process.env.MONGODB_URI);
    const demoConn = await getDemoConnection();
    const DemoStudent = getDemoStudentModel(demoConn);

    // Start ephemeral server
    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            serverPort = server.address().port;
            console.log(`[INFO] Test harness running on http://127.0.0.1:${serverPort}`);
            resolve();
        });
    });

    const testRegNo = "12410162";
    const testEmail = "yuvraj77yadav@gmail.com";

    try {
        // Clean up any existing test user or verifications for testRegNo
        await User.deleteMany({ $or: [{ universityId: testRegNo }, { email: testEmail }] });
        await EmailVerification.deleteMany({ $or: [{ registrationNumber: testRegNo }, { email: testEmail }] });
        clearEmailHistoryForTesting();
        resetOtpRateLimits();

        // -------------------------------------------------------------------------
        // Test 1: Invalid Registration Number Format
        // -------------------------------------------------------------------------
        console.log("\n[TEST 1] Reject registration number with invalid format");
        {
            const res = await request("POST", "/api/auth/student/initiate-verification", {
                registrationNumber: "99999999"
            });
            assert.strictEqual(res.status, 400, "Should return 400 for non-124 registration number");
            assert.strictEqual(res.body.success, false);
            console.log("✓ Correctly rejected invalid registration number format (400)");
        }

        // -------------------------------------------------------------------------
        // Test 2: Non-existent Registration Number
        // -------------------------------------------------------------------------
        console.log("\n[TEST 2] Reject registration number that does not exist in university DB");
        {
            const res = await request("POST", "/api/auth/student/initiate-verification", {
                registrationNumber: "12499999"
            });
            assert.strictEqual(res.status, 404, "Should return 404 for unlisted student");
            assert.strictEqual(res.body.success, false);
            assert(res.body.message.includes("Student record not found"), "Friendly error message expected");
            console.log("✓ Correctly returned 404 with friendly message for unlisted student");
        }

        // -------------------------------------------------------------------------
        // Test 3: Successful Verification Initiation for Valid Student (12410162)
        // -------------------------------------------------------------------------
        console.log("\n[TEST 3] Initiate verification for valid student 12410162");
        let maskedEmailReceived = "";
        {
            clearEmailHistoryForTesting();
            const res = await request("POST", "/api/auth/student/initiate-verification", {
                registrationNumber: testRegNo
            });
            assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.body)}`);
            assert.strictEqual(res.body.success, true);
            assert(res.body.maskedEmail, "Response should include masked email");
            assert(!res.body.maskedEmail.includes("yuvraj77yadav"), "Full email must NOT be exposed");
            assert(res.body.maskedEmail.includes("@gmail.com"), "Domain should be preserved in mask");
            maskedEmailReceived = res.body.maskedEmail;

            // Check that OTP was sent via emailService
            const sentOtp = getLastSentOtpForTesting(testEmail);
            assert(sentOtp, "An OTP must have been sent to student's email");
            assert.strictEqual(sentOtp.length, 6, "OTP must be 6 digits");
            console.log(`✓ OTP dispatched to ${testEmail} (Masked: ${maskedEmailReceived})`);
            console.log(`✓ Verified 6-digit OTP generated securely`);
        }

        // -------------------------------------------------------------------------
        // Test 4: Enforce Resend Cooldown
        // -------------------------------------------------------------------------
        console.log("\n[TEST 4] Enforce resend cooldown (immediate re-request blocked)");
        {
            const res = await request("POST", "/api/auth/student/initiate-verification", {
                registrationNumber: testRegNo
            });
            assert.strictEqual(res.status, 429, "Immediate re-request should be blocked with 429");
            assert.strictEqual(res.body.success, false);
            assert(res.body.message.includes("Please wait"), "Message should indicate cooldown");
            console.log("✓ Resend cooldown enforced properly (429)");
        }

        // -------------------------------------------------------------------------
        // Test 5: Reject Incorrect OTP with Decrementing Attempts Counter
        // -------------------------------------------------------------------------
        console.log("\n[TEST 5] Reject wrong OTP and decrement attempts");
        {
            const res = await request("POST", "/api/auth/student/verify-otp", {
                registrationNumber: testRegNo,
                otp: "000000"
            });
            assert.strictEqual(res.status, 400, "Wrong OTP should return 400");
            assert.strictEqual(res.body.success, false);
            assert(res.body.remainingAttempts !== undefined, "Should return remaining attempts");
            console.log(`✓ Wrong OTP rejected. Remaining attempts: ${res.body.remainingAttempts}`);
        }

        // -------------------------------------------------------------------------
        // Test 6: Invalidate on Expiration
        // -------------------------------------------------------------------------
        console.log("\n[TEST 6] Reject expired OTP");
        {
            // Simulate expiration by winding back expiresAt in MongoDB
            await EmailVerification.updateOne(
                { registrationNumber: testRegNo },
                { $set: { expiresAt: new Date(Date.now() - 1000) } }
            );

            const sentOtp = getLastSentOtpForTesting(testEmail);
            const res = await request("POST", "/api/auth/student/verify-otp", {
                registrationNumber: testRegNo,
                otp: sentOtp
            });
            assert.strictEqual(res.status, 400, "Expired OTP should return 400");
            assert.strictEqual(res.body.success, false);
            assert(res.body.message.includes("expired"), "Message should mention expired");
            console.log("✓ Expired OTP rejected cleanly (400)");
        }

        // -------------------------------------------------------------------------
        // Test 7: Exceeding Attempt Limits
        // -------------------------------------------------------------------------
        console.log("\n[TEST 7] Lock out verification after maximum attempts (5)");
        {
            // Reset verification to fresh unexpired with 5 attempts used
            await EmailVerification.updateOne(
                { registrationNumber: testRegNo },
                { $set: { expiresAt: new Date(Date.now() + 5 * 60 * 1000), attempts: 5 } }
            );

            const sentOtp = getLastSentOtpForTesting(testEmail);
            const res = await request("POST", "/api/auth/student/verify-otp", {
                registrationNumber: testRegNo,
                otp: sentOtp
            });
            assert.strictEqual(res.status, 429, "Exceeded attempts should return 429");
            assert.strictEqual(res.body.success, false);
            assert(res.body.message.includes("Maximum verification attempts exceeded"), "Notice expected");
            console.log("✓ Brute-force attempt limit strictly enforced (429)");
        }

        // -------------------------------------------------------------------------
        // Test 8: Successful OTP Verification and Academic Details Auto-Fill
        // -------------------------------------------------------------------------
        console.log("\n[TEST 8] Successful OTP verification & Academic details retrieval");
        let verificationToken = "";
        {
            // Reset cooldown and request fresh OTP
            await EmailVerification.deleteMany({ registrationNumber: testRegNo });
            clearEmailHistoryForTesting();
            resetOtpRateLimits();

            const initRes = await request("POST", "/api/auth/student/initiate-verification", {
                registrationNumber: testRegNo
            });
            assert.strictEqual(initRes.status, 200);

            const freshOtp = getLastSentOtpForTesting(testEmail);
            assert(freshOtp, "Fresh OTP generated");

            const verifyRes = await request("POST", "/api/auth/student/verify-otp", {
                registrationNumber: testRegNo,
                otp: freshOtp
            });
            assert.strictEqual(verifyRes.status, 200, `Verify failed: ${JSON.stringify(verifyRes.body)}`);
            assert.strictEqual(verifyRes.body.success, true);
            assert(verifyRes.body.verificationToken, "Verification token must be issued");
            verificationToken = verifyRes.body.verificationToken;

            // Check verified academic details
            const student = verifyRes.body.student;
            assert.strictEqual(student.registrationNumber, testRegNo);
            assert.strictEqual(student.name, "Yuvraj Yadav");
            assert.strictEqual(student.email, testEmail);
            assert.strictEqual(student.cgpa, 8.5);
            assert.strictEqual(student.academicStatus, "ACTIVE");
            console.log(`✓ OTP verified successfully! Verification token issued: ${verificationToken.substring(0, 10)}...`);
            console.log(`✓ Auto-filled academic details verified: ${student.name}, CGPA ${student.cgpa}, ${student.branch}`);
        }

        // -------------------------------------------------------------------------
        // Test 9: Block Registration Without Valid Verification Token
        // -------------------------------------------------------------------------
        console.log("\n[TEST 9] Block student registration without verification token");
        {
            const res = await request("POST", "/api/auth/signup", {
                role: "student",
                registrationNumber: testRegNo,
                password: "Password123!",
                confirmPassword: "Password123!"
            });
            assert.strictEqual(res.status, 400, "Registration without verification token must fail with 400");
            assert.strictEqual(res.body.success, false);
            console.log("✓ Registration without verification token blocked (400)");
        }

        // -------------------------------------------------------------------------
        // Test 10: Block Registration With Forged or Mismatched Registration Number
        // -------------------------------------------------------------------------
        console.log("\n[TEST 10] Block registration with mismatched registration number for token");
        {
            // Ensure 12488888 is not claimed in User
            await User.deleteOne({ universityId: "12488888" });

            const res = await request("POST", "/api/auth/signup", {
                role: "student",
                registrationNumber: "12488888", // different student, mismatched with token (testRegNo)
                verificationToken: verificationToken,
                password: "Password123!",
                confirmPassword: "Password123!"
            });
            assert.strictEqual(res.status, 403, "Mismatched registration number must be blocked with 403");
            assert.strictEqual(res.body.success, false);
            console.log("✓ Mismatched registration number blocked with 403 Forbidden");
        }

        // -------------------------------------------------------------------------
        // Test 11: Complete Student Registration & Invalidate Token (Single-Use)
        // -------------------------------------------------------------------------
        console.log("\n[TEST 11] Complete student registration with valid token & verify single-use");
        {
            const res = await request("POST", "/api/auth/signup", {
                role: "student",
                registrationNumber: testRegNo,
                verificationToken: verificationToken,
                password: "SecureStudent123!",
                confirmPassword: "SecureStudent123!"
            });
            assert.strictEqual(res.status, 201, `Expected 201 Created, got ${res.status}: ${JSON.stringify(res.body)}`);
            assert.strictEqual(res.body.success, true);
            assert(res.body.token, "JWT auth token must be returned");
            assert.strictEqual(res.body.user.name, "Yuvraj Yadav");
            assert.strictEqual(res.body.user.email, testEmail);
            assert.strictEqual(res.body.user.universityId, testRegNo);
            assert.strictEqual(res.body.user.role, "STUDENT");

            // Verify verification record was deleted (single-use)
            const remainingRecord = await EmailVerification.findOne({ registrationNumber: testRegNo });
            assert.strictEqual(remainingRecord, null, "Verification record must be consumed after successful signup");
            console.log("✓ Student registered successfully!");
            console.log("✓ Verification token consumed (cannot be replayed)");
        }

        // -------------------------------------------------------------------------
        // Test 12: Student Login
        // -------------------------------------------------------------------------
        console.log("\n[TEST 12] Student login with newly registered credentials");
        {
            const res = await request("POST", "/api/auth/login", {
                email: testEmail,
                password: "SecureStudent123!"
            });
            assert.strictEqual(res.status, 200, "Login must succeed");
            assert.strictEqual(res.body.success, true);
            assert(res.body.token, "Token must be returned on login");
            assert.strictEqual(res.body.user.role, "STUDENT");
            console.log("✓ Student login succeeded with JWT authentication!");
        }

        // -------------------------------------------------------------------------
        // Test 13: Prevent Duplicate Registration (409)
        // -------------------------------------------------------------------------
        console.log("\n[TEST 13] Prevent duplicate registration of already registered student");
        {
            const res = await request("POST", "/api/auth/student/initiate-verification", {
                registrationNumber: testRegNo
            });
            assert.strictEqual(res.status, 409, "Should return 409 Conflict for already registered student");
            assert.strictEqual(res.body.success, false);
            assert(res.body.message.includes("already been registered"), "Friendly conflict message expected");
            console.log("✓ Duplicate student registration blocked at initiation (409)");
        }

        // -------------------------------------------------------------------------
        // Test 14: Non-Student Public Signup Prohibited (Strict Security Enforcement)
        // -------------------------------------------------------------------------
        console.log("\n[TEST 14] Security: Public signup cannot create non-student accounts (Employer, Faculty, Supervisor)");
        {
            const testEmployerEmail = `test.employer.${Date.now()}@company.com`;
            const res = await request("POST", "/api/auth/signup", {
                name: "Test Employer User",
                email: testEmployerEmail,
                role: "employer",
                password: "Password123!",
                confirmPassword: "Password123!"
            });
            assert.strictEqual(res.status, 403, "Public employer signup must be blocked with 403 Forbidden");
            assert(res.body.message.includes("Security Violation"), "Security error message expected");
            console.log("✓ Public non-student signup strictly blocked with 403 Forbidden per role security policy");
        }

        console.log("\n================================================================================");
        console.log("   ALL 14 TESTS PASSED CLEANLY!");
        console.log("================================================================================\n");

    } finally {
        // Clean up test harness
        if (server) {
            server.close();
        }
        await mongoose.disconnect();
    }
}

runTests().then(() => {
    process.exit(0);
}).catch((err) => {
    console.error("TEST FAILED:", err);
    process.exit(1);
});
