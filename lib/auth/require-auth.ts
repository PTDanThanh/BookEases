import { cookies } from "next/headers";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Session from "@/models/Session";
import User from "@/models/User";
import { ACCESS_COOKIE } from "./cookies";
import { verifyAccess } from "./tokens";
import { ApiError } from "./http";
export async function requireAuth() {
    const token = (await cookies()).get(ACCESS_COOKIE)?.value;
    let claims;
    try {
        if (!token) throw new Error();
        claims = await verifyAccess(token);
        if (!isValidObjectId(claims.userId) || !isValidObjectId(claims.sessionId))
            throw new Error();
    } catch {
        throw new ApiError(401, "UNAUTHENTICATED", "Vui lòng đăng nhập.");
    }
    await connectDB();
    const [session, user] = await Promise.all([
        Session.findOne({
            _id: claims.sessionId,
            userId: claims.userId,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
        }),
        User.findById(claims.userId),
    ]);
    if (!session || !user?.isActive)
        throw new ApiError(401, "UNAUTHENTICATED", "Phiên đăng nhập đã kết thúc.");
    return { user, session };
}
export async function requireAdmin() {
    const result = await requireAuth();
    if (result.user.role !== "admin")
        throw new ApiError(403, "FORBIDDEN", "Bạn không có quyền truy cập.");
    return result;
}
