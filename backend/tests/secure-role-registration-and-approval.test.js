require("dotenv").config({ path: "./backend/.env" });
process.env.ALLOW_DEV_EMAIL_SIMULATION = "true";
const assert = require("assert");
const mongoose = require("mongoose");
const http = require("http");
const express = require("express");
const crypto = require("crypto");

const { getDemoConnection } = require("../config/demoDatabase");
const { getDemoStudentModel } = require("../models/demo/DemoStudent");
const EmailVerification = require("../models/EmailVerification");
const User = require("../models/User");
const EmployerAccessRequest = require("../models/EmployerAccessRequest");
const StaffAccessRequest = require("../models/StaffAccessRequest");
const AccountInvitation = require("../models/AccountInvitation");

const authRoutes = require("../routes/authRoutes");
const accessRequestRoutes = require("../routes/accessRequestRoutes");
const adminRoutes = require("../routes/adminRoutes");
const { generateToken } = require("../utils/jwt");
const { clearEmailHistoryForTesting } = require("../services/emailService");
const { resetOtpRateLimits } = require("../middleware/otpRateLimiter");

const app = express();
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/access-requests", accessRequestRoutes);
app.use("/api/admin", adminRoutes);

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

async function runTestSuite() {
    console.log("================================================================================");
    console.log("   SECURE ROLE-BASED REGISTRATION & ACCOUNT APPROVAL TEST SUITE (19 TESTS)");
    console.log("================================================================================");

    // 1. Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        throw new Error("MONGODB_URI missing from environment.");
    }
    await mongoose.connect(mongoUri);
    console.log("[INFO] Connected to MongoDB Atlas");

    // 2. Start Test Server on random port
    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            serverPort = server.address().port;
            console.log(`[INFO] Test server running on http://127.0.0.1:${serverPort}`);
            resolve();
        });
    });

    // 3. Clean up test records
    await EmployerAccessRequest.deleteMany({ officialEmail: /test.*@example\.com|techcorp@example\.com/ });
    await StaffAccessRequest.deleteMany({ institutionalEmail: /test.*@university\.edu|super.*@company\.com/ });
    await AccountInvitation.deleteMany({ email: /.*@example\.com|.*@university\.edu/ });
    await User.deleteMany({ email: /test-pending-.*@example\.com|test-rejected-.*@example\.com|techcorp@example\.com|staff-activated-.*@university\.edu/ });

    // Ensure an Admin user exists for testing
    let adminUser = await User.findOne({ role: "ADMIN" });
    if (!adminUser) {
        adminUser = await User.create({
            name: "Master Administrator",
            email: "admin-test-governance@workledger.io",
            role: "ADMIN",
            userType: "INTERNAL",
            accountStatus: "ACTIVE",
            isActive: true,
            universityId: "ADMIN-0001"
        });
    }
    const adminToken = generateToken(adminUser);

    // Ensure student in DemoStudent exists
    const demoConn = await getDemoConnection();
    const DemoStudent = getDemoStudentModel(demoConn);
    const testStudentReg = "12410162";
    let demoStudent = await DemoStudent.findOne({ registrationNumber: testStudentReg });
    if (!demoStudent) {
        demoStudent = await DemoStudent.create({
            registrationNumber: testStudentReg,
            fullName: "Yuvraj Yadav",
            email: "yuvraj77yadav@gmail.com",
            branch: "Computer Science & Engineering",
            semester: 6,
            cgpa: 8.5,
            academicStatus: "ACTIVE",
            admissionYear: 2022
        });
    }

    // Clean any prior User or Verification for student 12410162
    await User.deleteMany({ email: demoStudent.email.toLowerCase() });
    await EmailVerification.deleteMany({ registrationNumber: testStudentReg });

    resetOtpRateLimits();
    clearEmailHistoryForTesting();

    // -------------------------------------------------------------------------
    // TEST 1: Public Student registration succeeds with valid verified student info
    // -------------------------------------------------------------------------
    console.log("\n[TEST 1] Public Student registration succeeds with valid verified student information");
    // Step 1a: Initiate
    const initRes = await request("POST", "/api/auth/student/initiate-verification", {
        registrationNumber: testStudentReg
    });
    assert.strictEqual(initRes.status, 200, "Initiate verification should return 200");

    // Step 1b: Verify OTP directly with DB hash
    const vDoc = await EmailVerification.findOne({ registrationNumber: testStudentReg });
    assert(vDoc, "EmailVerification document should exist");

    // Find the OTP by testing candidate 6-digit codes against hash
    const jwtSecret = process.env.JWT_SECRET || "default_jwt_secret";
    let foundOtp = null;
    for (let c = 100000; c <= 999999; c++) {
        const candidate = c.toString();
        const h = crypto.createHash("sha256").update(`${testStudentReg}:${candidate}:${jwtSecret}`).digest("hex");
        if (h === vDoc.otpHash) {
            foundOtp = candidate;
            break;
        }
    }
    assert(foundOtp, "Should retrieve generated test OTP");

    const verifyRes = await request("POST", "/api/auth/student/verify-otp", {
        registrationNumber: testStudentReg,
        otp: foundOtp
    });
    assert.strictEqual(verifyRes.status, 200);
    const verificationToken = verifyRes.body.verificationToken;
    assert(verificationToken, "Verification token must be issued");

    // Step 1c: Public signup using student token
    const signupRes = await request("POST", "/api/auth/signup", {
        role: "student",
        registrationNumber: testStudentReg,
        verificationToken,
        password: "StudentPassword123!",
        confirmPassword: "StudentPassword123!"
    });
    assert.strictEqual(signupRes.status, 201, "Student signup should return 201 Created");
    assert.strictEqual(signupRes.body.user.role, "STUDENT");
    assert.strictEqual(signupRes.body.user.email, demoStudent.email.toLowerCase());
    console.log("✓ Public student registration successfully verified with academic data auto-fill!");

    // -------------------------------------------------------------------------
    // TEST 2: Public signup cannot create Employer accounts
    // -------------------------------------------------------------------------
    console.log("\n[TEST 2] Public signup cannot create Employer accounts");
    const empAttempt = await request("POST", "/api/auth/signup", {
        role: "EMPLOYER",
        name: "Malicious Employer",
        email: "fake-emp@example.com",
        password: "Password123!",
        confirmPassword: "Password123!"
    });
    assert.strictEqual(empAttempt.status, 403, "Public signup with EMPLOYER role must be rejected with 403 Forbidden");
    assert(empAttempt.body.message.includes("Security Violation"), "Must provide clear security error message");
    console.log("✓ Public registration strictly rejected EMPLOYER role with 403 Forbidden");

    // -------------------------------------------------------------------------
    // TEST 3: Public signup cannot create Faculty accounts
    // -------------------------------------------------------------------------
    console.log("\n[TEST 3] Public signup cannot create Faculty accounts");
    const facAttempt = await request("POST", "/api/auth/signup", {
        role: "FACULTY",
        name: "Unauthorized Faculty",
        email: "fake-fac@example.com",
        password: "Password123!",
        confirmPassword: "Password123!"
    });
    assert.strictEqual(facAttempt.status, 403, "Public signup with FACULTY role must be rejected with 403 Forbidden");
    console.log("✓ Public registration strictly rejected FACULTY role with 403 Forbidden");

    // -------------------------------------------------------------------------
    // TEST 4: Public signup cannot create Supervisor accounts
    // -------------------------------------------------------------------------
    console.log("\n[TEST 4] Public signup cannot create Supervisor accounts");
    const supAttempt = await request("POST", "/api/auth/signup", {
        role: "SUPERVISOR",
        name: "Unauthorized Supervisor",
        email: "fake-sup@example.com",
        password: "Password123!",
        confirmPassword: "Password123!"
    });
    assert.strictEqual(supAttempt.status, 403, "Public signup with SUPERVISOR role must be rejected with 403 Forbidden");
    console.log("✓ Public registration strictly rejected SUPERVISOR role with 403 Forbidden");

    // -------------------------------------------------------------------------
    // TEST 5: Public signup cannot create Admin accounts
    // -------------------------------------------------------------------------
    console.log("\n[TEST 5] Public signup cannot create Admin accounts");
    const adminAttempt = await request("POST", "/api/auth/signup", {
        role: "ADMIN",
        name: "Attacker Admin",
        email: "attacker-admin@example.com",
        password: "Password123!",
        confirmPassword: "Password123!"
    });
    assert.strictEqual(adminAttempt.status, 403, "Public signup with ADMIN role must be rejected with 403 Forbidden");
    console.log("✓ Public registration strictly rejected ADMIN role with 403 Forbidden");

    // -------------------------------------------------------------------------
    // TEST 6: Users cannot change their own role through profile APIs
    // -------------------------------------------------------------------------
    console.log("\n[TEST 6] Users cannot change their own role through profile APIs");
    const studentUser = await User.findOne({ email: demoStudent.email.toLowerCase() });
    const studentToken = generateToken(studentUser);

    const tamperAttempt = await request("PUT", "/api/auth/profile", {
        role: "ADMIN",
        name: "Tampered Name"
    }, {
        Authorization: `Bearer ${studentToken}`
    });
    assert.strictEqual(tamperAttempt.status, 403, "Attempting to change role must return 403 Forbidden");
    assert(tamperAttempt.body.message.includes("Security violation"), "Tamper check must catch role in body");

    // Verify user role did not change
    const recheckUser = await User.findById(studentUser._id);
    assert.strictEqual(recheckUser.role, "STUDENT", "User role in database must remain STUDENT");
    console.log("✓ Role tampering via PUT /api/auth/profile strictly prevented with 403 Forbidden");

    // -------------------------------------------------------------------------
    // TEST 7: Pending Employer cannot access employer APIs
    // -------------------------------------------------------------------------
    console.log("\n[TEST 7] Pending Employer cannot access employer APIs");
    const pendingEmpUser = await User.create({
        name: "Pending Corp Admin",
        email: "test-pending-emp@example.com",
        role: "EMPLOYER_ADMIN",
        userType: "EXTERNAL",
        accountStatus: "PENDING_APPROVAL",
        isActive: true,
        externalIdentityRef: "EXT-PENDING-001"
    });
    const pendingEmpToken = generateToken(pendingEmpUser);

    const pendingAccess = await request("GET", "/api/auth/employer-only", null, {
        Authorization: `Bearer ${pendingEmpToken}`
    });
    assert.strictEqual(pendingAccess.status, 403, "Pending employer must be denied access with 403");
    console.log("✓ PENDING_APPROVAL user blocked from protected APIs with 403 Forbidden");

    // -------------------------------------------------------------------------
    // TEST 8: Rejected Employer cannot access employer APIs
    // -------------------------------------------------------------------------
    console.log("\n[TEST 8] Rejected Employer cannot access employer APIs");
    const rejectedEmpUser = await User.create({
        name: "Rejected Corp Admin",
        email: "test-rejected-emp@example.com",
        role: "EMPLOYER_ADMIN",
        userType: "EXTERNAL",
        accountStatus: "REJECTED",
        isActive: true,
        externalIdentityRef: "EXT-REJECTED-001"
    });
    const rejectedEmpToken = generateToken(rejectedEmpUser);

    const rejectedAccess = await request("GET", "/api/auth/employer-only", null, {
        Authorization: `Bearer ${rejectedEmpToken}`
    });
    assert.strictEqual(rejectedAccess.status, 403, "Rejected employer must be denied access with 403");
    console.log("✓ REJECTED user blocked from protected APIs with 403 Forbidden");

    // -------------------------------------------------------------------------
    // TEST 9: Unauthenticated users cannot approve access requests
    // -------------------------------------------------------------------------
    console.log("\n[TEST 9] Unauthenticated users cannot approve access requests");
    const unauthApprove = await request("PATCH", "/api/admin/access-requests/507f1f77bcf86cd799439011/approve");
    assert.strictEqual(unauthApprove.status, 401, "Unauthenticated approval must return 401 Unauthorized");
    console.log("✓ Unauthenticated approval request strictly blocked with 401 Unauthorized");

    // -------------------------------------------------------------------------
    // TEST 10: Non-admin users cannot approve access requests
    // -------------------------------------------------------------------------
    console.log("\n[TEST 10] Non-admin users cannot approve access requests");
    const nonAdminApprove = await request("PATCH", "/api/admin/access-requests/507f1f77bcf86cd799439011/approve", {}, {
        Authorization: `Bearer ${studentToken}`
    });
    assert.strictEqual(nonAdminApprove.status, 403, "Student attempting approval must return 403 Forbidden");
    console.log("✓ Non-admin user blocked from approval endpoint with 403 Forbidden");

    // -------------------------------------------------------------------------
    // TEST 11: Admin can view pending requests
    // -------------------------------------------------------------------------
    console.log("\n[TEST 11] Admin can view pending requests");
    // Submit an Employer Access Request
    const empReqRes = await request("POST", "/api/access-requests/employer", {
        companyName: "TechCorp Labs",
        contactPersonName: "Alice Walker",
        officialEmail: "techcorp@example.com",
        phone: "+91 9876543210",
        website: "https://techcorp.example.com",
        description: "Cloud computing and enterprise internship partner."
    });
    assert.strictEqual(empReqRes.status, 201, "Employer request submission should return 201");
    const employerRequestId = empReqRes.body.requestId;

    // Submit a Staff Access Request
    const staffReqRes = await request("POST", "/api/access-requests/staff", {
        fullName: "Dr. Vikram Seth",
        institutionalEmail: "v.seth@university.edu",
        requestedRole: "FACULTY_SUPERVISOR",
        department: "Computer Science & Engineering",
        employeeId: "FAC-9912",
        reason: "Designated faculty mentor for 2026 industrial placements."
    });
    assert.strictEqual(staffReqRes.status, 201, "Staff request submission should return 201");
    const staffRequestId = staffReqRes.body.requestId;

    // Query requests as Admin
    const adminViewRes = await request("GET", "/api/admin/access-requests", null, {
        Authorization: `Bearer ${adminToken}`
    });
    assert.strictEqual(adminViewRes.status, 200, "Admin view should return 200");
    assert(adminViewRes.body.counts.pendingEmployers >= 1, "Should count pending employers");
    assert(adminViewRes.body.counts.pendingStaff >= 1, "Should count pending staff");
    console.log(`✓ Admin successfully retrieved requests (Pending: ${adminViewRes.body.counts.totalPending})`);

    // -------------------------------------------------------------------------
    // TEST 12: Admin can approve requests (generates single-use invitation)
    // -------------------------------------------------------------------------
    console.log("\n[TEST 12] Admin can approve requests");
    const approveRes = await request("PATCH", `/api/admin/access-requests/${employerRequestId}/approve`, {}, {
        Authorization: `Bearer ${adminToken}`
    });
    assert.strictEqual(approveRes.status, 200, "Approval should return 200 OK");
    assert.strictEqual(approveRes.body.status, "APPROVED");
    assert(approveRes.body.invitationUrl, "Should return invitation URL");
    console.log("✓ Admin approved employer request and generated activation invitation");

    // -------------------------------------------------------------------------
    // TEST 13: Admin can reject requests (with reason)
    // -------------------------------------------------------------------------
    console.log("\n[TEST 13] Admin can reject requests");
    const rejectRes = await request("PATCH", `/api/admin/access-requests/${staffRequestId}/reject`, {
        rejectionReason: "Incomplete institutional identification submitted."
    }, {
        Authorization: `Bearer ${adminToken}`
    });
    assert.strictEqual(rejectRes.status, 200, "Rejection should return 200 OK");
    assert.strictEqual(rejectRes.body.status, "REJECTED");
    assert.strictEqual(rejectRes.body.rejectionReason, "Incomplete institutional identification submitted.");
    console.log("✓ Admin successfully rejected staff request with logged justification");

    // -------------------------------------------------------------------------
    // TEST 14: Duplicate access requests are appropriately prevented
    // -------------------------------------------------------------------------
    console.log("\n[TEST 14] Duplicate access requests are appropriately prevented");
    // Submit a fresh pending request
    await request("POST", "/api/access-requests/employer", {
        companyName: "Duplicate Test Corp",
        contactPersonName: "Bob Smith",
        officialEmail: "test-duplicate@example.com",
        phone: "+91 9999988888"
    });

    // Try submitting again with same email
    const duplicateRes = await request("POST", "/api/access-requests/employer", {
        companyName: "Duplicate Test Corp",
        contactPersonName: "Bob Smith",
        officialEmail: "test-duplicate@example.com",
        phone: "+91 9999988888"
    });
    assert.strictEqual(duplicateRes.status, 409, "Duplicate pending request must return 409 Conflict");
    console.log("✓ Duplicate pending access request blocked with 409 Conflict");

    // -------------------------------------------------------------------------
    // TEST 15: Invitation tokens expire
    // -------------------------------------------------------------------------
    console.log("\n[TEST 15] Invitation tokens expire");
    const expiredRawToken = "expired_raw_test_token_1234567890abcdef";
    const expiredTokenHash = crypto.createHash("sha256").update(expiredRawToken).digest("hex");
    await AccountInvitation.create({
        email: "expired-user@example.com",
        role: "EMPLOYER_ADMIN",
        tokenHash: expiredTokenHash,
        requestType: "EMPLOYER",
        requestId: new mongoose.Types.ObjectId(),
        expiresAt: new Date(Date.now() - 1000 * 60 * 60), // Expired 1 hour ago
        isUsed: false,
        invitedBy: adminUser._id
    });

    const expiredActivateRes = await request("POST", "/api/auth/activate-account", {
        token: expiredRawToken,
        password: "NewPassword123!",
        confirmPassword: "NewPassword123!"
    });
    assert.strictEqual(expiredActivateRes.status, 400, "Expired invitation must be rejected with 400");
    assert(expiredActivateRes.body.message.includes("expired"), "Error must state invitation expired");
    console.log("✓ Expired invitation token strictly rejected with 400 Bad Request");

    // -------------------------------------------------------------------------
    // TEST 16: Invitation tokens cannot be reused
    // -------------------------------------------------------------------------
    console.log("\n[TEST 16] Invitation tokens cannot be reused");
    // Extract raw token from the approved employer request in Test 12
    const parsedUrl = new URL(approveRes.body.invitationUrl);
    const validRawToken = parsedUrl.searchParams.get("token");

    // First activation succeeds
    const firstActivate = await request("POST", "/api/auth/activate-account", {
        token: validRawToken,
        password: "EmployerPassword123!",
        confirmPassword: "EmployerPassword123!"
    });
    assert.strictEqual(firstActivate.status, 201, "First activation must succeed with 201");
    assert.strictEqual(firstActivate.body.user.role, "EMPLOYER_ADMIN");

    // Second activation with same token must fail
    const secondActivate = await request("POST", "/api/auth/activate-account", {
        token: validRawToken,
        password: "EmployerPassword123!",
        confirmPassword: "EmployerPassword123!"
    });
    assert.strictEqual(secondActivate.status, 400, "Reusing consumed invitation token must return 400 Bad Request");
    assert(secondActivate.body.message.includes("already been used"), "Error must state token was consumed");
    console.log("✓ Single-use guarantee enforced: Second activation attempt rejected cleanly!");

    // -------------------------------------------------------------------------
    // TEST 17: Invitations cannot be used to change the assigned role
    // -------------------------------------------------------------------------
    console.log("\n[TEST 17] Invitations cannot be used to change the assigned role");
    // Submit a staff request, approve it for FACULTY_SUPERVISOR
    const staff2Res = await request("POST", "/api/access-requests/staff", {
        fullName: "Dr. Ananya Roy",
        institutionalEmail: "staff-activated-ananya@university.edu",
        requestedRole: "FACULTY_SUPERVISOR",
        department: "Information Technology",
        reason: "Academic faculty coordinator."
    });
    const staff2Id = staff2Res.body.requestId;

    const staff2Approve = await request("PATCH", `/api/admin/access-requests/${staff2Id}/approve`, {}, {
        Authorization: `Bearer ${adminToken}`
    });
    const staff2Token = new URL(staff2Approve.body.invitationUrl).searchParams.get("token");

    // Activate attempting to tamper role (passing role: 'ADMIN' in body)
    const tamperRoleActivate = await request("POST", "/api/auth/activate-account", {
        token: staff2Token,
        role: "ADMIN",
        password: "FacultyPassword123!",
        confirmPassword: "FacultyPassword123!"
    });
    assert.strictEqual(tamperRoleActivate.status, 201);
    assert.strictEqual(tamperRoleActivate.body.user.role, "FACULTY_SUPERVISOR", "Activated user must receive pre-authorized role, ignoring any client-sent role");
    console.log("✓ Role bound immutably to invitation: Client cannot escalate privileges during activation");

    // -------------------------------------------------------------------------
    // TEST 18: Existing student OTP verification and signup continue working
    // -------------------------------------------------------------------------
    console.log("\n[TEST 18] Existing student OTP verification and signup continue working");
    // Clean student Yuvraj again
    await User.deleteMany({ email: demoStudent.email.toLowerCase() });
    await EmailVerification.deleteMany({ registrationNumber: testStudentReg });

    resetOtpRateLimits();
    const init2 = await request("POST", "/api/auth/student/initiate-verification", {
        registrationNumber: testStudentReg
    });
    assert.strictEqual(init2.status, 200);

    const vDoc2 = await EmailVerification.findOne({ registrationNumber: testStudentReg });
    let otp2 = null;
    for (let c = 100000; c <= 999999; c++) {
        const candidate = c.toString();
        const h = crypto.createHash("sha256").update(`${testStudentReg}:${candidate}:${jwtSecret}`).digest("hex");
        if (h === vDoc2.otpHash) {
            otp2 = candidate;
            break;
        }
    }
    const verify2 = await request("POST", "/api/auth/student/verify-otp", {
        registrationNumber: testStudentReg,
        otp: otp2
    });
    assert.strictEqual(verify2.status, 200);

    const regStudent2 = await request("POST", "/api/auth/register/student", {
        registrationNumber: testStudentReg,
        verificationToken: verify2.body.verificationToken,
        password: "Password1234!",
        confirmPassword: "Password1234!"
    });
    assert.strictEqual(regStudent2.status, 201);
    assert.strictEqual(regStudent2.body.user.role, "STUDENT");
    console.log("✓ Existing student university OTP flow and registration endpoint operate flawlessly");

    // -------------------------------------------------------------------------
    // TEST 19: Existing login and dashboard functionality for valid users remains functional
    // -------------------------------------------------------------------------
    console.log("\n[TEST 19] Existing login and dashboard functionality for valid users remains functional");
    const loginRes = await request("POST", "/api/auth/login", {
        email: demoStudent.email.toLowerCase(),
        password: "Password1234!"
    });
    assert.strictEqual(loginRes.status, 200, "Login must return 200 OK");
    assert(loginRes.body.token, "JWT token must be returned");

    const meRes = await request("GET", "/api/auth/me", null, {
        Authorization: `Bearer ${loginRes.body.token}`
    });
    assert.strictEqual(meRes.status, 200, "GET /api/auth/me must return 200");
    assert.strictEqual(meRes.body.user.role, "STUDENT");

    const portalRes = await request("GET", "/api/auth/student-only", null, {
        Authorization: `Bearer ${loginRes.body.token}`
    });
    assert.strictEqual(portalRes.status, 200, "Accessing student-only portal must return 200");
    console.log("✓ Student login, token authorization, /me profile, and RBAC portal fully functional!");

    console.log("\n================================================================================");
    console.log("   ALL 19 TESTS PASSED CLEANLY WITH ZERO ERRORS!");
    console.log("================================================================================");
}

runTestSuite()
    .catch((err) => {
        console.error("\n❌ TEST SUITE FAILED:", err);
        process.exit(1);
    })
    .finally(() => {
        if (server) server.close();
        mongoose.disconnect();
    });
