const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");

async function checkBhaskar() {
    await mongoose.connect(process.env.MONGODB_URI);
    const userId = "6ae2e4d65331e904fd716f82";
    const apps = await mongoose.connection.collection("applications").find({ studentId: new mongoose.Types.ObjectId(userId) }).toArray();
    const agrs = await mongoose.connection.collection("agreements").find({ studentId: new mongoose.Types.ObjectId(userId) }).toArray();
    console.log(`User ${userId} (bhaskarvanjarapu207@gmail.com) has:`);
    console.log(`- Applications: ${apps.length}`);
    console.log(`- Agreements: ${agrs.length}`);
    await mongoose.disconnect();
}

checkBhaskar().catch(console.error);
