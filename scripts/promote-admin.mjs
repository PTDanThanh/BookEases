import { MongoClient } from "mongodb";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const email = process.argv[2];

if (!email) {
    console.error("❌ Vui lòng cung cấp email! Ví dụ: node scripts/promote-admin.mjs admin@gmail.com");
    process.exit(1);
}

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/bookease";

async function promoteAdmin() {
    const client = new MongoClient(uri);

    try {
        await client.connect();
        const db = client.db();

        // Tìm collection người dùng (thường là 'users')
        const usersCollection = db.collection("users");

        const result = await usersCollection.updateOne(
            { email: email.toLowerCase() },
            { $set: { role: "admin" } }
        );

        if (result.matchedCount === 0) {
            console.log(`❌ Không tìm thấy tài khoản nào với email: ${email}`);
        } else {
            console.log(`✅ Đã nâng cấp thành công tài khoản ${email} thành ADMIN!`);
        }
    } catch (error) {
        console.error("❌ Lỗi khi cập nhật database:", error);
    } finally {
        await client.close();
    }
}

promoteAdmin();