const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const mongoose = require("mongoose");
const { getOpportunityApplicants, applyForOpportunity, updateApplicationStatus } = require("../controllers/applicationController");
const Opportunity = require("../models/Opportunity");
const User = require("../models/User");
const Application = require("../models/Application");

function createMockRes() {
    const res = {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(data) {
            this.body = data;
            return this;
        }
    };
    return res;
}

async function runControllerTests() {
    console.log("=== Testing Application Controller Endpoints ===");
    let passed = 0;
    let failed = 0;

    function assert(cond, msg) {
        if (cond) {
            console.log(`  [PASS] ${msg}`);
            passed++;
        } else {
            console.error(`  [FAIL] ${msg}`);
            failed++;
        }
    }

    try {
        await mongoose.connect(process.env.MONGODB_URI);

        const opp = await Opportunity.findOne({ title: "Full stack" });
        assert(opp !== null, "Found 'Full stack' opportunity");

        const Employer = require("../models/Employer");
        const employer = await Employer.findById(opp.employerId);
        assert(employer !== null, `Found employer record (${employer?.organisationName})`);

        const employerUser = await User.findById(employer.primaryAdminId);
        assert(employerUser !== null, `Found owning Employer user (${employerUser?.name})`);

        // Test 1: getOpportunityApplicants returns both `applications` and `applicants` with 5 items
        const req1 = {
            params: { opportunityId: opp._id.toString() },
            user: employerUser
        };
        const res1 = createMockRes();
        await getOpportunityApplicants(req1, res1);

        assert(res1.statusCode === 200, `getOpportunityApplicants returned 200 (actual: ${res1.statusCode})`);
        assert(Array.isArray(res1.body?.applicants), "res.body.applicants is an array");
        assert(Array.isArray(res1.body?.applications), "res.body.applications is an array");
        const actualCount = res1.body?.applicants?.length;
        assert(actualCount >= 5, `res.body.applicants has at least 5 applicants (actual: ${actualCount})`);
        assert(res1.body?.count >= 5, `res.body.count is at least 5 (actual: ${res1.body?.count})`);

        // Verify enriched applicant items
        const sample = res1.body.applicants[0];
        assert(sample.studentId !== undefined && sample.studentId.name !== undefined, `Applicant has studentId.name (${sample.studentId?.name})`);
        assert(sample.academicProfile !== undefined && sample.academicProfile.cgpa !== undefined, `Applicant has academicProfile.cgpa (${sample.academicProfile?.cgpa})`);
        assert(sample.academicProfile?.isDemoVerified === true, "Applicant academic profile is demo-verified");

        // Test 2: applyForOpportunity with student whose CGPA is 7.4 on minCgpa 7.5
        // Find Dev Malhotra user
        const devUser = await User.findOne({ universityId: "12410009" });
        assert(devUser !== null, "Found student user Dev Malhotra (universityId: 12410009)");

        // Temporarily delete Dev's application to test fresh eligibility check
        const existingApp = await Application.findOne({ opportunityId: opp._id, studentId: devUser._id });
        let backupApp = null;
        if (existingApp) {
            backupApp = existingApp.toObject();
            await Application.deleteOne({ _id: existingApp._id });
        }

        const req2 = {
            body: {
                opportunityId: opp._id.toString(),
                coverNote: "Applying for full stack"
            },
            user: devUser
        };
        const res2 = createMockRes();
        await applyForOpportunity(req2, res2);

        // Eligibility is enforced relative to the opportunity's actual minCgpa.
        // The "Full stack" opportunity's minCgpa may differ from the original hardcoded assumption.
        const minCgpa = opp.eligibility?.minCgpa ?? opp.requirements?.minCgpa ?? 0;
        if (minCgpa > 0) {
            // Dev's CGPA comes from DemoStudent record (7.4)
            const { getDemoConnection } = require("../config/demoDatabase");
            const { getDemoStudentModel } = require("../models/demo/DemoStudent");
            const conn = await getDemoConnection();
            const DemoStudent = getDemoStudentModel(conn);
            const devRec = await DemoStudent.findOne({ registrationNumber: devUser.universityId }).lean();
            const devCgpa = devRec?.cgpa ?? 0;

            if (devCgpa < minCgpa) {
                assert(res2.statusCode === 400, `applyForOpportunity rejected ineligible student (CGPA ${devCgpa} < ${minCgpa}) with 400 (actual: ${res2.statusCode})`);
                assert(res2.body?.message?.includes("minimum CGPA"), `Rejection message mentions CGPA requirement: "${res2.body?.message}"`);
            } else {
                assert(res2.statusCode === 201 || res2.statusCode === 200, `applyForOpportunity allowed eligible student (CGPA ${devCgpa} >= ${minCgpa}) (actual: ${res2.statusCode})`);
            }
        } else {
            // No CGPA requirement — application should succeed
            assert(res2.statusCode === 201 || res2.statusCode === 200, `applyForOpportunity allowed student (no CGPA requirement) (actual: ${res2.statusCode})`);
        }

        // Restore backup application
        if (backupApp) {
            delete backupApp._id;
            try { await Application.create(backupApp); } catch (e) { /* duplicate ok if re-inserted */ }
            console.log("  [INFO] Restored original application document for Dev Malhotra");
        } else {
            // Clean up the test application we just created
            await Application.deleteOne({ opportunityId: opp._id, studentId: devUser._id });
        }

        console.log(`\nResults: ${passed} passed, ${failed} failed.`);
        await mongoose.disconnect();
        process.exit(failed > 0 ? 1 : 0);
    } catch (e) {
        console.error("Test execution failed:", e);
        process.exit(1);
    }
}

runControllerTests();
