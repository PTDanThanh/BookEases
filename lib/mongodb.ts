import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
    throw new Error("Please define the MONGODB_URI environment variable (MONGODB_URI is missing)");
}

const uri: string = MONGODB_URI;

const globalWithMongoose = globalThis as typeof globalThis & {
    mongoose?: {
        conn: typeof mongoose | null;
        promise: Promise<typeof mongoose> | null;
    };
};

const cached = globalWithMongoose.mongoose ?? {
    conn: null,
    promise: null,
};

globalWithMongoose.mongoose = cached;

export async function connectDB() {
    // Nếu đã kết nối sẵn sàng trước đó, trả về luôn connection
    if (mongoose.connection.readyState === 1 && cached.conn) {
        return cached.conn;
    }

    if (!cached.promise) {
        console.log("Đang kết nối MongoDB...");

        cached.promise = mongoose
            .connect(uri, { serverSelectionTimeoutMS: 10000 })
            .catch((error) => {
                cached.promise = null;
                throw error;
            });
    }

    try {
        cached.conn = await cached.promise;
        console.log("✅ Đã kết nối MongoDB thành công.");
        return cached.conn;
    } catch (error) {
        cached.promise = null;
        console.error("❌ Kết nối MongoDB thất bại:", error);
        throw error;
    }
}

// Tái xuất (export) thêm tên connectMongoDB để tương thích ngược 
// với các file gọi hàm cũ trong dự án BookEase của bạn nếu cần
export async function connectMongoDB() {
    return connectDB();
}