require("dotenv").config({ path: "./backend/.env" });
const assert = require("assert");
const {
    sendOtpEmail,
    verifySmtpConnection,
    getEmailDeliveryConfig,
    clearEmailHistoryForTesting
} = require("../services/emailService");

async function runSmtpTests() {
    console.log("================================================================================");
    console.log("   SMTP EMAIL SERVICE ARCHITECTURE & INTEGRATION TESTS");
    console.log("================================================================================");

    clearEmailHistoryForTesting();

    // 1. Check configuration parser
    console.log("\n[TEST 1] Configuration parser behavior");
    const config = getEmailDeliveryConfig();
    console.log("Config detected:", {
        isConfigured: config.isConfigured,
        host: config.host,
        port: config.port,
        secure: config.secure,
        hasUser: !!config.user,
        hasPass: !!config.pass
    });
    assert.strictEqual(typeof config.isConfigured, "boolean");
    console.log("✓ getEmailDeliveryConfig() parsed successfully");

    // 2. Missing credentials verification
    console.log("\n[TEST 2] Verify SMTP status when credentials are missing");
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    const verifyRes = await verifySmtpConnection();
    console.log("Verify result without credentials:", verifyRes);
    assert.strictEqual(verifyRes.isConnected, false);
    assert.strictEqual(verifyRes.status, "SMTP_CONFIGURATION_MISSING");
    console.log("✓ Correctly reported SMTP_CONFIGURATION_MISSING without false positives");

    // 3. sendOtpEmail behavior without credentials and without simulation flag
    console.log("\n[TEST 3] sendOtpEmail rejection when SMTP is not configured");
    delete process.env.ALLOW_DEV_EMAIL_SIMULATION;
    const sendRes = await sendOtpEmail({
        to: "yadavayesha64@gmail.com",
        otp: "123456",
        studentName: "Ayesha"
    });
    console.log("Send result without credentials:", sendRes);
    assert.strictEqual(sendRes.success, false);
    assert.strictEqual(sendRes.status, "SMTP_CONFIGURATION_MISSING");
    assert.strictEqual(sendRes.isRealEmail, false);
    console.log("✓ Real email delivery correctly blocked with SMTP_CONFIGURATION_MISSING");

    // 4. sendOtpEmail behavior when simulation is explicitly enabled
    console.log("\n[TEST 4] Explicit simulation fallback for automated unit testing");
    process.env.ALLOW_DEV_EMAIL_SIMULATION = "true";
    const simRes = await sendOtpEmail({
        to: "yadavayesha64@gmail.com",
        otp: "654321",
        studentName: "Ayesha"
    });
    console.log("Simulation result:", simRes);
    assert.strictEqual(simRes.success, true);
    assert.strictEqual(simRes.status, "DEVELOPMENT_SIMULATION_ONLY");
    assert.strictEqual(simRes.isRealEmail, false);
    console.log("✓ Simulation mode explicitly tagged as DEVELOPMENT_SIMULATION_ONLY");

    delete process.env.ALLOW_DEV_EMAIL_SIMULATION;

    console.log("\n================================================================================");
    console.log("   ALL SMTP SERVICE TESTS PASSED CLEANLY!");
    console.log("================================================================================\n");
}

runSmtpTests().then(() => process.exit(0)).catch(err => {
    console.error("TEST FAILED:", err);
    process.exit(1);
});
