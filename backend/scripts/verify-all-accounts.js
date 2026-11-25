const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const connectDB = require("../config/database");
const User = require("../models/User");

async function main() {
    try {
        await connectDB();
        console.log("\n================ VERIFYING TARGET USER ACCOUNTS ================");

        const testAccounts = [
            { email: "karan32raj@gmail.com", expectedRole: "EMPLOYER_ADMIN", expectedName: "Karan Raj", expectedUid: "EMP-000001" },
            { email: "nehatiwari89@gmail.com", expectedRole: "INDUSTRY_SUPERVISOR", expectedName: "Neha Tiwari", expectedUid: "INS-000001" },
            { email: "shreyarawat72@gmail.com", expectedRole: "FACULTY_SUPERVISOR", expectedName: "Shreya Rawat", expectedUid: "FAC-000001" },
            { email: "thakurkrishup60@gmail.com", expectedRole: "STUDENT", expectedName: "Krish", expectedUid: "STU-12409210", expectedCgpa: 7.5 },
            { email: "bhaskarvanjarapu207@gmail.com", expectedRole: "STUDENT", expectedName: "Vanjarapu Bhaskara Rao", expectedUid: "STU-12410845", expectedCgpa: 8.8 },
            { email: "yuvraj77yadav@gmail.com", expectedRole: "STUDENT", expectedName: "Yuvraj Yadav", expectedUid: "STU-12410162", expectedCgpa: 8.5 }
        ];

        let allPassed = true;
        for (const target of testAccounts) {
            const user = await User.findOne({ email: target.email }).select("+passwordHash");
            if (!user) {
                console.error(`❌ FAILED: User not found for ${target.email}`);
                allPassed = false;
                continue;
            }

            const isPassValid = await user.comparePassword("123456");
            const roleMatch = user.role === target.expectedRole;
            const nameMatch = user.name === target.expectedName;
            const uidMatch = user.uid === target.expectedUid;
            const cgpaMatch = target.expectedCgpa ? user.cgpa === target.expectedCgpa : true;

            const passed = isPassValid && roleMatch && nameMatch && uidMatch && cgpaMatch;
            if (passed) {
                console.log(`✅ PASS: [${user.role}] ${user.name} | UID: ${user.uid} | Email: ${user.email} | Auth: OK | CGPA: ${user.cgpa || "N/A"}`);
            } else {
                console.error(`❌ FAILED details for ${target.email}:`, {
                    role: user.role,
                    expectedRole: target.expectedRole,
                    name: user.name,
                    expectedName: target.expectedName,
                    uid: user.uid,
                    expectedUid: target.expectedUid,
                    cgpa: user.cgpa,
                    expectedCgpa: target.expectedCgpa,
                    passwordValid: isPassValid
                });
                allPassed = false;
            }
        }

        console.log("\n================ UID COUNTS PER ROLE ================");
        const breakdown = await User.aggregate([
            { $group: { _id: "$role", count: { $sum: 1 }, sampleUid: { $first: "$uid" } } },
            { $sort: { _id: 1 } }
        ]);
        console.table(breakdown);

        console.log("\n================ SIMULATED UNIVERSITY STUDENTS ================");
        const demoDb = mongoose.connection.useDb("university_demo");
        const DemoStudent = demoDb.model("Student", new mongoose.Schema({}, { strict: false, collection: "students" }));
        const demoStudents = await DemoStudent.find({
            registrationNumber: { $in: ["12409210", "12410845", "12410162"] }
        });
        for (const s of demoStudents) {
            console.log(`✅ Demo Student: ${s.registrationNumber} | Name: ${s.fullName} | Email: ${s.email} | CGPA: ${s.currentCgpa} | Status: ${s.academicStatus}`);
        }

        if (allPassed && demoStudents.length === 3) {
            console.log("\n🎯 ALL AUDIT CHECKS PASSED PERFECTLY!");
        } else {
            console.error("\n⚠️ SOME CHECKS FAILED!");
        }
    } catch (err) {
        console.error("Verification error:", err);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
}

main();
