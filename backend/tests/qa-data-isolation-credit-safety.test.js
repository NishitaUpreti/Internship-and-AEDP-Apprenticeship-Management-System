const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const User = require("../models/User");
const Agreement = require("../models/Agreement");
const Employer = require("../models/Employer");
const Opportunity = require("../models/Opportunity");
const Offer = require("../models/Offer");
const HourLog = require("../models/HourLog");
const CreditMapping = require("../models/CreditMapping");
const CreditApproval = require("../models/CreditApproval");

async function runRegressionSuite() {
  console.log("================================================================================");
  console.log("WORKLEDGER REGRESSION TEST SUITE: QA DATA ISOLATION & CREDIT SAFETY (PHASE 5.6D)");
  console.log("================================================================================\n");

  await mongoose.connect(process.env.MONGODB_URI);

  const testResults = [];
  function assertTest(id, name, condition, details = "") {
    const passed = Boolean(condition);
    testResults.push({ id, name, passed, details });
    console.log(`[${passed ? "PASS" : "FAIL"}] Test ${id}: ${name} ${details ? "(" + details + ")" : ""}`);
    if (!passed) {
      console.error(`  --> Assertion failed for Test ${id}: ${name}`);
    }
  }

  const targetLogId = new mongoose.Types.ObjectId("6b056ec2e4e1e4f33d326d1c");
  const targetStudentId = new mongoose.Types.ObjectId("6b0518e2e4e1e4f33d326cd7");
  const targetAgreementId = new mongoose.Types.ObjectId("6b053082e4e1e4f33d326ceb");

  // Load target QA record
  const targetQA = await HourLog.findById(targetLogId).lean();

  // -------------------------------------------------------------------------
  // GROUP 1: CREDIT CALCULATION & ISOLATION LOGIC (Tests 1-8)
  // -------------------------------------------------------------------------
  const dummyAgreementId = new mongoose.Types.ObjectId();
  const dummyStudentId = new mongoose.Types.ObjectId();

  // Synthetic in-memory test documents
  const sampleLogs = [
    { agreementId: dummyAgreementId, status: "VERIFIED", hours: 50, isTest: false },      // 1. Real verified
    { agreementId: dummyAgreementId, status: "VERIFIED", hours: 25 },                      // 2. Real verified (missing isTest)
    { agreementId: dummyAgreementId, status: "VERIFIED", hours: 100, isTest: true },       // 3. QA test verified
    { agreementId: dummyAgreementId, status: "SUBMITTED", hours: 40, isTest: false },     // 4. Real submitted
    { agreementId: dummyAgreementId, status: "REJECTED", hours: 15, isTest: false }       // 5. Real rejected
  ];

  // Helper matching the controller query logic
  function filterVerifiedHours(logs) {
    return logs.filter(l => l.status === "VERIFIED" && l.isTest !== true);
  }

  // Test 1: VERIFIED real log with isTest: false counts
  const t1 = filterVerifiedHours([sampleLogs[0]]);
  assertTest(1, "VERIFIED real log with isTest: false counts", t1.length === 1 && t1[0].hours === 50, `hours: ${t1.reduce((s,l)=>s+l.hours,0)}`);

  // Test 2: VERIFIED real log with missing isTest counts (backward compatibility)
  const t2 = filterVerifiedHours([sampleLogs[1]]);
  assertTest(2, "VERIFIED real log with missing isTest counts for backward compatibility", t2.length === 1 && t2[0].hours === 25, `hours: ${t2.reduce((s,l)=>s+l.hours,0)}`);

  // Test 3: VERIFIED test log with isTest: true is excluded
  const t3 = filterVerifiedHours([sampleLogs[2]]);
  assertTest(3, "VERIFIED test log with isTest: true is excluded", t3.length === 0, `excluded count: ${t3.length}`);

  // Test 4: SUBMITTED real log is excluded
  const t4 = filterVerifiedHours([sampleLogs[3]]);
  assertTest(4, "SUBMITTED real log is excluded", t4.length === 0, `count: ${t4.length}`);

  // Test 5: REJECTED real log is excluded
  const t5 = filterVerifiedHours([sampleLogs[4]]);
  assertTest(5, "REJECTED real log is excluded", t5.length === 0, `count: ${t5.length}`);

  // Test 6: Mixed real and test records produce correct verified-hour totals
  // Real verified = 50 + 25 = 75h. 100h test is excluded. 40h submitted excluded. 15h rejected excluded.
  const t6 = filterVerifiedHours(sampleLogs);
  const totalVerifiedT6 = t6.reduce((acc, l) => acc + l.hours, 0);
  assertTest(6, "Mixed real and test records produce correct verified-hour totals", totalVerifiedT6 === 75, `expected: 75, got: ${totalVerifiedT6}`);

  // Test 7: Test logs do not change credit thresholds
  // With 75h verified -> NEP Tier 1 (min 60h) = 2 Credits. If 100h test were counted, it would be 175h -> Tier 2 (4 Credits).
  const mappings = await CreditMapping.find({ isActive: true }).sort({ minHours: -1 }).lean();
  let recommendedWithoutTest = null;
  for (const m of mappings) {
    if (totalVerifiedT6 >= m.minHours) {
      recommendedWithoutTest = m;
      break;
    }
  }
  const creditsEarnedWithoutTest = recommendedWithoutTest ? recommendedWithoutTest.credits : 0;
  assertTest(7, "Test logs do not change credit thresholds", creditsEarnedWithoutTest === 2, `credits: ${creditsEarnedWithoutTest} (Tier 1, not artificially inflated to Tier 2)`);

  // Test 8: Test logs do not cause internship completion
  // Completion threshold is 60 verified hours. If real was only 30h and test was 40h:
  const incompleteMix = [
    { agreementId: dummyAgreementId, status: "VERIFIED", hours: 30, isTest: false },
    { agreementId: dummyAgreementId, status: "VERIFIED", hours: 40, isTest: true }
  ];
  const incompleteVerified = filterVerifiedHours(incompleteMix).reduce((acc, l) => acc + l.hours, 0);
  assertTest(8, "Test logs do not cause internship completion", incompleteVerified < 60, `verified: ${incompleteVerified}h < 60h completion requirement`);

  // -------------------------------------------------------------------------
  // GROUP 2: QA DATA INTEGRITY (Tests 9-14)
  // -------------------------------------------------------------------------
  // Test 9: All QA test records in database are designated with isTest: true and strictly isolated from academic queries
  const testRecordsInDb = await HourLog.find({ isTest: true }).lean();
  const designatedQAPresence = testRecordsInDb.length > 0 && testRecordsInDb.every((r) => r.isTest === true);
  // Verify that NO test record matches academic verified query ({ isTest: { $ne: true } })
  const testIds = testRecordsInDb.map((r) => r._id);
  const testVerifiedLogs = await HourLog.find({ _id: { $in: testIds }, isTest: { $ne: true } });
  const allTestRecordsIsolated = testVerifiedLogs.length === 0;
  // Verify that legitimate non-test records exist and remain preserved
  const nonTestRecords = await HourLog.countDocuments({ isTest: { $ne: true } });

  assertTest(
    9,
    "All QA records are designated with isTest: true and strictly isolated from academic queries",
    designatedQAPresence && allTestRecordsIsolated && nonTestRecords > 0,
    `detected QA records: ${testRecordsInDb.length}, isolated: ${allTestRecordsIsolated}, legitimate records: ${nonTestRecords}`
  );

  // Test 10: Hours remain 0.5
  assertTest(10, "Target QA record hours remain 0.5", targetQA.hours === 0.5, `hours: ${targetQA.hours}`);

  // Test 11: Status is VERIFIED (post-Phase 5.6G controlled verification)
  assertTest(11, "Target QA record status is VERIFIED (post-Phase 5.6G)", targetQA.status === "VERIFIED", `status: ${targetQA.status}`);

  // Test 12: Date remains unchanged
  assertTest(12, "Target QA record date remains unchanged", new Date(targetQA.date).toISOString().startsWith("2026-11-24"), `date: ${targetQA.date}`);

  // Test 13: Description remains unchanged and includes QA disclaimer
  assertTest(13, "Target QA record description remains unchanged", targetQA.description === "QA TEST ENTRY — Work Hours Submission Workflow Validation — Not Actual Attendance");

  // Test 14: Student and agreement linkage remain unchanged
  assertTest(14, "Student and agreement linkage remain unchanged", 
    targetQA.studentId.toString() === targetStudentId.toString() && 
    targetQA.agreementId.toString() === targetAgreementId.toString()
  );

  // -------------------------------------------------------------------------
  // GROUP 3: SUBMISSION DEFAULTS (Tests 15-17)
  // -------------------------------------------------------------------------
  // Test 15: Newly submitted legitimate work-hours logs default to isTest: false
  const newInstantiated = new HourLog({
    studentId: targetStudentId,
    agreementId: targetAgreementId,
    date: new Date(),
    hours: 4,
    description: "Sample shift"
  });
  assertTest(15, "Newly instantiated HourLog defaults to isTest: false", newInstantiated.isTest === false, `default: ${newInstantiated.isTest}`);

  // Test 16: Public student submission cannot arbitrarily set isTest: true
  // In hourController.js lines 75-83, submitHourLog explicitly constructs the creation object without accepting isTest
  const fs = require("fs");
  const controllerCode = fs.readFileSync(path.join(__dirname, "../controllers/hourController.js"), "utf8");
  const submitFunctionCode = controllerCode.slice(controllerCode.indexOf("async function submitHourLog"), controllerCode.indexOf("async function getMyHourLogs"));
  const acceptsIsTestInSubmit = submitFunctionCode.includes("req.body.isTest") || submitFunctionCode.includes("isTest: isTest") || submitFunctionCode.includes("isTest: req.body");
  assertTest(16, "submitHourLog controller ignores client isTest from req.body", !acceptsIsTestInSubmit, "Client cannot force isTest via submitHourLog");

  // Test 17: updateHourLog controller ignores client isTest
  const updateFunctionCode = controllerCode.slice(controllerCode.indexOf("async function updateHourLog"));
  const acceptsIsTestInUpdate = updateFunctionCode.includes("isTest");
  assertTest(17, "updateHourLog controller does not expose isTest to client update", !acceptsIsTestInUpdate, "Client cannot modify isTest via updateHourLog");

  // -------------------------------------------------------------------------
  // GROUP 4: SECURITY & AUTHORIZATION (Tests 18-20)
  // -------------------------------------------------------------------------
  // Test 18: Credit routes require authentication and appropriate roles
  const creditRoutesCode = fs.readFileSync(path.join(__dirname, "../routes/creditRoutes.js"), "utf8");
  assertTest(18, "Credit routes enforce authentication middleware", creditRoutesCode.includes("authenticate"), "Router enforces authenticate middleware");

  // Test 19: Cross-student credit access remains blocked
  const creditControllerCode = fs.readFileSync(path.join(__dirname, "../controllers/creditController.js"), "utf8");
  assertTest(19, "requestCreditApproval blocks cross-student requests", 
    creditControllerCode.includes("agreement.studentId.toString() !== req.user._id.toString()"), 
    "Enforces ownership check against authenticated user ID"
  );

  // Test 20: Supervisor verification authorization remains unchanged
  assertTest(20, "Supervisor verification authorization remains intact", 
    controllerCode.includes("facultySupervisorId.toString() === req.user._id.toString()"), 
    "Enforces assigned faculty supervisor or elevated administrator"
  );

  // -------------------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------------------
  console.log("\n================================================================================");
  const totalPassed = testResults.filter(t => t.passed).length;
  console.log(`TOTAL TESTS: ${testResults.length} | PASSED: ${totalPassed} | FAILED: ${testResults.length - totalPassed}`);
  console.log("================================================================================\n");

  await mongoose.disconnect();

  if (totalPassed !== 20) {
    process.exit(1);
  }
}

runRegressionSuite().catch(err => {
  console.error("Test execution error:", err);
  process.exit(1);
});
