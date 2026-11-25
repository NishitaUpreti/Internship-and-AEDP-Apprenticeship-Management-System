const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const User = require("../models/User");
const Agreement = require("../models/Agreement");
const Evaluation = require("../models/Evaluation");

async function main() {
    await mongoose.connect(process.env.MONGODB_URI);

    const neha = await User.findOne({ email: "nehatiwari89@gmail.com" }).lean();
    const shreya = await User.findOne({ email: "shreyarawat72@gmail.com" }).lean();
    const krish = await User.findOne({ email: "thakurkrishup60@gmail.com" }).lean();
    const krishAgr = await Agreement.findById("6aed3c9f244b4acc2a47ab57").lean();

    console.log("Neha Tiwari (INS):", neha?._id, neha?.name, neha?.role);
    console.log("Shreya Rawat (FAC):", shreya?._id, shreya?.name, shreya?.role);
    console.log("Krish (STU):", krish?._id, krish?.name, krish?.role);
    console.log("Krish Agreement:", krishAgr?._id, "status:", krishAgr?.status, "facultySupervisorId:", krishAgr?.facultySupervisorId);

    console.log("\n--- All Evaluations in Database ---");
    const evals = await Evaluation.find({})
        .populate("studentId", "name email uid")
        .populate("evaluatorId", "name email role uid")
        .populate("agreementId", "status studentId facultySupervisorId employerId")
        .lean();

    console.log(`Found ${evals.length} evaluations:`);
    for (const e of evals) {
        console.log({
            _id: e._id,
            student: e.studentId ? { id: e.studentId._id, name: e.studentId.name, email: e.studentId.email, uid: e.studentId.uid } : e.studentId,
            evaluator: e.evaluatorId ? { id: e.evaluatorId._id, name: e.evaluatorId.name, email: e.evaluatorId.email, role: e.evaluatorId.role, uid: e.evaluatorId.uid } : e.evaluatorId,
            agreement: e.agreementId ? {
                id: e.agreementId._id,
                status: e.agreementId.status,
                studentId: e.agreementId.studentId,
                facultySupervisorId: e.agreementId.facultySupervisorId
            } : e.agreementId,
            score: e.score,
            remarks: e.remarks,
            status: e.status,
            createdAt: e.createdAt,
            updatedAt: e.updatedAt
        });
    }

    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
