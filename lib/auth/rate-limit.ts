import { isIP } from "node:net";
import { connectDB } from "@/lib/mongodb";
import RateLimit from "@/models/RateLimit";
import { privateHash } from "./tokens";
import { ApiError } from "./http";
export async function limit(key: string, max: number, seconds = 900) {
    await connectDB();
    const slot = Math.floor(Date.now() / (seconds * 1000));
    const id = privateHash(`${key}:${slot}`);
    let doc;
    try {
        doc = await RateLimit.findOneAndUpdate(
            { _id: id },
            {
                $inc: { count: 1 },
                $setOnInsert: { expiresAt: new Date((slot + 1) * seconds * 1000) },
            },
            { upsert: true, new: true },
        );
    } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        doc = await RateLimit.findOneAndUpdate(
            { _id: id },
            { $inc: { count: 1 } },
            { new: true },
        );
    }
    if (!doc || doc.count > max)
        throw new ApiError(
            429,
            "RATE_LIMITED",
            "Bạn thao tác quá nhiều lần. Vui lòng thử lại sau.",
        );
}
export function clientBucket(request: Request) {
    const header = process.env.TRUSTED_IP_HEADER?.trim();
    const value = header ? request.headers.get(header)?.trim() : null;
    // Never trust X-Forwarded-For by default. Configure ONLY an overwritten proxy header.
    return value && isIP(value) ? value : "global";
}
