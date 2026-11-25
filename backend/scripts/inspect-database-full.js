const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");

async function check() {
    await mongoose.connect(process.env.MONGODB_URI);
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log("=== ALL COLLECTIONS IN MONGODB ===");
    console.log(collections.map(c => c.name));

    // Check if demo students collection exists
    for (const c of collections) {
        if (c.name.toLowerCase().includes("student") || c.name.toLowerCase().includes("demo")) {
            const count = await mongoose.connection.collection(c.name).countDocuments();
            console.log(`Collection ${c.name} count:`, count);
            const samples = await mongoose.connection.collection(c.name).find({}).limit(5).toArray();
            console.log(`Sample from ${c.name}:`, JSON.stringify(samples, null, 2));
        }
    }

    // Check User collection indexes
    const userIndexes = await mongoose.connection.collection("users").indexes();
    console.log("=== USERS INDEXES ===");
    console.log(JSON.stringify(userIndexes, null, 2));

    await mongoose.disconnect();
}

check().catch(console.error);
