/**
 * Focused Unit Tests: Email Validation Regex
 * File: backend/tests/email-validation.test.js
 *
 * Verifies that the updated EMAIL_REGEX in backend/controllers/authController.js
 * supports standard email formats including Gmail plus-addressing (+ tags),
 * while strictly rejecting invalid, malformed, or whitespace-polluted strings.
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");

// Read regex definition directly from authController.js source to verify exact in-code definition
const authControllerSource = fs.readFileSync(path.resolve(__dirname, "../controllers/authController.js"), "utf8");
const regexMatch = authControllerSource.match(/const EMAIL_REGEX = (\/[^/]+\/);/);

if (!regexMatch) {
    throw new Error("Failed to extract EMAIL_REGEX from backend/controllers/authController.js");
}

// Evaluate regex directly
const EMAIL_REGEX = eval(regexMatch[1]);
console.log(`Extracted in-code EMAIL_REGEX: ${EMAIL_REGEX}`);

const validCases = [
    "user@gmail.com",
    "user.name@gmail.com",
    "user-name@gmail.com",
    "user+student@gmail.com",
    "user+qa.test@gmail.com"
];

const invalidCases = [
    "",
    "usergmail.com",
    "user@",
    "user@gmail",
    "user name@gmail.com",
    "user@ gmail.com",
    "user@gmail .com"
];

console.log("\n=== VALID ADDRESS TESTS ===");
let passedCount = 0;
for (const email of validCases) {
    const isValid = EMAIL_REGEX.test(email);
    console.log(`[VALID] ${email} => ${isValid ? "PASS" : "FAIL"}`);
    assert.strictEqual(isValid, true, `Expected '${email}' to be valid`);
    passedCount++;
}

console.log("\n=== INVALID ADDRESS TESTS ===");
for (const email of invalidCases) {
    const isValid = EMAIL_REGEX.test(email);
    console.log(`[INVALID] '${email}' => ${!isValid ? "PASS (rejected)" : "FAIL (unexpectedly accepted)"}`);
    assert.strictEqual(isValid, false, `Expected '${email}' to be rejected`);
    passedCount++;
}

console.log(`\nAll ${passedCount} email validation assertions passed successfully.`);
