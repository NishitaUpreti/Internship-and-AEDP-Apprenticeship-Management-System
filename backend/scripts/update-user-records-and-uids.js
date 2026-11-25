const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const connectDB = require("../config/database");
const User = require("../models/User");
const Employer = require("../models/Employer");

async function main() {
    try {
        console.log("=== STARTING USER RECORD UPDATE & UID BACKFILL ===");
        await connectDB();

        const defaultHash = await bcrypt.hash("123456", 10);

        // ---------------------------------------------------------
        // 1. UPDATE DEMO EMPLOYER ADMIN
        // ---------------------------------------------------------
        console.log("\n[1] Updating Demo Employer Admin...");
        const employerUser = await User.findById("6aea2dae280a2fc49a4dac54");
        if (employerUser) {
            employerUser.name = "Karan Raj";
            employerUser.email = "karan32raj@gmail.com";
            employerUser.role = "EMPLOYER_ADMIN";
            employerUser.uid = "EMP-000001";
            employerUser.passwordHash = defaultHash;
            await employerUser.save({ validateBeforeSave: false });
            console.log("-> Employer User updated:", employerUser._id, employerUser.name, employerUser.email, employerUser.uid);
        } else {
            console.log("-> Employer user 6aea2dae280a2fc49a4dac54 not found!");
        }

        const employerDoc = await Employer.findById("6aea2db0280a2fc49a4dac55");
        if (employerDoc) {
            employerDoc.name = "Karan Raj";
            employerDoc.contactEmail = "karan32raj@gmail.com";
            await employerDoc.save({ validateBeforeSave: false });
            console.log("-> Employer profile updated:", employerDoc._id, employerDoc.companyName, employerDoc.contactEmail);
        }

        // ---------------------------------------------------------
        // 2. UPDATE DEMO INDUSTRY SUPERVISOR
        // ---------------------------------------------------------
        console.log("\n[2] Updating Demo Industry Supervisor...");
        const supervisorUser = await User.findById("6aec3ef33bd5976e6e8b5b7b");
        if (supervisorUser) {
            supervisorUser.name = "Neha Tiwari";
            supervisorUser.email = "nehatiwari89@gmail.com";
            supervisorUser.role = "INDUSTRY_SUPERVISOR";
            supervisorUser.uid = "INS-000001";
            supervisorUser.passwordHash = defaultHash;
            await supervisorUser.save({ validateBeforeSave: false });
            console.log("-> Industry Supervisor updated:", supervisorUser._id, supervisorUser.name, supervisorUser.email, supervisorUser.uid);
        } else {
            console.log("-> Industry Supervisor 6aec3ef33bd5976e6e8b5b7b not found!");
        }

        // ---------------------------------------------------------
        // 3. UPDATE DEMO FACULTY SUPERVISOR
        // ---------------------------------------------------------
        console.log("\n[3] Updating Demo Faculty Supervisor...");
        const facultyUser = await User.findById("6aec499ee50ba4512ad59d52");
        if (facultyUser) {
            facultyUser.name = "Shreya Rawat";
            facultyUser.email = "shreyarawat72@gmail.com";
            facultyUser.role = "FACULTY_SUPERVISOR";
            facultyUser.uid = "FAC-000001";
            facultyUser.passwordHash = defaultHash;
            await facultyUser.save({ validateBeforeSave: false });
            console.log("-> Faculty Supervisor updated:", facultyUser._id, facultyUser.name, facultyUser.email, facultyUser.uid);
        } else {
            console.log("-> Faculty Supervisor 6aec499ee50ba4512ad59d52 not found!");
        }

        // ---------------------------------------------------------
        // 4. STUDENT 2 (Vanjarapu Bhaskara Rao) UPDATE IN PLACE
        // ---------------------------------------------------------
        console.log("\n[4] Updating Student 2 (Vanjarapu Bhaskara Rao)...");
        let stu2 = await User.findOne({ email: "bhaskarvanjarapu207@gmail.com" });
        if (stu2) {
            stu2.name = "Vanjarapu Bhaskara Rao";
            stu2.universityId = "12410845";
            stu2.registrationNumber = "12410845";
            stu2.cgpa = 8.8;
            stu2.role = "STUDENT";
            stu2.userType = "INTERNAL";
            stu2.department = stu2.department || "Computer Science & Engineering";
            stu2.uid = "STU-12410845";
            stu2.passwordHash = defaultHash;
            await stu2.save({ validateBeforeSave: false });
            console.log("-> Student 2 updated in place:", stu2._id, stu2.name, stu2.email, stu2.uid, "CGPA:", stu2.cgpa);
        } else {
            stu2 = await User.create({
                name: "Vanjarapu Bhaskara Rao",
                email: "bhaskarvanjarapu207@gmail.com",
                role: "STUDENT",
                userType: "INTERNAL",
                universityId: "12410845",
                registrationNumber: "12410845",
                cgpa: 8.8,
                department: "Computer Science & Engineering",
                uid: "STU-12410845",
                passwordHash: defaultHash,
                isActive: true
            });
            console.log("-> Student 2 created:", stu2._id, stu2.name, stu2.uid);
        }

        // ---------------------------------------------------------
        // 5. STUDENT 1 (Krish) INSERT / UPDATE
        // ---------------------------------------------------------
        console.log("\n[5] Processing Student 1 (Krish)...");
        let stu1 = await User.findOne({
            $or: [
                { email: "thakurkrishup60@gmail.com" },
                { universityId: "12409210" },
                { registrationNumber: "12409210" }
            ]
        });

        if (stu1) {
            stu1.name = "Krish";
            stu1.email = "thakurkrishup60@gmail.com";
            stu1.universityId = "12409210";
            stu1.registrationNumber = "12409210";
            stu1.cgpa = 7.5;
            stu1.role = "STUDENT";
            stu1.userType = "INTERNAL";
            stu1.department = stu1.department || "Computer Science & Engineering";
            stu1.uid = "STU-12409210";
            stu1.passwordHash = defaultHash;
            await stu1.save({ validateBeforeSave: false });
            console.log("-> Student 1 updated:", stu1._id, stu1.name, stu1.uid, "CGPA:", stu1.cgpa);
        } else {
            stu1 = await User.create({
                name: "Krish",
                email: "thakurkrishup60@gmail.com",
                role: "STUDENT",
                userType: "INTERNAL",
                universityId: "12409210",
                registrationNumber: "12409210",
                cgpa: 7.5,
                department: "Computer Science & Engineering",
                uid: "STU-12409210",
                passwordHash: defaultHash,
                isActive: true
            });
            console.log("-> Student 1 inserted:", stu1._id, stu1.name, stu1.uid, "CGPA:", stu1.cgpa);
        }

        // ---------------------------------------------------------
        // 6. STUDENT 3 (Yuvraj Yadav) INSERT / UPDATE
        // ---------------------------------------------------------
        console.log("\n[6] Processing Student 3 (Yuvraj Yadav)...");
        let stu3 = await User.findOne({
            $or: [
                { email: "yuvraj77yadav@gmail.com" },
                { universityId: "12410162" },
                { registrationNumber: "12410162" }
            ]
        });

        if (stu3) {
            stu3.name = "Yuvraj Yadav";
            stu3.email = "yuvraj77yadav@gmail.com";
            stu3.universityId = "12410162";
            stu3.registrationNumber = "12410162";
            stu3.cgpa = 8.5;
            stu3.role = "STUDENT";
            stu3.userType = "INTERNAL";
            stu3.department = stu3.department || "Computer Science & Engineering";
            stu3.uid = "STU-12410162";
            stu3.passwordHash = defaultHash;
            await stu3.save({ validateBeforeSave: false });
            console.log("-> Student 3 updated:", stu3._id, stu3.name, stu3.uid, "CGPA:", stu3.cgpa);
        } else {
            stu3 = await User.create({
                name: "Yuvraj Yadav",
                email: "yuvraj77yadav@gmail.com",
                role: "STUDENT",
                userType: "INTERNAL",
                universityId: "12410162",
                registrationNumber: "12410162",
                cgpa: 8.5,
                department: "Computer Science & Engineering",
                uid: "STU-12410162",
                passwordHash: defaultHash,
                isActive: true
            });
            console.log("-> Student 3 inserted:", stu3._id, stu3.name, stu3.uid, "CGPA:", stu3.cgpa);
        }

        // ---------------------------------------------------------
        // 7. UPSERT SIMULATED UNIVERSITY STUDENTS (university_demo.students)
        // ---------------------------------------------------------
        console.log("\n[7] Upserting Simulated University Demo Records...");
        const demoDb = mongoose.connection.useDb("university_demo");
        const DemoStudent = demoDb.model("Student", new mongoose.Schema({
            registrationNumber: { type: String, unique: true },
            fullName: String,
            email: String,
            department: String,
            branch: String,
            currentCgpa: Number,
            semester: Number,
            academicStatus: String,
            verificationCode: String
        }, { collection: "students", timestamps: true }));

        const studentsToUpsert = [
            {
                registrationNumber: "12409210",
                fullName: "Krish",
                email: "thakurkrishup60@gmail.com",
                department: "School of Computer Science",
                branch: "Computer Science & Engineering",
                currentCgpa: 7.5,
                semester: 6,
                academicStatus: "ACTIVE",
                verificationCode: "WL-2026-KRISH"
            },
            {
                registrationNumber: "12410845",
                fullName: "Vanjarapu Bhaskara Rao",
                email: "bhaskarvanjarapu207@gmail.com",
                department: "School of Computer Science",
                branch: "Computer Science & Engineering",
                currentCgpa: 8.8,
                semester: 6,
                academicStatus: "ACTIVE",
                verificationCode: "WL-2026-BHASKAR"
            },
            {
                registrationNumber: "12410162",
                fullName: "Yuvraj Yadav",
                email: "yuvraj77yadav@gmail.com",
                department: "School of Computer Science",
                branch: "Computer Science & Engineering",
                currentCgpa: 8.5,
                semester: 6,
                academicStatus: "ACTIVE",
                verificationCode: "WL-2026-YUVRAJ"
            }
        ];

        for (const s of studentsToUpsert) {
            await DemoStudent.findOneAndUpdate(
                { registrationNumber: s.registrationNumber },
                { $set: s },
                { upsert: true, new: true }
            );
            console.log(`-> Demo Student upserted: ${s.registrationNumber} - ${s.fullName}`);
        }

        // ---------------------------------------------------------
        // 8. BACKFILL UIDS FOR ALL REMAINING USERS
        // ---------------------------------------------------------
        console.log("\n[8] Backfilling UIDs across all 8 roles...");

        const rolePrefixes = {
            STUDENT: "STU",
            EMPLOYER_ADMIN: "EMP",
            INDUSTRY_SUPERVISOR: "INS",
            FACULTY_SUPERVISOR: "FAC",
            ADMIN: "ADM",
            HOD: "HOD",
            DEAN: "DEA",
            INTERNSHIP_COORDINATOR: "COORD"
        };

        const allUsers = await User.find({}).sort({ createdAt: 1 });
        console.log(`Total users in system: ${allUsers.length}`);

        const usedUids = new Set();
        const roleCounters = {
            STUDENT: 0,
            EMPLOYER_ADMIN: 0,
            INDUSTRY_SUPERVISOR: 0,
            FACULTY_SUPERVISOR: 0,
            ADMIN: 0,
            HOD: 0,
            DEAN: 0,
            INTERNSHIP_COORDINATOR: 0
        };

        // First pass: collect already assigned valid UIDs and update role counters
        for (const u of allUsers) {
            if (u.uid) {
                if (u.uid.includes(" ") || u.uid.includes("(") || u.uid.includes(")")) {
                    u.uid = undefined;
                } else if (!usedUids.has(u.uid)) {
                    usedUids.add(u.uid);
                    const prefix = rolePrefixes[u.role] || "USR";
                    const match = u.uid.match(new RegExp(`^${prefix}-(\\d+)$`));
                    if (match && match[1]) {
                        const num = parseInt(match[1], 10);
                        if (num > (roleCounters[u.role] || 0)) {
                            roleCounters[u.role] = num;
                        }
                    }
                } else {
                    // Duplicate UID found, clear it to regenerate
                    u.uid = undefined;
                }
            }
        }

        let updatedCount = 0;
        for (const u of allUsers) {
            let needsSave = false;

            // Sync registrationNumber and universityId for students only if valid
            if (u.role === "STUDENT") {
                const isInstitutionalName = (val) => !val || val.includes(" ") || val.includes("(") || val.length > 25;
                if (!u.registrationNumber && u.universityId && !isInstitutionalName(u.universityId)) {
                    u.registrationNumber = u.universityId;
                    needsSave = true;
                } else if (!u.universityId && u.registrationNumber && !isInstitutionalName(u.registrationNumber)) {
                    u.universityId = u.registrationNumber;
                    needsSave = true;
                }
            }

            if (!u.uid || usedUids.has(u.uid)) {
                let candidateUid = null;

                if (u.role === "STUDENT") {
                    const regNo = (u.registrationNumber || u.universityId || "").trim();
                    const isValidRegNo = /^[A-Za-z0-9_-]{3,20}$/.test(regNo);

                    if (isValidRegNo && !usedUids.has(`STU-${regNo.toUpperCase()}`)) {
                        candidateUid = `STU-${regNo.toUpperCase()}`;
                    }
                }

                if (!candidateUid) {
                    const prefix = rolePrefixes[u.role] || "USR";
                    do {
                        roleCounters[u.role] = (roleCounters[u.role] || 0) + 1;
                        candidateUid = `${prefix}-${String(roleCounters[u.role]).padStart(6, "0")}`;
                    } while (usedUids.has(candidateUid));
                }

                u.uid = candidateUid;
                usedUids.add(candidateUid);
                needsSave = true;
            }

            if (needsSave) {
                await u.save({ validateBeforeSave: false });
                updatedCount++;
            }
        }

        console.log(`-> Backfilled UIDs for ${updatedCount} users.`);

        // Final verification check for duplicate UIDs
        const finalUsers = await User.find({}).select("uid email role name");
        const uidMap = new Map();
        let duplicateFound = false;
        for (const u of finalUsers) {
            if (!u.uid) {
                console.error(`ERROR: User ${u.email} has NO UID!`);
                duplicateFound = true;
            } else if (uidMap.has(u.uid)) {
                console.error(`ERROR: Duplicate UID found! ${u.uid} shared by ${u.email} and ${uidMap.get(u.uid)}`);
                duplicateFound = true;
            } else {
                uidMap.set(u.uid, u.email);
            }
        }

        if (!duplicateFound) {
            console.log(`\n✅ ALL ${finalUsers.length} USERS HAVE 100% UNIQUE ENTERPRISE UIDs!`);
        }

        console.log("\n=== USER RECORD UPDATE & UID BACKFILL COMPLETED SUCCESSFULLY ===");
    } catch (err) {
        console.error("Migration error:", err);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
}

main();
