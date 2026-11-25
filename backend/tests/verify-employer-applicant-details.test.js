const path = require("path");
const dotenv = require("dotenv");
dotenv.config({ path: path.join(__dirname, "../.env") });

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const assert = require("assert");

require("../models/User");
require("../models/Employer");
require("../models/Opportunity");
require("../models/Application");

const User = require("../models/User");
const Employer = require("../models/Employer");
const Opportunity = require("../models/Opportunity");
const Application = require("../models/Application");
const { generateToken } = require("../utils/jwt");

const BASE_URL = process.env.API_URL || "http://localhost:5000";

async function runTest() {
    console.log("================================================================================");
    console.log(" WORKLEDGER — EMPLOYER APPLICANT DETAILS & REVIEW AUDIT");
    console.log("================================================================================");

    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✓ Connected to MongoDB Atlas");

    try {
        // 1. Locate Opportunity "Full stack"
        const opp = await Opportunity.findById("6aea3e85c05ff99b71c42e3a");
        assert(opp, "Opportunity 'Full stack' (6aea3e85c05ff99b71c42e3a) must exist in DB");
        console.log(`\n[Audit 1] Opportunity Identified: "${opp.title}" (ID: ${opp._id})`);

        // 2. Locate Employer User Karan Raj
        const karan = await User.findOne({ email: "karan32raj@gmail.com" });
        assert(karan, "Employer User Karan Raj must exist");
        console.log(`[Audit 1] Employer User: ${karan.name} (${karan.email}, UID: ${karan.uid})`);

        // 3. Check actual MongoDB applications for this opportunity
        const rawApps = await Application.find({ opportunityId: opp._id }).lean();
        console.log(`[Audit 1] Actual Applications in MongoDB for this opportunity: ${rawApps.length}`);
        assert(rawApps.length >= 5, `Expected at least 5 applications, found ${rawApps.length}`);

        for (let i = 0; i < rawApps.length; i++) {
            const a = rawApps[i];
            const stu = await User.findById(a.studentId).lean();
            console.log(`  (${i + 1}) App ID: ${a._id} | Student: ${stu?.name || 'Unknown'} (${stu?.email}) | Reg: ${stu?.universityId || stu?.registrationNumber || 'N/A'} | Status: ${a.status}`);
        }

        // 4. Test GET /api/opportunities/employer/my
        console.log("\n[Audit 2] Calling GET /api/opportunities/employer/my as Karan Raj...");
        const karanToken = generateToken(karan);
        const resMyOpps = await fetch(`${BASE_URL}/api/opportunities/employer/my`, {
            headers: { Authorization: `Bearer ${karanToken}` }
        });
        assert.strictEqual(resMyOpps.status, 200, `Expected 200 OK, got ${resMyOpps.status}`);
        const oppsBody = await resMyOpps.json();
        assert(oppsBody.success, "Response success must be true");

        const targetOpp = oppsBody.opportunities.find(o => o._id.toString() === opp._id.toString());
        assert(targetOpp, "Target opportunity 'Full stack' must be present in employer's opportunity list");
        console.log(`✓ 'Full stack' retrieved with applicantCount: ${targetOpp.applicantCount} (matches DB count: ${targetOpp.applicantCount === rawApps.length})`);
        assert.strictEqual(targetOpp.applicantCount, rawApps.length, "applicantCount must match actual DB applications count");

        // 5. Test GET /api/applications/opportunity/:opportunityId
        console.log(`\n[Audit 3] Calling GET /api/applications/opportunity/${opp._id} as Karan Raj...`);
        const resApplicants = await fetch(`${BASE_URL}/api/applications/opportunity/${opp._id}`, {
            headers: { Authorization: `Bearer ${karanToken}` }
        });
        assert.strictEqual(resApplicants.status, 200, `Expected 200 OK, got ${resApplicants.status}`);
        const applicantsBody = await resApplicants.json();
        assert(applicantsBody.success, "Response success must be true");

        const returnedApplicants = applicantsBody.applicants || applicantsBody.applications || [];
        console.log(`✓ Returned ${returnedApplicants.length} applicants (count: ${applicantsBody.count})`);
        assert.strictEqual(returnedApplicants.length, rawApps.length, "All applications must be returned");

        // Verify each applicant's populated and enriched attributes
        returnedApplicants.forEach((app, idx) => {
            const student = app.studentId;
            const academic = app.academicProfile || app.demoAcademicProfile;
            assert(student, `Applicant ${idx + 1} must have populated studentId`);
            assert(student.name, `Applicant ${idx + 1} student must have name`);
            assert(student.email, `Applicant ${idx + 1} student must have email`);
            assert(academic, `Applicant ${idx + 1} must have academicProfile`);
            assert(academic.registrationNumber, `Applicant ${idx + 1} must have registrationNumber`);
            assert(academic.cgpa !== undefined, `Applicant ${idx + 1} must have cgpa`);
            assert(app.status, `Applicant ${idx + 1} must have status`);
            console.log(`  ✓ Applicant ${idx + 1}: ${student.name} | Reg: ${academic.registrationNumber} | CGPA: ${academic.cgpa} | Dept: ${academic.department || academic.branch} | Status: ${app.status}`);
        });

        // 6. Test RBAC Security Boundary (Unrelated employer should receive 403 Forbidden)
        console.log("\n[Audit 4] Testing Employer Isolation & Ownership Boundaries...");
        const unrelatedEmployer = await User.findOne({
            role: "EMPLOYER_ADMIN",
            _id: { $ne: karan._id }
        });
        if (unrelatedEmployer) {
            const unrelatedToken = generateToken(unrelatedEmployer);
            const resForbidden = await fetch(`${BASE_URL}/api/applications/opportunity/${opp._id}`, {
                headers: { Authorization: `Bearer ${unrelatedToken}` }
            });
            console.log(`✓ Unrelated employer (${unrelatedEmployer.name}) received HTTP ${resForbidden.status}`);
            assert.strictEqual(resForbidden.status, 403, "Unrelated employer must receive HTTP 403 Forbidden");
        } else {
            console.log("⚠ No secondary employer found in DB to test isolation against.");
        }

        // 7. Test Student Access Restriction (Student cannot view applicants)
        const studentUser = await User.findOne({ role: "STUDENT" });
        if (studentUser) {
            const studentToken = generateToken(studentUser);
            const resStudentForbidden = await fetch(`${BASE_URL}/api/applications/opportunity/${opp._id}`, {
                headers: { Authorization: `Bearer ${studentToken}` }
            });
            console.log(`✓ Student role received HTTP ${resStudentForbidden.status}`);
            assert.strictEqual(resStudentForbidden.status, 403, "Student must receive HTTP 403 Forbidden");
        }

        // 8. Test Review Status Update (PATCH /api/applications/:id/status)
        console.log("\n[Audit 5] Testing Application Status Review Action...");
        const testApp = returnedApplicants[0];
        const originalStatus = testApp.status;
        const resStatusUpdate = await fetch(`${BASE_URL}/api/applications/${testApp._id}/status`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${karanToken}`
            },
            body: JSON.stringify({
                status: originalStatus, // preserve status
                reviewNotes: "Audit verified review note"
            })
        });
        assert.strictEqual(resStatusUpdate.status, 200, `Expected 200 OK for status update, got ${resStatusUpdate.status}`);
        const updateBody = await resStatusUpdate.json();
        assert(updateBody.success, "Status update response must be successful");
        console.log(`✓ Status update action verified successfully on Application ${testApp._id}.`);

        console.log("\n================================================================================");
        console.log(" ALL AUDIT CHECKS PASSED SUCCESSFULLY (100%)");
        console.log("================================================================================");
    } finally {
        await mongoose.disconnect();
        console.log("Disconnected from MongoDB Atlas.");
    }
}

runTest().catch((err) => {
    console.error("Test failed with error:", err);
    process.exit(1);
});
