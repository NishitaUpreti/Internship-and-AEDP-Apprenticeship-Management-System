const mongoose = require("mongoose");
require("dotenv").config({ path: "./backend/.env" });

async function inspect() {
    await mongoose.connect(process.env.MONGODB_URI);
    const users = await mongoose.connection.collection("users").find({}).toArray();
    console.log("=== TOTAL USERS IN DB:", users.length, "===");
    
    const byRole = {};
    for (const u of users) {
        byRole[u.role] = (byRole[u.role] || 0) + 1;
        console.log(JSON.stringify({
            id: u._id.toString(),
            name: u.name,
            email: u.email,
            role: u.role,
            userType: u.userType,
            universityId: u.universityId,
            studentId: u.studentId,
            cgpa: u.cgpa,
            uid: u.uid
        }, null, 2));
    }
    console.log("=== USERS BY ROLE ===");
    console.log(JSON.stringify(byRole, null, 2));

    const employers = await mongoose.connection.collection("employers").find({}).toArray();
    console.log("=== EMPLOYERS COLLECTION ===", employers.length);
    for (const emp of employers) {
        console.log(JSON.stringify({
            id: emp._id.toString(),
            userId: emp.userId?.toString(),
            companyName: emp.companyName || emp.name,
            contactEmail: emp.contactEmail || emp.email
        }, null, 2));
    }

    await mongoose.disconnect();
}

inspect().catch(console.error);
