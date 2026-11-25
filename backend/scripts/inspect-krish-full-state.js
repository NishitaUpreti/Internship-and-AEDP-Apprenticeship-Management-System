const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const User = require("../models/User");
const Agreement = require("../models/Agreement");
const Evaluation = require("../models/Evaluation");
const Rubric = require("../models/Rubric");
const HourLog = require("../models/HourLog");
const CreditApproval = require("../models/CreditApproval");
const Employer = require("../models/Employer");

async function main() {
    await mongoose.connect(process.env.MONGODB_URI);

    const krish = await User.findOne({ email: "thakurkrishup60@gmail.com" }).lean();
    const neha = await User.findOne({ email: "nehatiwari89@gmail.com" }).lean();
    const shreya = await User.findOne({ email: "shreyarawat72@gmail.com" }).lean();

    console.log("=== USERS ===");
    console.log("Krish:", krish?._id, krish?.name, krish?.role, krish?.department, krish?.uid);
    console.log("Neha:", neha?._id, neha?.name, neha?.role, neha?.uid);
    console.log("Shreya:", shreya?._id, shreya?.name, shreya?.role, shreya?.department, shreya?.uid);

    console.log("\n=== AGREEMENTS FOR KRISH ===");
    const krishAgs = await Agreement.find({ studentId: krish._id }).populate("studentId facultySupervisorId employerId").lean();
    for (const a of krishAgs) {
        console.log({
            _id: a._id,
            status: a.status,
            student: a.studentId?.name,
            facultySupervisor: a.facultySupervisorId?.name,
            facultySupervisorId: a.facultySupervisorId?._id,
            employer: a.employerId?.organisationName
        });
    }

    console.log("\n=== EVALUATIONS FOR KRISH ===");
    const krishEvals = await Evaluation.find({ studentId: krish._id }).populate("evaluatorId rubricId agreementId").lean();
    for (const e of krishEvals) {
        console.log({
            _id: e._id,
            agreementId: e.agreementId?._id,
            agreementStatus: e.agreementId?.status,
            evaluator: e.evaluatorId?.name,
            evaluatorRole: e.evaluatorId?.role,
            score: e.score,
            remarks: e.remarks,
            status: e.status
        });
    }

    console.log("\n=== AGREEMENTS SUPERVISED BY SHREYA ===");
    const shreyaAgs = await Agreement.find({ facultySupervisorId: shreya._id }).populate("studentId employerId").lean();
    console.log(`Shreya supervises ${shreyaAgs.length} agreements:`);
    for (const a of shreyaAgs) {
        console.log(`- ID: ${a._id}, status: ${a.status}, student: ${a.studentId?.name} (${a.studentId?._id})`);
    }

    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
