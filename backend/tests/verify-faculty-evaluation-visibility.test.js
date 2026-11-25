const path = require("path");
const dotenv = require("dotenv");
dotenv.config({ path: path.join(__dirname, "../.env") });

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

// Preload models
require("../models/User");
require("../models/Rubric");
require("../models/Agreement");
require("../models/Evaluation");

const User = require("../models/User");
const Agreement = require("../models/Agreement");
const Evaluation = require("../models/Evaluation");

const JWT_SECRET = process.env.JWT_SECRET || "default_jwt_secret_change_in_production";

function createToken(user) {
    return jwt.sign(
        {
            userId: user._id,
            role: user.role,
            email: user.email,
            institutionId: user.institutionId,
            department: user.department
        },
        JWT_SECRET,
        { expiresIn: "1h" }
    );
}

async function runTest() {
    console.log("=== VERIFY FACULTY EVALUATION VISIBILITY & SECURITY TEST ===");

    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✓ Connected to MongoDB Atlas");

    try {
        // 1. Locate Krish, Neha Tiwari, Shreya Rawat
        const krish = await User.findOne({ email: "thakurkrishup60@gmail.com" });
        const neha = await User.findOne({ email: "nehatiwari89@gmail.com" });
        const shreya = await User.findOne({ email: "shreyarawat72@gmail.com" });

        if (!krish || !neha || !shreya) {
            throw new Error(`Users missing: krish=${!!krish}, neha=${!!neha}, shreya=${!!shreya}`);
        }

        console.log(`✓ Located target users:
  - Student: ${krish.name} (${krish.uid}, Reg: ${krish.universityId})
  - Industry Supervisor: ${neha.name} (${neha.uid})
  - Faculty Supervisor: ${shreya.name} (${shreya.uid})`);

        // 2. Check Agreement
        const agreement = await Agreement.findOne({
            studentId: krish._id,
            facultySupervisorId: shreya._id
        });
        if (!agreement) {
            throw new Error("Krish's agreement with Shreya Rawat not found!");
        }
        console.log(`✓ Located Krish's Agreement: ${agreement._id} (status: ${agreement.status})`);

        // 3. Check Evaluation in DB
        const evaluation = await Evaluation.findOne({
            studentId: krish._id,
            agreementId: agreement._id
        });
        if (!evaluation) {
            throw new Error("Evaluation record for Krish does not exist!");
        }
        console.log(`✓ Located Krish's Evaluation: ${evaluation._id}
  - Score: ${evaluation.score}
  - Evaluator: ${evaluation.evaluatorId} (matches Neha: ${evaluation.evaluatorId.equals(neha._id)})
  - Status: ${evaluation.status}
  - Remarks: "${evaluation.remarks}"`);

        // Test API endpoints by simulating Express req/res or running direct queries
        const evaluationController = require("../controllers/evaluationController");

        // Helper to simulate request/response
        const mockCall = async (fn, req) => {
            return new Promise((resolve) => {
                const res = {
                    statusCode: 200,
                    status(code) {
                        this.statusCode = code;
                        return this;
                    },
                    json(data) {
                        resolve({ statusCode: this.statusCode, data });
                    }
                };
                fn(req, res).catch((err) => resolve({ statusCode: 500, error: err }));
            });
        };

        // Test 1: Shreya Rawat calls getFacultyEvaluations
        console.log("\n[Test 1] Shreya Rawat calls getFacultyEvaluations...");
        const shreyaReq = {
            user: {
                _id: shreya._id,
                role: shreya.role,
                department: shreya.department
            }
        };
        const resFacEvals = await mockCall(evaluationController.getFacultyEvaluations, shreyaReq);
        if (resFacEvals.statusCode !== 200 || !resFacEvals.data.success) {
            throw new Error(`getFacultyEvaluations failed: ${JSON.stringify(resFacEvals)}`);
        }
        const krishEvalFound = resFacEvals.data.evaluations.find(e => e.studentId?._id?.toString() === krish._id.toString());
        if (!krishEvalFound) {
            throw new Error("Krish's evaluation not returned for Shreya Rawat!");
        }
        console.log(`✓ Shreya Rawat received ${resFacEvals.data.count} evaluation(s). Krish's eval confirmed:`);
        console.log(`  - Student Name: ${krishEvalFound.studentId.name}`);
        console.log(`  - Student Reg: ${krishEvalFound.studentId.universityId || krishEvalFound.studentId.uid}`);
        console.log(`  - Evaluator: ${krishEvalFound.evaluatorId.name} (${krishEvalFound.evaluatorId.role})`);
        console.log(`  - Score: ${krishEvalFound.score}`);
        console.log(`  - Rubric: ${krishEvalFound.rubricId?.name}`);

        // Test 2: Shreya Rawat calls getAgreementEvaluations
        console.log("\n[Test 2] Shreya Rawat calls getAgreementEvaluations for Krish's agreement...");
        const shreyaAgrReq = {
            user: {
                _id: shreya._id,
                role: shreya.role,
                department: shreya.department
            },
            params: { agreementId: agreement._id.toString() }
        };
        const resAgrEvals = await mockCall(evaluationController.getAgreementEvaluations, shreyaAgrReq);
        if (resAgrEvals.statusCode !== 200 || !resAgrEvals.data.success) {
            throw new Error(`getAgreementEvaluations failed: ${JSON.stringify(resAgrEvals)}`);
        }
        console.log(`✓ Shreya Rawat successfully accessed agreement evaluations: count=${resAgrEvals.data.count}`);

        // Test 3: Unrelated Faculty Supervisor RBAC Security
        console.log("\n[Test 3] Unrelated Faculty Supervisor checks RBAC isolation...");
        const unrelatedFaculty = await User.findOne({
            role: "FACULTY_SUPERVISOR",
            _id: { $ne: shreya._id }
        });
        if (unrelatedFaculty) {
            const unrelatedReq = {
                user: {
                    _id: unrelatedFaculty._id,
                    role: unrelatedFaculty.role,
                    department: unrelatedFaculty.department
                }
            };
            const resUnrelatedFac = await mockCall(evaluationController.getFacultyEvaluations, unrelatedReq);
            const leakCheck = resUnrelatedFac.data?.evaluations?.some(e => e.studentId?._id?.toString() === krish._id.toString());
            if (leakCheck) {
                throw new Error("SECURITY VIOLATION: Unrelated faculty was able to see Krish's evaluation!");
            }
            console.log(`✓ Unrelated faculty (${unrelatedFaculty.name}) correctly sees 0 evaluations for Krish.`);

            // Also test getAgreementEvaluations access control
            const resForbiddenAgr = await mockCall(evaluationController.getAgreementEvaluations, {
                user: {
                    _id: unrelatedFaculty._id,
                    role: unrelatedFaculty.role
                },
                params: { agreementId: agreement._id.toString() }
            });
            if (resForbiddenAgr.statusCode !== 403) {
                throw new Error(`SECURITY VIOLATION: Expected 403 for unrelated faculty on agreement, got ${resForbiddenAgr.statusCode}`);
            }
            console.log("✓ Unrelated faculty received 403 Forbidden when attempting to access Krish's agreement evaluations.");
        } else {
            console.log("⚠ No second faculty supervisor in DB to test isolation against.");
        }

        // Test 4: Student views own evaluation via getMyEvaluations
        console.log("\n[Test 4] Krish views own evaluation via getMyEvaluations...");
        const krishReq = {
            user: {
                _id: krish._id,
                role: krish.role
            }
        };
        const resMyEvals = await mockCall(evaluationController.getMyEvaluations, krishReq);
        if (resMyEvals.statusCode !== 200 || !resMyEvals.data.evaluations.some(e => e._id.toString() === evaluation._id.toString())) {
            throw new Error("Student was unable to retrieve their own evaluation!");
        }
        console.log(`✓ Krish successfully retrieved their evaluation (count=${resMyEvals.data.count}).`);

        console.log("\n=======================================================");
        console.log("ALL FACULTY EVALUATION VISIBILITY & SECURITY TESTS PASSED!");
        console.log("=======================================================");
    } finally {
        await mongoose.disconnect();
        console.log("Disconnected from MongoDB Atlas.");
    }
}

runTest().catch((err) => {
    console.error("Test failed with error:", err);
    process.exit(1);
});
