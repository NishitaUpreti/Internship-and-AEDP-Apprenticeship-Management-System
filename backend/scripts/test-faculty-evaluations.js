const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const User = require("../models/User");
const { generateToken } = require("../utils/jwt");

async function main() {
    await mongoose.connect(process.env.MONGODB_URI);
    const shreya = await User.findOne({ email: "shreyarawat72@gmail.com" });
    const token = generateToken(shreya);

    // Call GET /api/agreements/my
    const resA = await fetch("http://localhost:5000/api/agreements/my", {
        headers: { Authorization: `Bearer ${token}` }
    });
    const dataA = await resA.json();
    console.log("Agreements for Shreya Rawat:", dataA);

    if (dataA.agreements && dataA.agreements.length > 0) {
        for (const ag of dataA.agreements) {
            console.log(`Checking evaluations for agreement ${ag._id}...`);
            const resE = await fetch(`http://localhost:5000/api/evaluations/agreement/${ag._id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const dataE = await resE.json();
            console.log(`Evaluations response (${resE.status}):`, JSON.stringify(dataE, null, 2));
        }
    }

    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
