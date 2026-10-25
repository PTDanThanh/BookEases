
import { z } from "zod";
import { randomUUID } from "node:crypto";

import { requireAdmin } from "@/lib/auth/require-auth";
import { requireSameOrigin } from "@/lib/auth/csrf";
import { route, json, readJSON, ApiError } from "@/lib/auth/http";
import TaskAttempt from "@/models/TaskAttempt";

// [SỬA] API chỉ tiếp nhận thông tin hỗ trợ.
// Không yêu cầu decision, note hoặc expectedAt.
const input = z.object({
    attemptId: z.string().regex(/^[a-f0-9]{24}$/i),
    assisted: z.boolean().nullable(),
});

export const runtime = "nodejs";

export async function POST(request: Request) {
    return route(async () => {
        // [GIỮ] Bảo vệ CSRF và kiểm tra quyền Admin.
        requireSameOrigin(request);
        await requireAdmin();

        // [SỬA] Kiểm tra dữ liệu hỗ trợ.
        const parsed = input.safeParse(await readJSON(request));

        if (!parsed.success) {
            throw new ApiError(
                422,
                "INVALID_ASSISTANCE",
                "Thông tin hỗ trợ không hợp lệ."
            );
        }

        const { attemptId, assisted } = parsed.data;

        // [GIỮ] Kiểm tra lượt thực hiện tồn tại.
        const row = await TaskAttempt.findById(attemptId);

        if (!row) {
            throw new ApiError(
                404,
                "NOT_FOUND",
                "Không tìm thấy lượt thực hiện."
            );
        }

        // [MỚI] Không cập nhật nếu giá trị không thay đổi.
        if ((row.assisted ?? null) === assisted) {
            return json({ ok: true });
        }

        // [MỚI] Chỉ ghi nhận sự kiện khi chuyển sang có hỗ trợ.
        const newlyAssisted = assisted === true && row.assisted !== true;

        // [SỬA] Cập nhật độc lập với quy trình xét duyệt.
        // Không thay đổi review hoặc reviewHistory.
        const update = {
            $set: {
                assisted,
            },

            ...(newlyAssisted
                ? {
                    $push: {
                        events: {
                            eventId: randomUUID(),
                            type: "moderator_help",
                            at: new Date(),
                            source: "moderator",
                            code: "ASSISTANCE_RECORDED",
                        },
                    },
                    $inc: {
                        eventCount: 1,
                    },
                }
                : {}),
        };

        // [GIỮ] Chống ghi đè nếu giá trị assisted
        // đã được người khác thay đổi.
        const updated = await TaskAttempt.findOneAndUpdate(
            {
                _id: row._id,
                assisted: row.assisted ?? null,
            },
            update,
            {
                new: true,
                runValidators: true,
            }
        );

        if (!updated) {
            throw new ApiError(
                409,
                "ASSISTANCE_CONFLICT",
                "Thông tin hỗ trợ đã thay đổi. Vui lòng tải lại."
            );
        }

        return json({ ok: true });
    });
}
