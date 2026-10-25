
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { requireAuth } from "@/lib/auth/require-auth";
import { route, json, ApiError } from "@/lib/auth/http";
import { requireSameOrigin } from "@/lib/auth/csrf";
import Book from "@/models/book"

export const runtime = "nodejs";

// Lấy thể loại yêu thích của tài khoản đang đăng nhập
export const GET = async () =>
    route(async () => {
        const { user } = await requireAuth();

        await connectDB();

        const [account, categories] = await Promise.all([
            User.findById(user._id)
                .select("favoriteCategories")
                .lean(),
            Book.distinct("categories"),
        ]);

        if (!account) {
            throw new ApiError(
                404,
                "USER_NOT_FOUND",
                "Không tìm thấy tài khoản.",
            );
        }

        return json({
            favoriteCategories: account.favoriteCategories ?? [],
            categories: categories.sort((a, b) =>
                a.localeCompare(b, "vi"),
            ),
        });
    });

// Cập nhật thể loại yêu thích
export async function PATCH(request: Request) {
    return route(async () => {
        requireSameOrigin(request);

        const { user } = await requireAuth();

        const body = await request.json().catch(() => null);

        if (
            !body ||
            !Array.isArray(body.favoriteCategories) ||
            !body.favoriteCategories.every(
                (item: unknown) =>
                    typeof item === "string" && item.trim().length > 0,
            )
        ) {
            throw new ApiError(
                422,
                "VALIDATION_ERROR",
                "Danh sách thể loại không hợp lệ.",
            );
        }

        const favoriteCategories = [
            ...new Set(
                body.favoriteCategories.map((item: string) => item.trim()),
            ),
        ];

        if (favoriteCategories.length < 3) {
            throw new ApiError(
                422,
                "TOO_FEW_CATEGORIES",
                "Vui lòng chọn ít nhất 3 thể loại.",
            );
        }

        await connectDB();

        const account = await User.findByIdAndUpdate(
            user._id,
            { $set: { favoriteCategories } },
            { new: true, runValidators: true },
        ).select("favoriteCategories");

        if (!account) {
            throw new ApiError(
                404,
                "USER_NOT_FOUND",
                "Không tìm thấy tài khoản.",
            );
        }

        return NextResponse.json({
            success: true,
            favoriteCategories: account.favoriteCategories,
        });
    });
}
