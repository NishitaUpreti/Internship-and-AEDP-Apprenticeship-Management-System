const assert = require("assert");

const API_BASE = "http://localhost:5000/api";

async function post(url, body, token = null) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}${url}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
}

async function get(url, token = null) {
    const headers = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}${url}`, {
        method: "GET",
        headers
    });
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/pdf")) {
        const buffer = await res.arrayBuffer();
        return { status: res.status, buffer: Buffer.from(buffer), isPdf: true };
    }
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data, isPdf: false };
}

async function runTests() {
    console.log("============================================================");
    console.log(" WORKLEDGER CERTIFICATE SYSTEM INTEGRATION & SECURITY SUITE ");
    console.log("============================================================\n");

    let passed = 0;
    let failed = 0;

    function check(name, condition) {
        if (condition) {
            console.log(`  ✓ ${name}`);
            passed++;
        } else {
            console.error(`  ❌ FAIL: ${name}`);
            failed++;
        }
    }

    try {
        // 1. Authenticate Actors
        console.log("[1/6] Authenticating Institutional & Student Actors...");

        const adminLogin = await post("/auth/login", {
            email: "tanu.singh@university.edu",
            password: "P15#6335bc56!32"
        });
        check("Admin login successful", adminLogin.status === 200 && adminLogin.data.token);
        const adminToken = adminLogin.data.token;

        const coordLogin = await post("/auth/login", {
            email: "amit.sharma@university.edu",
            password: "P15#FB007554!45"
        });
        check("Coordinator login successful", coordLogin.status === 200 && coordLogin.data.token);
        const coordToken = coordLogin.data.token;

        const devLogin = await post("/auth/login", {
            email: "dev.malhotra15@example.com",
            password: "Test@1234"
        });
        check("Student (Dev Malhotra) login successful", devLogin.status === 200 && devLogin.data.token);
        const devToken = devLogin.data.token;

        // 2. Public Verification & Edge Cases
        console.log("\n[2/6] Testing Public Verification & Edge Cases...");
        const invalidVerify = await get("/certificates/verify/WL-NON-EXISTENT-999");
        check("Invalid certificate number returns 404", invalidVerify.status === 404 && !invalidVerify.data.isValid);

        // 3. Certificate Eligibility Check
        console.log("\n[3/6] Testing Certificate Eligibility Endpoint...");
        const eligibilityRes = await get("/certificates/eligibility", adminToken);
        check("Admin can fetch eligibility list", eligibilityRes.status === 200 && eligibilityRes.data.success);
        console.log(`    Total Records: ${eligibilityRes.data.count}, Eligible: ${eligibilityRes.data.eligibleCount}, Already Issued: ${eligibilityRes.data.issuedCount}`);

        const devEligible = eligibilityRes.data.records.find(r => r.student.email === "dev.malhotra15@example.com");
        check("Dev Malhotra found in agreements", !!devEligible);
        if (devEligible) {
            console.log(`    Dev Malhotra Eligibility: ${devEligible.isEligible}, Reasons: ${JSON.stringify(devEligible.reasons)}`);
            console.log(`    Verified Hours: ${devEligible.checklist.totalVerifiedHours}, Credits: ${devEligible.checklist.creditsEarned}`);
        }

        // 4. Role Authorization: Student cannot issue certificates
        console.log("\n[4/6] Testing RBAC: Unauthorized Role Issuance Prevention...");
        const studentIssueAttempt = await post("/certificates/issue", {
            agreementId: devEligible?.agreementId || "6aec47a5e50ba4512ad59d4e"
        }, devToken);
        check("Student is forbidden from issuing certificate (403)", studentIssueAttempt.status === 403);

        // 5. Certificate Issuance by Authorized Admin / Coordinator
        console.log("\n[5/6] Testing Certificate Issuance Workflow...");
        let issuedCertNumber = null;

        if (devEligible && devEligible.isEligible && !devEligible.checklist.alreadyIssued) {
            const issueRes = await post("/certificates/issue", {
                agreementId: devEligible.agreementId,
                signatoryName: "Prof. Priya Verma",
                signatoryDesignation: "Head of Dept, Computer Science & Engineering"
            }, coordToken);

            check("Coordinator issues certificate successfully (201)", issueRes.status === 201 && issueRes.data.success);
            issuedCertNumber = issueRes.data.certificate.certificateNumber;
            console.log(`    Issued Certificate Number: ${issuedCertNumber}`);

            // Test duplicate issuance prevention
            const duplicateAttempt = await post("/certificates/issue", {
                agreementId: devEligible.agreementId
            }, adminToken);
            check("Duplicate issuance prevented with 409 Conflict", duplicateAttempt.status === 409);
        } else if (devEligible?.checklist?.alreadyIssued) {
            issuedCertNumber = devEligible.checklist.certificateNumber;
            console.log(`    Certificate already exists: ${issuedCertNumber}`);
            check("Existing certificate identified", !!issuedCertNumber);

            // Test duplicate issuance prevention
            const duplicateAttempt = await post("/certificates/issue", {
                agreementId: devEligible.agreementId
            }, adminToken);
            check("Duplicate issuance prevented with 409 Conflict", duplicateAttempt.status === 409);
        } else {
            console.log("    Note: Agreement not currently eligible; testing existing or test certificate creation");
        }

        // 6. Public Verification of Issued Certificate
        console.log("\n[6/6] Testing Public Verification & PDF Download...");
        if (issuedCertNumber) {
            const publicVerify = await get(`/certificates/verify/${issuedCertNumber}`);
            check("Public verification succeeds (200 OK)", publicVerify.status === 200 && publicVerify.data.isValid);
            check("Public response includes certificate number", publicVerify.data.certificate.certificateNumber === issuedCertNumber);
            check("Public response includes student name", publicVerify.data.certificate.studentName === "Dev Malhotra");
            check("Public response hides internal password hashes and tokens", !publicVerify.data.certificate.password && !publicVerify.data.certificate.token);

            // Student fetching their own certificates
            const studentCerts = await get("/certificates/my-certificates", devToken);
            check("Student retrieves their issued certificate", studentCerts.status === 200 && studentCerts.data.count >= 1);

            // Student downloading PDF
            const downloadRes = await get(`/certificates/${issuedCertNumber}/download`, devToken);
            check("Student downloads valid PDF certificate", downloadRes.status === 200 && downloadRes.isPdf && downloadRes.buffer.length > 3000);
            if (downloadRes.isPdf) {
                const header = downloadRes.buffer.subarray(0, 5).toString();
                check("PDF header is '%PDF-'", header === "%PDF-");
                console.log(`    Downloaded Certificate PDF Size: ${downloadRes.buffer.length} bytes`);
            }
        }

        // All Stats endpoint check
        const statsRes = await get("/certificates/stats", adminToken);
        check("Admin can view certificate statistics", statsRes.status === 200 && statsRes.data.stats);

        console.log("\n============================================================");
        console.log(` TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
        console.log("============================================================\n");

        if (failed > 0) {
            process.exit(1);
        }
    } catch (err) {
        console.error("Test execution failed with error:", err);
        process.exit(1);
    }
}

runTests();
