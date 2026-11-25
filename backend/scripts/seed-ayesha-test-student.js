require("dotenv").config({ path: "./backend/.env" });
const mongoose = require("mongoose");
const { getDemoConnection } = require("../config/demoDatabase");
const { getDemoStudentModel } = require("../models/demo/DemoStudent");
const User = require("../models/User");

async function seedAyesha() {
    console.log("=== IDEMPOTENT SEED: AYESHA TEST STUDENT RECORD ===");

    await mongoose.connect(process.env.MONGODB_URI);
    const demoConn = await getDemoConnection();
    const DemoStudent = getDemoStudentModel(demoConn);

    const regNo = "12410163";
    const email = "yadavayesha64@gmail.com";

    // 1. Double check User collection
    const existingUser = await User.findOne({
        $or: [
            { universityId: regNo },
            { email: email }
        ]
    });
    if (existingUser) {
        throw new Error(`Conflict: A WorkLedger User account already exists with ${regNo} or ${email}. Aborting seed.`);
    }

    // 2. Check DemoStudent collection
    let student = await DemoStudent.findOne({
        $or: [
            { registrationNumber: regNo },
            { email: email }
        ]
    });

    if (student) {
        console.log(`[IDEMPOTENT] Ayesha demo record already exists in university_demo:`);
    } else {
        student = await DemoStudent.create({
            registrationNumber: regNo,
            fullName: "Ayesha",
            email: email,
            branch: "Computer Science",
            department: "School of Computer Science",
            semester: 6,
            cgpa: 8.6,
            currentCgpa: 8.6,
            academicStatus: "ACTIVE",
            admissionYear: 2023,
            demoVerificationCode: "648210"
        });
        console.log(`[CREATED] Added Ayesha to DemoStudent collection in university_demo:`);
    }

    console.log(JSON.stringify(student, null, 2));

    // 3. Confirm NO User account exists
    const userCheck = await User.findOne({
        $or: [{ universityId: regNo }, { email: email }]
    });
    console.log(`\nVerification: WorkLedger User account exists? ${!!userCheck} (Must be false)`);

    await mongoose.disconnect();
}

seedAyesha().then(() => process.exit(0)).catch(err => {
    console.error(err);
    process.exit(1);
});
