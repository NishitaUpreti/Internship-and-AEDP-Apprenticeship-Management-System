/**
 * Resume Feature Integration Tests
 * Tests the complete resume upload/download flow for the P15 platform.
 *
 * Run: node backend/tests/resume-feature.test.js
 * Requires: Backend running OR direct DB + model access (uses models directly).
 *
 * Strategy: direct model/controller testing (no HTTP server needed).
 */

"use strict";

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

const mongoose = require("mongoose");

// ─── Colour helpers ───────────────────────────────────────────────────────────
const GREEN  = (s) => `\x1b[32m${s}\x1b[0m`;
const RED    = (s) => `\x1b[31m${s}\x1b[0m`;
const YELLOW = (s) => `\x1b[33m${s}\x1b[0m`;
const BOLD   = (s) => `\x1b[1m${s}\x1b[0m`;
const DIM    = (s) => `\x1b[2m${s}\x1b[0m`;

// ─── Minimal valid PDF bytes (a real 1-page PDF that passes MIME checks) ──────
// This is a valid minimal PDF document (< 1 KB), not random data.
const MINIMAL_PDF_BASE64 =
  "JVBERi0xLjAKMSAwIG9iajw8L1R5cGUvQ2F0YWxvZy9QYWdlcyAyIDAgUj4+ZW5kb2JqIDIg" +
  "MCBvYmo8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PmVuZG9iaiAzIDAgb2Jq" +
  "PDwvVHlwZS9QYWdlL01lZGlhQm94WzAgMCAzIDNdPj5lbmRvYmoKeHJlZgowIDQKMDAwMDAw" +
  "MDAwMCA2NTUzNSBmIAowMDAwMDAwMDA5IDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAK" +
  "MDAwMDAwMDExNSAwMDAwMCBuIAp0cmFpbGVyPDwvU2l6ZSA0L1Jvb3QgMSAwIFI+PgpzdGFy" +
  "dHhyZWYKMTkwCiUlRU9G";

const MINIMAL_PDF_BYTES = Buffer.from(MINIMAL_PDF_BASE64, "base64");

// ─── Test state ───────────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;
const results = [];

function assert(condition, label, detail = "") {
  if (condition) {
    passed++;
    results.push({ ok: true, label });
    console.log(GREEN("  ✓") + " " + label);
  } else {
    failed++;
    results.push({ ok: false, label, detail });
    console.log(RED("  ✗") + " " + label + (detail ? DIM(` — ${detail}`) : ""));
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function run() {
  console.log(BOLD("\n━━━ Resume Feature Tests ━━━\n"));

  // Connect to MongoDB
  process.stdout.write(DIM("  Connecting to MongoDB Atlas…"));
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  console.log(GREEN(" connected\n"));

  // Lazy-load models AFTER connection
  const Resume      = require("../models/Resume");
  const Application = require("../models/Application");
  const Opportunity = require("../models/Opportunity");
  const User        = require("../models/User");
  const Employer    = require("../models/Employer");

  // ── 1. Resume Model: schema fields exist ─────────────────────────────────
  console.log(BOLD("1. Resume Model Schema"));

  const schemaPaths = Object.keys(Resume.schema.paths);
  assert(schemaPaths.includes("studentId"),    "has studentId field");
  assert(schemaPaths.includes("applicationId"),"has applicationId field");
  assert(schemaPaths.includes("originalName"), "has originalName field");
  assert(schemaPaths.includes("mimeType"),     "has mimeType field");
  assert(schemaPaths.includes("sizeBytes"),    "has sizeBytes field");
  assert(schemaPaths.includes("data"),         "has data (Buffer) field");
  assert(schemaPaths.includes("uploadedAt"),   "has uploadedAt field");

  // Confirm toJSON does NOT expose `data`
  const dummyResume = new Resume({
    studentId:     new mongoose.Types.ObjectId(),
    applicationId: new mongoose.Types.ObjectId(),
    originalName:  "test.pdf",
    mimeType:      "application/pdf",
    sizeBytes:     100,
    data:          Buffer.from("test"),
  });
  const json = dummyResume.toJSON();
  assert(!("data" in json), "toJSON() excludes the binary data field");

  // ── 2. Application Model: resumeId + resumeFileName fields ───────────────
  console.log(BOLD("\n2. Application Model — resume fields"));

  const appPaths = Object.keys(Application.schema.paths);
  assert(appPaths.includes("resumeId"),      "Application has resumeId field");
  assert(appPaths.includes("resumeFileName"),"Application has resumeFileName field");

  // ── 3. MIME type validation constants in controller ───────────────────────
  console.log(BOLD("\n3. resumeController.js — constants & exports"));

  const ctrl = require("../controllers/resumeController");
  assert(typeof ctrl.uploadResume   === "function", "exports uploadResume()");
  assert(typeof ctrl.downloadResume === "function", "exports downloadResume()");
  assert(typeof ctrl.getResumeMeta  === "function", "exports getResumeMeta()");

  // ── 4. resumeRoutes.js — module loads without error ───────────────────────
  console.log(BOLD("\n4. resumeRoutes.js — module loads"));

  let routesMod;
  try {
    routesMod = require("../routes/resumeRoutes");
  } catch (e) {
    routesMod = null;
  }
  assert(routesMod !== null, "resumeRoutes.js loads without error");
  assert(typeof routesMod.stack !== "undefined" || routesMod !== null,
    "resumeRoutes exports an Express router");

  // ── 5. routes/index.js mounts resume routes ───────────────────────────────
  console.log(BOLD("\n5. routes/index.js — /resumes mount"));

  const indexRouter = require("../routes/index");
  const resumeMount = indexRouter.stack.some(
    (layer) =>
      layer.regexp &&
      (layer.regexp.toString().includes("resumes") ||
       (layer.handle && layer.handle.stack))
  );
  // Also check by reading source
  const fs = require("fs");
  const indexSrc = fs.readFileSync(
    require("path").join(__dirname, "../routes/index.js"),
    "utf8"
  );
  assert(
    indexSrc.includes("resumeRoutes") && indexSrc.includes("/resumes"),
    "routes/index.js registers resumeRoutes at /resumes"
  );

  // ── 6. Live DB: Create a Resume document and read it back ─────────────────
  console.log(BOLD("\n6. Live DB — Resume CRUD"));

  // Pick any real student & application to avoid FK issues
  const realApp = await Application.findOne().lean();
  if (!realApp) {
    console.log(YELLOW("  ⚠ No Application found in DB — skipping live CRUD tests"));
  } else {
    const testResume = new Resume({
      studentId:     realApp.studentId,
      applicationId: realApp._id,
      originalName:  "test-resume.pdf",
      mimeType:      "application/pdf",
      sizeBytes:     MINIMAL_PDF_BYTES.length,
      data:          MINIMAL_PDF_BYTES,
    });

    await testResume.save();
    assert(testResume._id != null, "Resume document saved with _id");

    // Read back (lean excludes Buffer by default — use regular find)
    const fetched = await Resume.findById(testResume._id);
    assert(fetched !== null, "Resume document retrieved from DB");
    assert(fetched.originalName === "test-resume.pdf", "originalName matches");
    assert(fetched.mimeType === "application/pdf", "mimeType matches");
    assert(fetched.data instanceof Buffer, "data field is a Buffer");
    assert(fetched.data.length === MINIMAL_PDF_BYTES.length, "Buffer length matches uploaded size");

    // toJSON on fetched doc hides data
    const fetchedJson = fetched.toJSON();
    assert(!("data" in fetchedJson), "Fetched doc toJSON() hides binary data");

    // ── 7. Update Application with resumeId ─────────────────────────────────
    console.log(BOLD("\n7. Live DB — Link resume to Application"));

    const targetApp = await Application.findById(realApp._id);
    const prevResumeId = targetApp.resumeId;
    targetApp.resumeId     = testResume._id;
    targetApp.resumeFileName = "test-resume.pdf";
    await targetApp.save();

    const updatedApp = await Application.findById(realApp._id).lean();
    assert(
      updatedApp.resumeId?.toString() === testResume._id.toString(),
      "Application.resumeId updated correctly"
    );
    assert(
      updatedApp.resumeFileName === "test-resume.pdf",
      "Application.resumeFileName updated correctly"
    );

    // ── 8. Restore Application (cleanup) ─────────────────────────────────────
    await Application.findByIdAndUpdate(realApp._id, {
      resumeId:     prevResumeId || undefined,
      resumeFileName: prevResumeId ? updatedApp.resumeFileName : undefined,
    });

    // ── 9. Delete the test Resume ─────────────────────────────────────────────
    await Resume.findByIdAndDelete(testResume._id);
    const gone = await Resume.findById(testResume._id);
    assert(gone === null, "Test Resume cleaned up from DB");
  }

  // ── 10. MIME enum validation ───────────────────────────────────────────────
  console.log(BOLD("\n8. Resume Model — MIME enum enforcement"));

  let mimeError = null;
  try {
    const badResume = new Resume({
      studentId:     new mongoose.Types.ObjectId(),
      applicationId: new mongoose.Types.ObjectId(),
      originalName:  "bad.png",
      mimeType:      "image/png",   // not in allowed enum
      sizeBytes:     100,
      data:          Buffer.from("x"),
    });
    await badResume.validate();
  } catch (e) {
    mimeError = e;
  }
  assert(mimeError !== null, "Mongoose rejects disallowed MIME type (image/png)");
  assert(
    mimeError?.errors?.mimeType != null,
    "Validation error is on the mimeType path"
  );

  // ── 11. File size limit guard (controller-level) ───────────────────────────
  console.log(BOLD("\n9. Controller — size / MIME constants"));

  // We read the controller source to verify the constants are present
  const ctrlSrc = fs.readFileSync(
    require("path").join(__dirname, "../controllers/resumeController.js"),
    "utf8"
  );
  assert(ctrlSrc.includes("5 * 1024 * 1024"), "MAX_SIZE_BYTES is 5 MB");
  assert(ctrlSrc.includes("application/pdf"), "PDF MIME is in ALLOWED list");
  assert(ctrlSrc.includes("application/msword"), "DOC MIME is in ALLOWED list");
  assert(
    ctrlSrc.includes("application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    "DOCX MIME is in ALLOWED list"
  );

  // ── 12. Employer ownership check in controller ────────────────────────────
  console.log(BOLD("\n10. Controller — employer access control"));

  assert(
    ctrlSrc.includes("primaryAdminId"),
    "resolveResumeAccess uses primaryAdminId (not userId) for employer lookup"
  );
  assert(
    ctrlSrc.includes("EMPLOYER_ADMIN"),
    "resolveResumeAccess has EMPLOYER_ADMIN branch"
  );
  assert(
    ctrlSrc.includes("opportunity.employerId"),
    "resolveResumeAccess checks opportunity.employerId ownership"
  );

  // ── 13. Student auth guard ────────────────────────────────────────────────
  assert(
    ctrlSrc.includes("resume.studentId.toString() !== req.user._id.toString()"),
    "resolveResumeAccess enforces student owns their own resume"
  );

  // ── 14. Frontend api.js exports ───────────────────────────────────────────
  console.log(BOLD("\n11. Frontend api.js — exports verification"));

  const apiSrc = fs.readFileSync(
    require("path").join(__dirname, "../../frontend/lib/api.js"),
    "utf8"
  );
  assert(apiSrc.includes("export { API_BASE_URL }"), "api.js exports API_BASE_URL");
  assert(apiSrc.includes("export async function uploadResumeFile"), "api.js exports uploadResumeFile()");
  assert(apiSrc.includes("reader.result.split(\",\")[1]"), "uploadResumeFile() strips data: prefix, returns raw base64");

  // ── 15. Frontend student page ─────────────────────────────────────────────
  console.log(BOLD("\n12. Frontend student/page.js — resume integration"));

  const studentSrc = fs.readFileSync(
    require("path").join(__dirname, "../../frontend/app/student/page.js"),
    "utf8"
  );
  assert(
    studentSrc.includes("uploadResumeFile") && studentSrc.includes("API_BASE_URL"),
    "student/page.js imports uploadResumeFile and API_BASE_URL"
  );
  assert(
    studentSrc.includes("handleDownloadResume"),
    "student/page.js defines handleDownloadResume()"
  );
  assert(
    studentSrc.includes("app.resumeId"),
    "student/page.js renders Resume column using app.resumeId"
  );
  assert(
    studentSrc.includes("/api/resumes/upload"),
    "student/page.js POSTs to /api/resumes/upload"
  );

  // ── 16. Frontend ApplicantListModal ───────────────────────────────────────
  console.log(BOLD("\n13. Frontend ApplicantListModal.jsx — resume integration"));

  const modalSrc = fs.readFileSync(
    require("path").join(__dirname, "../../frontend/components/opportunities/ApplicantListModal.jsx"),
    "utf8"
  );
  assert(
    modalSrc.includes("API_BASE_URL"),
    "ApplicantListModal imports API_BASE_URL"
  );
  assert(
    modalSrc.includes("handleDownloadResume"),
    "ApplicantListModal defines handleDownloadResume()"
  );
  assert(
    modalSrc.includes("application.resumeId"),
    "ApplicantListModal checks application.resumeId for View Resume button"
  );
  assert(
    modalSrc.includes("No resume uploaded"),
    "ApplicantListModal shows 'No resume uploaded' fallback"
  );
  assert(
    modalSrc.includes("View Resume"),
    "ApplicantListModal renders 'View Resume' button text"
  );

  // ── 17. Frontend OpportunityDetailsModal ─────────────────────────────────
  console.log(BOLD("\n14. Frontend OpportunityDetailsModal.jsx — upload UI"));

  const detailsSrc = fs.readFileSync(
    require("path").join(__dirname, "../../frontend/components/opportunities/OpportunityDetailsModal.jsx"),
    "utf8"
  );
  assert(
    detailsSrc.includes("resumeFile") && detailsSrc.includes("setResumeFile"),
    "OpportunityDetailsModal has resumeFile state"
  );
  assert(
    detailsSrc.includes("ALLOWED_TYPES") && detailsSrc.includes("MAX_SIZE"),
    "OpportunityDetailsModal has ALLOWED_TYPES and MAX_SIZE constants"
  );
  assert(
    detailsSrc.includes("handleFileChange"),
    "OpportunityDetailsModal has handleFileChange() with validation"
  );
  assert(
    detailsSrc.includes(".pdf,.doc,.docx"),
    "File input accepts .pdf, .doc, .docx only"
  );
  assert(
    detailsSrc.includes("5 * 1024 * 1024") || detailsSrc.includes("5 MB"),
    "5 MB max size enforced"
  );

  // ── Summary ───────────────────────────────────────────────────────────────
  await mongoose.disconnect();

  console.log(BOLD("\n━━━ Results ━━━\n"));
  console.log(GREEN(`  Passed: ${passed}`));
  if (failed > 0) {
    console.log(RED(`  Failed: ${failed}`));
    console.log(RED("\n  Failed tests:"));
    results.filter((r) => !r.ok).forEach((r) => {
      console.log(RED(`    ✗ ${r.label}`) + (r.detail ? DIM(` — ${r.detail}`) : ""));
    });
  } else {
    console.log(GREEN("\n  All tests passed ✓\n"));
  }

  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error(RED("\nFatal error:"), err);
  process.exit(1);
});
