const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const assert = require("assert");
const http = require("http");
const connectDB = require("../config/database");
const User = require("../models/User");
const Agreement = require("../models/Agreement");
const Signature = require("../models/Signature");
const { generateToken } = require("../utils/jwt");

// Helper to make API requests to localhost:5000
function apiRequest(method, urlPath, token, body = null) {
    return new Promise((resolve, reject) => {
        const payload = body ? JSON.stringify(body) : null;
        const headers = {
            "Content-Type": "application/json"
        };
        if (token) headers["Authorization"] = `Bearer ${token}`;
        if (payload) headers["Content-Length"] = Buffer.byteLength(payload);

        const req = http.request({
            hostname: "localhost",
            port: 5000,
            path: urlPath,
            method,
            headers
        }, (res) => {
            let data = "";
            res.on("data", chunk => data += chunk);
            res.on("end", () => {
                try {
                    const parsed = JSON.parse(data);
                    resolve({ status: res.statusCode, data: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, raw: data });
                }
            });
        });

        req.on("error", reject);
        if (payload) req.write(payload);
        req.end();
    });
}

async function run() {
    try {
        await connectDB();
        console.log("================================================================================");
        console.log(" WORKLEDGER — FACULTY SUPERVISOR AGREEMENT VISIBILITY AUDIT ");
        console.log("================================================================================");

        // 1. Fetch Users
        const shreya = await User.findOne({ email: "shreyarawat72@gmail.com" });
        const krish = await User.findOne({ email: "thakurkrishup60@gmail.com" });
        const karan = await User.findOne({ email: "karan32raj@gmail.com" });
        const unrelatedFaculty = await User.findOne({ email: "faculty.supervisor@university.edu" });

        assert(shreya, "Shreya Rawat must exist");
        assert(krish, "Krish must exist");
        assert(karan, "Karan Raj must exist");
        assert(unrelatedFaculty, "Unrelated faculty supervisor must exist");

        const shreyaToken = generateToken(shreya);
        const unrelatedToken = generateToken(unrelatedFaculty);

        console.log(`\n[Audit 1] Authenticated Shreya Rawat: UID=${shreya.uid}, Role=${shreya.role}, Dept=${shreya.department}`);
        console.log(`[Audit 1] Student Krish: UID=${krish.uid}, RegNo=${krish.registrationNumber}`);
        console.log(`[Audit 1] Employer Karan Raj: UID=${karan.uid}`);

        // Ensure baseline state for Krish's agreement
        await Agreement.collection.updateOne(
            { studentId: krish._id },
            { $set: { facultySupervisorId: shreya._id, status: "PENDING_SIGNATURE", signedAt: null } }
        );
        const krishAgreementDoc = await Agreement.findOne({ studentId: krish._id });
        await Signature.collection.updateOne(
            { agreementId: krishAgreementDoc._id, signerRole: "FACULTY_SUPERVISOR" },
            { $set: { signerId: shreya._id, status: "PENDING", signedAt: null, signatureReference: null } }
        );

        // 2. Check Dashboard Stats for Shreya Rawat
        console.log("\n[Audit 2] Checking Faculty Dashboard KPIs for Shreya Rawat...");
        const statsRes = await apiRequest("GET", "/api/dashboard/stats", shreyaToken);
        assert.strictEqual(statsRes.status, 200, "Dashboard stats must return 200");
        console.log("  -> Dashboard Stats Response:", statsRes.data.stats);
        assert(statsRes.data.stats.assignedStudents >= 1, "Assigned students must be at least 1");
        assert(statsRes.data.stats.pendingAgreements >= 1, "Pending agreements must be at least 1");
        console.log("  ✓ PASS: Shreya Rawat dashboard statistics reflect assigned student and pending agreement.");

        // 3. Check Agreements Retrieval for Shreya Rawat
        console.log("\n[Audit 3] Retrieving Tripartite Agreements via GET /api/agreements/my for Shreya Rawat...");
        const myAgsRes = await apiRequest("GET", "/api/agreements/my", shreyaToken);
        assert.strictEqual(myAgsRes.status, 200, "GET /api/agreements/my must return 200");
        console.log(`  -> Retrieved ${myAgsRes.data.count} agreement(s) for Shreya Rawat.`);

        const krishAgr = myAgsRes.data.agreements.find(a => 
            a.studentId?._id?.toString() === krish._id.toString() ||
            a.studentId?.uid === krish.uid
        );

        assert(krishAgr, "Krish's agreement must be present in Shreya Rawat's agreements list!");
        console.log("  -> Found Krish's Agreement:", {
            _id: krishAgr._id,
            studentName: krishAgr.studentId?.name,
            studentUid: krishAgr.studentId?.uid,
            employerName: krishAgr.employerId?.name || krishAgr.employerId?.companyName,
            status: krishAgr.status,
            signaturesCount: krishAgr.signatures?.length
        });

        assert.strictEqual(krishAgr.status, "PENDING_SIGNATURE", "Agreement status must be PENDING_SIGNATURE");
        console.log("  ✓ PASS: Krish's agreement is fully visible in Shreya Rawat's agreement listing.");

        // 4. Check Detailed Signatures Breakdown
        console.log("\n[Audit 4] Checking Agreement Signatures via GET /api/agreements/:id...");
        const detailRes = await apiRequest("GET", `/api/agreements/${krishAgr._id}`, shreyaToken);
        assert.strictEqual(detailRes.status, 200, "GET /api/agreements/:id must return 200");

        const sigs = detailRes.data.signatures || [];
        console.log(`  -> Found ${sigs.length} digital signature slots.`);

        const studentSig = sigs.find(s => s.signerRole === "STUDENT");
        const employerSig = sigs.find(s => s.signerRole === "EMPLOYER_ADMIN");
        const facultySig = sigs.find(s => s.signerRole === "FACULTY_SUPERVISOR");

        assert(studentSig, "Student signature slot must exist");
        assert(employerSig, "Employer signature slot must exist");
        assert(facultySig, "Faculty supervisor signature slot must exist");

        console.log("  - Student Signature:", {
            signerId: studentSig.signerId?._id || studentSig.signerId,
            status: studentSig.status,
            signedAt: studentSig.signedAt
        });
        assert.strictEqual(studentSig.status, "SIGNED", "Student signature must be preserved as SIGNED");

        console.log("  - Employer Signature:", {
            signerId: employerSig.signerId?._id || employerSig.signerId,
            status: employerSig.status,
            signedAt: employerSig.signedAt
        });
        assert.strictEqual(employerSig.status, "SIGNED", "Employer signature must be preserved as SIGNED");

        console.log("  - Faculty Signature:", {
            signerId: facultySig.signerId?._id || facultySig.signerId,
            status: facultySig.status,
            signerRole: facultySig.signerRole
        });
        assert.strictEqual((facultySig.signerId?._id || facultySig.signerId).toString(), shreya._id.toString(), "Faculty signature slot must belong to Shreya Rawat");
        console.log(`  ✓ PASS: Student & Employer signatures are preserved as SIGNED; Faculty slot status is ${facultySig.status} for Shreya.`);

        // 5. Unrelated Faculty Authorization Boundary
        console.log("\n[Audit 5] Testing Authorization Boundaries for Unrelated Faculty...");
        const unrelMyAgs = await apiRequest("GET", "/api/agreements/my", unrelatedToken);
        const hasKrish = unrelMyAgs.data.agreements?.some(a => a._id.toString() === krishAgr._id.toString());
        assert.strictEqual(hasKrish, false, "Unrelated faculty must NOT see Krish's agreement in GET /api/agreements/my");
        console.log("  -> Unrelated faculty /api/agreements/my does not leak Krish's agreement.");

        const unrelDetail = await apiRequest("GET", `/api/agreements/${krishAgr._id}`, unrelatedToken);
        assert.strictEqual(unrelDetail.status, 403, "Unrelated faculty must receive 403 Forbidden for agreement details");
        console.log("  -> Unrelated faculty GET /api/agreements/:id rejected with HTTP 403 Forbidden.");

        const unrelSign = await apiRequest("POST", `/api/agreements/${krishAgr._id}/sign`, unrelatedToken, {
            signatureReference: "HACK_SIGN"
        });
        assert.strictEqual(unrelSign.status, 403, "Unrelated faculty must receive 403 Forbidden when attempting to sign");
        console.log("  -> Unrelated faculty POST /api/agreements/:id/sign rejected with HTTP 403 Forbidden.");
        console.log("  ✓ PASS: Zero unauthorized data leakage or signing capability across faculty boundaries.");

        // 6. Test Shreya Rawat Countersigning
        console.log("\n[Audit 6] Checking Shreya Rawat Countersignature Status...");
        if (facultySig.status === "PENDING") {
            const signRes = await apiRequest("POST", `/api/agreements/${krishAgr._id}/sign`, shreyaToken, {
                signatureReference: "FACULTY_VERIFIED_SIGNATURE"
            });
            assert.strictEqual(signRes.status, 200, "Shreya signing must return 200 OK");
            assert.strictEqual(signRes.data.isFullyExecuted, true, "Agreement must become fully executed upon 3rd signature");
            console.log("  -> Signing Response:", signRes.data.message);
        } else {
            console.log("  -> Agreement is already signed by Shreya Rawat.");
        }

        // Verify status in DB
        const execAgr = await Agreement.findById(krishAgr._id);
        assert.strictEqual(execAgr.status, "EXECUTED", "Agreement in MongoDB must be EXECUTED");
        const execSigs = await Signature.find({ agreementId: krishAgr._id });
        const allSigned = execSigs.every(s => s.status === "SIGNED");
        assert.strictEqual(allSigned, true, "All 3 signatures in MongoDB must be SIGNED");
        console.log("  ✓ PASS: Agreement verified as fully EXECUTED with all 3 signatures SIGNED.");

        // 7. Verify fully executed state is preserved
        console.log("\n[Audit 7] Verifying fully executed agreement state is preserved...");
        const fullyExecutedAgr = await Agreement.findById(krishAgr._id);
        const allSigs = await Signature.find({ agreementId: krishAgr._id });
        const isEverySigSigned = allSigs.every(s => s.status === "SIGNED");
        assert.strictEqual(fullyExecutedAgr.status, "EXECUTED", "Agreement status must be EXECUTED");
        assert.strictEqual(isEverySigSigned, true, "All 3 signatures must be SIGNED");
        console.log("  ✓ Agreement verified as fully EXECUTED with all 3 digital signatures intact.");

        console.log("\n================================================================================");
        console.log(" ALL 7 FACULTY AGREEMENT VISIBILITY AUDIT CHECKS PASSED (100%) ");
        console.log("================================================================================");
    } catch (err) {
        console.error("Test failure:", err);
        process.exit(1);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
}

run();
