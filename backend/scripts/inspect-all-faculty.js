const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const User = require("../models/User");
const Employer = require("../models/Employer");
const Agreement = require("../models/Agreement");

async function main() {
    await mongoose.connect(process.env.MONGODB_URI);
    const facs = await User.find({ role: "FACULTY_SUPERVISOR" }).lean();
    console.log("Faculty Supervisors in DB:", facs.map(f => ({ id: f._id, name: f.name, email: f.email, uid: f.uid, department: f.department })));

    const agreements = await Agreement.find({}).populate("studentId facultySupervisorId employerId").lean();
    console.log("\nAll Agreements in DB:");
    for (const a of agreements) {
        console.log(`- Agreement: ${a._id}, status: ${a.status}`);
        console.log(`  student: ${a.studentId?.name} (${a.studentId?.email}, ${a.studentId?._id})`);
        console.log(`  facultySupervisor: ${a.facultySupervisorId?.name} (${a.facultySupervisorId?.email}, ${a.facultySupervisorId?._id})`);
        console.log(`  employer: ${a.employerId?.organisationName || a.employerId?.name}`);
    }

    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
