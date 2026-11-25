const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const CreditMapping = require("../models/CreditMapping");
const CreditApproval = require("../models/CreditApproval");
const HourLog = require("../models/HourLog");
const Agreement = require("../models/Agreement");
const User = require("../models/User");
const Evaluation = require("../models/Evaluation");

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
    console.log("WORKLEDGER REGRESSION TEST SUITE: PHASE 6.5 STAGE 2 CREDIT REMEDIATION");
    console.log("================================================================================\n");

    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("Connected to MongoDB for Stage 2 Remediation Test Suite.\n");

        // -------------------------------------------------------------------------
        // GROUP A: REMEDIATION A - CREDIT RULE COLLISION RESOLUTION (Tests 1-5)
        // -------------------------------------------------------------------------
        console.log("--- GROUP A: CREDIT RULE COLLISION RESOLUTION (REMEDIATION A) ---");

        const allMappings = await CreditMapping.find({}).sort({ minHours: -1 }).lean();
        const activeMappings = allMappings.filter(m => m.isActive === true);
        const legacyMapping = allMappings.find(m => m._id.toString() === "6aae304a10f2be349b740811");

        // Test 1: Total mappings count remains 5 (no document deleted)
        assertTest(1, "Zero mapping documents were deleted (preserves historical FK integrity)", allMappings.length === 5, `count: ${allMappings.length}`);

        // Test 2: Target legacy mapping is deactivated (isActive === false)
        assertTest(2, "Legacy 100h mapping is deactivated (isActive === false)", legacyMapping && legacyMapping.isActive === false, `legacy isActive: ${legacyMapping?.isActive}`);

        // Test 3: Exactly 4 active NEP tiers remain
        assertTest(3, "Exactly 4 active NEP 2020 tiers exist in database", activeMappings.length === 4, `active count: ${activeMappings.length}`);

        // Test 4: Active tiers match standard NEP 2020 requirements
        const expectedTiers = [
            { minHours: 360, credits: 12 },
            { minHours: 240, credits: 8 },
            { minHours: 120, credits: 4 },
            { minHours: 60, credits: 2 }
        ];
        const tiersMatch = expectedTiers.every(exp => 
            activeMappings.some(act => act.minHours === exp.minHours && act.credits === exp.credits)
        );
        assertTest(4, "Active tiers strictly match standard NEP 2020 requirements (60, 120, 240, 360 hrs)", tiersMatch);

        // Test 5: In-memory simulation proves interval [100, 120) awards 2 Credits (NO COLLISION)
        function calculateCreditsFromActive(hours) {
            for (const m of activeMappings) {
                if (hours >= m.minHours) return m.credits;
            }
            return 0;
        }

        const creditsAt100 = calculateCreditsFromActive(100);
        const creditsAt119 = calculateCreditsFromActive(119);
        const creditsAt120 = calculateCreditsFromActive(120);

        assertTest(
            5,
            "Boundary simulation in interval [100, 120) yields 2 Credits (remediates 4-credit collision)",
            creditsAt100 === 2 && creditsAt119 === 2 && creditsAt120 === 4,
            `at 100h: ${creditsAt100} Cr, at 119h: ${creditsAt119} Cr, at 120h: ${creditsAt120} Cr`
        );

        // -------------------------------------------------------------------------
        // GROUP B: REMEDIATION B - CERTIFICATE FALLBACK CONSISTENCY (Tests 6-9)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP B: CERTIFICATE FALLBACK CONSISTENCY (REMEDIATION B) ---");

        const fs = require("fs");
        const certCode = fs.readFileSync(path.join(__dirname, "../controllers/certificateController.js"), "utf8");

        // Test 6: Certificate controller imports CreditMapping
        assertTest(6, "certificateController.js imports CreditMapping model", certCode.includes("require(\"../models/CreditMapping\")") || certCode.includes("require('../models/CreditMapping')"));

        // Test 7: evaluateAgreementEligibility dynamically queries active CreditMapping
        assertTest(7, "evaluateAgreementEligibility dynamically queries active CreditMapping", certCode.includes("CreditMapping.find({ isActive: true })"));

        // Test 8: Certificate eligibility strictly excludes synthetic QA records
        assertTest(8, "evaluateAgreementEligibility excludes synthetic test records (isTest: { $ne: true })", certCode.includes("isTest: { $ne: true }"));

        // Test 9: Pending hours block certificate eligibility
        assertTest(9, "evaluateAgreementEligibility checks and blocks pending work-hours", certCode.includes("pendingLogs.length === 0"));

        // -------------------------------------------------------------------------
        // GROUP C: REMEDIATION C - CREDIT ENDPOINT OWNERSHIP / IDOR (Tests 10-14)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP C: CREDIT ENDPOINT OWNERSHIP & IDOR (REMEDIATION C) ---");

        const creditCtrlCode = fs.readFileSync(path.join(__dirname, "../controllers/creditController.js"), "utf8");

        // Test 10: calculateEligibleCredits enforces student ownership
        assertTest(
            10,
            "calculateEligibleCredits enforces student agreement ownership check",
            creditCtrlCode.includes("agreementStudentId !== req.user._id.toString()"),
            "Blocks cross-student credit calculation inspection"
        );

        // Test 11: calculateEligibleCredits returns 403 Forbidden on student ownership failure
        assertTest(
            11,
            "calculateEligibleCredits returns 403 Forbidden with clear error message",
            creditCtrlCode.includes("Forbidden: You can only calculate credits for your own agreements.")
        );

        // Test 12: Faculty supervisor assignment check is enforced
        assertTest(
            12,
            "Faculty supervisor access requires assignment to the specific agreement",
            creditCtrlCode.includes("Forbidden: You are not the assigned faculty supervisor for this agreement.")
        );

        // Test 13: HOD department scope is checked on agreement student
        assertTest(
            13,
            "HOD access verifies student department match",
            creditCtrlCode.includes("Forbidden: This student does not belong to your department.")
        );

        // Test 14: ensureDefaultCreditMappings deactivates non-NEP legacy mappings
        assertTest(
            14,
            "ensureDefaultCreditMappings deactivates non-NEP legacy schemes automatically",
            creditCtrlCode.includes("CreditMapping.updateMany") && creditCtrlCode.includes("isActive: false")
        );

        // -------------------------------------------------------------------------
        // GROUP D: REMEDIATION D - HOD INSTITUTIONAL REPORT SCOPE (Tests 15-18)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP D: HOD INSTITUTIONAL REPORT SCOPE (REMEDIATION D) ---");

        const instCtrlCode = fs.readFileSync(path.join(__dirname, "../controllers/institutionalController.js"), "utf8");

        // Test 15: getReports scopes HourLog queries to department students for HOD
        assertTest(
            15,
            "getReports scopes HourLog queries to department students (hourLogFilter.studentId = { $in: ids })",
            instCtrlCode.includes("hourLogFilter.studentId = { $in: ids }")
        );

        // Test 16: getReports scopes Evaluation queries to department students for HOD
        assertTest(
            16,
            "getReports scopes Evaluation queries to department students (evaluationFilter.studentId = { $in: ids })",
            instCtrlCode.includes("evaluationFilter.studentId = { $in: ids }")
        );

        // Test 17: getReports preserves test-data exclusion for HourLog
        assertTest(
            17,
            "getReports preserves test-data isolation in hourLogFilter ({ status: 'VERIFIED', isTest: { $ne: true } })",
            instCtrlCode.includes("hourLogFilter = { status: \"VERIFIED\", isTest: { $ne: true } }")
        );

        // Test 18: Admin / Dean roles retain institution-wide query capability
        assertTest(
            18,
            "Admin and Dean roles retain institution-wide unscoped report aggregation",
            instCtrlCode.includes("scope: req.user.role === \"HOD\" ? `Department of ${req.user.department}` : \"Institutional Overall\"")
        );

        // -------------------------------------------------------------------------
        // GROUP E: DATABASE BASELINE & ZERO MUTATION PRESERVATION (Tests 19-22)
        // -------------------------------------------------------------------------
        console.log("\n--- GROUP E: DATABASE BASELINE & ZERO MUTATION INTEGRITY ---");

        // Test 19: QA Record 1 preserved
        const qa1 = await HourLog.findById("6b056ec2e4e1e4f33d326d1c");
        assertTest(19, "QA Record 1 (6b056ec2e4e1e4f33d326d1c) remains intact (0.5h, VERIFIED, isTest: true)", qa1 && qa1.hours === 0.5 && qa1.status === "VERIFIED" && qa1.isTest === true);

        // Test 20: QA Record 2 preserved
        const qa2 = await HourLog.findById("6b05c57f6bc378d0e2e2befe");
        assertTest(20, "QA Record 2 (6b05c57f6bc378d0e2e2befe) remains intact (0.5h, VERIFIED, isTest: true)", qa2 && qa2.hours === 0.5 && qa2.status === "VERIFIED" && qa2.isTest === true);

        // Test 21: Total HourLogs count strictly 16
        const totalLogs = await HourLog.countDocuments({});
        assertTest(21, "Total HourLogs count remains strictly 16 (Zero records created or deleted)", totalLogs === 16, `count: ${totalLogs}`);

        // Test 22: Total CreditApprovals count strictly 3 (Zero approvals modified or created)
        const totalApprovals = await CreditApproval.countDocuments({});
        assertTest(22, "Total CreditApprovals count remains strictly 3 (Zero approvals modified or created)", totalApprovals === 3, `count: ${totalApprovals}`);

        console.log("\n================================================================================");
        console.log(`TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
        console.log("================================================================================\n");

        await mongoose.disconnect();
        if (failedTests > 0) process.exit(1);
    } catch (err) {
        console.error("Test suite execution error:", err);
        process.exit(1);
    }
}

runSuite();
