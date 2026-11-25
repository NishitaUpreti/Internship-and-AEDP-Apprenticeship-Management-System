const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

async function checkPass() {
    await mongoose.connect(process.env.MONGODB_URI);
    const users = await mongoose.connection.collection("users").find({
        email: { $in: [
            "yuvraj77yadav@gmail.com",
            "yuvrajyadav85760@gmail.com",
            "karan123@gmail.com",
            "bhaskarvanjarapu207@gmail.com",
            "dev.malhotra15@example.com"
        ] }
    }).toArray();

    console.log("Found targeted users:", users.length);
    for (const u of users) {
        console.log(`Email: ${u.email} | Name: ${u.name} | Role: ${u.role} | HasPassword: ${!!u.passwordHash}`);
    }

    await mongoose.disconnect();
}

checkPass().catch(console.error);
