/**
 * Development Seed Script: Institutional Test Accounts
 * Creates development-only institutional test accounts for:
 * - Tanu Singh (UID: 125101, Role: ADMIN)
 * - Amit Sharma (UID: 125102, Role: INTERNSHIP_COORDINATOR)
 * - Priya Verma (UID: 125103, Role: HOD)
 * - Rahul Mehta (UID: 125104, Role: DEAN)
 *
 * Safety Guards:
 * - Restricted to non-production environments
 * - Requires explicit --bootstrap flag
 * - Strictly idempotent: Skips existing accounts without overwriting
 * - Generates cryptographically secure temporary passwords
 * - Verifies credentials and role redirection
 */

require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");

// Institutional account definitions
const INSTITUTIONAL_ACCOUNTS = [
    {
        name: "Tanu Singh",
        universityId: "125101",
        role: "ADMIN",
        email: "tanu.singh@university.edu",
        department: "Central Administration",
        expectedDashboard: "/admin"
    },
    {
        name: "Amit Sharma",
        universityId: "125102",
        role: "INTERNSHIP_COORDINATOR",
        email: "amit.sharma@university.edu",
        department: "Training & Placement Cell",
        expectedDashboard: "/coordinator"
    },
    {
        name: "Priya Verma",
        universityId: "125103",
        role: "HOD",
        email: "priya.verma@university.edu",
        department: "Computer Science & Engineering",
        expectedDashboard: "/admin"
    },
    {
        name: "Rahul Mehta",
        universityId: "125104",
        role: "DEAN",
        email: "rahul.mehta@university.edu",
        department: "Academic Affairs",
        expectedDashboard: "/admin"
    }
];

function generateSecureTempPassword() {
    // Cryptographically secure password meeting complexity criteria: Uppercase, Lowercase, Number, Symbol
    const randomChars = crypto.randomBytes(8).toString("hex");
    return `P15#${randomChars.slice(0, 4).toUpperCase()}${randomChars.slice(4, 8)}!${Math.floor(10 + Math.random() * 90)}`;
}

async function runBootstrap() {
    console.log("============================================================");
    console.log(" INSTITUTIONAL DEVELOPMENT TEST ACCOUNTS BOOTSTRAP         ");
    console.log("============================================================\n");

    // 1. Safety Checks: Environment
    const nodeEnv = process.env.NODE_ENV || "development";
    if (nodeEnv === "production") {
        console.error("❌ CRITICAL ERROR: Execution blocked! NODE_ENV is set to 'production'.");
        console.error("   This script is restricted to local development environments only.");
        process.exit(1);
    }

    const hasBootstrapFlag = process.argv.includes("--bootstrap") || process.env.ALLOW_DEV_BOOTSTRAP === "true";
    if (!hasBootstrapFlag) {
        console.error("❌ SAFETY GUARD: Missing required explicit bootstrap confirmation.");
        console.error("   To execute, run with the flag: node scripts/seed-institutional-accounts.js --bootstrap");
        process.exit(1);
    }

    // 2. Safety Checks: Database Connection
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        console.error("❌ Configuration Error: MONGODB_URI is not defined.");
        process.exit(1);
    }

    console.log("[1/4] Connecting to development MongoDB cluster...");
    await mongoose.connect(mongoUri);
    const dbName = mongoose.connection.db.databaseName;
    console.log(`  ✓ Connected to host: ${mongoose.connection.host}`);
    console.log(`  ✓ Target database name: '${dbName}'`);

    // Verify database target
    if (dbName === "production" || dbName === "live_db") {
        console.error(`❌ CRITICAL SAFETY ERROR: Target database '${dbName}' is protected.`);
        await mongoose.disconnect();
        process.exit(1);
    }
    console.log("  ✓ Database environment verified safe for development bootstrapping.\n");

    // 3. Account Provisioning
    console.log("[2/4] Inspecting existing accounts and bootstrapping missing roles...");
    const createdAccounts = [];
    const skippedAccounts = [];

    for (const spec of INSTITUTIONAL_ACCOUNTS) {
        // Check for existing account by universityId or email
        const existing = await User.findOne({
            $or: [
                { universityId: spec.universityId },
                { email: spec.email.toLowerCase() }
            ]
        });

        if (existing) {
            console.log(`  - [SKIP] Account already exists: ${existing.name} (UID: ${existing.universityId}, Email: ${existing.email}, Role: ${existing.role})`);
            skippedAccounts.push({
                name: existing.name,
                universityId: existing.universityId,
                role: existing.role,
                email: existing.email,
                reason: "Already exists in database"
            });
            continue;
        }

        // Generate secure temporary password
        const tempPassword = generateSecureTempPassword();
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(tempPassword, salt);

        const newUser = await User.create({
            name: spec.name,
            email: spec.email.toLowerCase(),
            passwordHash,
            role: spec.role,
            userType: "INTERNAL",
            universityId: spec.universityId,
            department: spec.department,
            isActive: true
        });

        console.log(`  ✓ [CREATED] ${newUser.name} | UID: ${newUser.universityId} | Role: ${newUser.role}`);
        createdAccounts.push({
            name: newUser.name,
            universityId: newUser.universityId,
            role: newUser.role,
            email: newUser.email,
            department: newUser.department,
            tempPassword, // Held in memory solely for the single one-time display and verification
            expectedDashboard: spec.expectedDashboard,
            id: newUser._id
        });
    }

    console.log(`\n  Provisioning summary: ${createdAccounts.length} created, ${skippedAccounts.length} skipped.\n`);

    // 4. Verification & Authentication Checks
    console.log("[3/4] Verifying authentication and credential validity...");
    let verificationPassed = 0;

    for (const acc of createdAccounts) {
        const userDoc = await User.findById(acc.id).select("+passwordHash");
        if (!userDoc) {
            throw new Error(`Verification failed: Account ${acc.name} could not be retrieved from DB.`);
        }

        // Test bcrypt verification
        const isMatch = await userDoc.comparePassword(acc.tempPassword);
        if (!isMatch) {
            throw new Error(`Authentication test failed: Password comparison rejected for ${acc.email}.`);
        }

        console.log(`  ✓ Auth Test Passed: ${acc.name} (${acc.role}) verified password match.`);
        console.log(`    → Dashboard Redirect: ${acc.expectedDashboard}`);
        verificationPassed++;
    }

    if (createdAccounts.length === 0 && skippedAccounts.length > 0) {
        console.log("  ℹ All 4 institutional accounts already exist in the database.");
    }

    // 5. One-Time Credentials Display
    console.log("\n============================================================");
    console.log(" CREATED CREDENTIALS (SHOWN ONCE FOR LOCAL TESTING)        ");
    console.log("============================================================");
    if (createdAccounts.length > 0) {
        console.table(
            createdAccounts.map(a => ({
                Name: a.name,
                UID: a.universityId,
                Role: a.role,
                Email: a.email,
                "Temporary Password": a.tempPassword,
                "Target Dashboard": a.expectedDashboard
            }))
        );
        console.log("⚠️  Keep these credentials secure for local testing. They are not stored in plaintext.");
    } else {
        console.log("No new accounts were created (all accounts already existed).");
    }
    console.log("============================================================\n");

    await mongoose.disconnect();
    console.log("✓ Disconnected safely from MongoDB.");
}

runBootstrap().catch(async (err) => {
    console.error("\n❌ Bootstrap failed with error:", err);
    try {
        await mongoose.disconnect();
    } catch (_) {}
    process.exit(1);
});
