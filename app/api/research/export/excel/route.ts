
import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth/require-auth";
import { route, ApiError } from "@/lib/auth/http";
import TaskAttempt from "@/models/TaskAttempt";
import User from "@/models/User";
import mongoose from "mongoose";
import { parseResearchFilters } from "@/lib/research/filters";
import { buildResearchExcel } from "@/lib/research/export-excel";
import type { ResearchExportRow } from "@/lib/research/export";
import { effectiveStatus } from "@/lib/research/metrics";

export const runtime = "nodejs";

export async function GET(request: Request) {
    return route(async () => {
        // 1. Xác thực quyền Admin
        await requireAdmin();

        // 2. Lấy bộ lọc từ URL
        const { query, values } = parseResearchFilters(
            new URL(request.url).searchParams
        );

        // 3. Truy vấn MongoDB
        const attempts = await TaskAttempt.find(query)
            .sort({ startedAt: 1 })
            .limit(10001)
            .lean();

        // 4. Giới hạn 10.000 bản ghi
        if (attempts.length > 10000) {
            throw new ApiError(
                413,
                "EXPORT_TOO_LARGE",
                "Không thể xuất quá 10.000 tác vụ."
            );
        }
        const now = new Date();

        const filteredAttempts = values.status
            ? attempts.filter(
                (attempt) =>
                    effectiveStatus(attempt, now) === values.status
            )
            : attempts;
        // [DEBUG] Kiểm tra dữ liệu nhóm tuổi trước khi xuất Excel.
        console.log(
            "[Excel] Age Group:",
            filteredAttempts.slice(0, 5).map((attempt) => ({
                participantId: attempt.participantId,
                uiVersion: attempt.uiVersion,
                ageGroup: attempt.usabilityResponse?.ageGroup,
                hasSurvey: Boolean(attempt.usabilityResponse),
            }))
        );

        // 5. Tạo file Excel từ dữ liệu thật
        const userIds = [
            ...new Set(
                filteredAttempts
                    .map((attempt) => attempt.userId)
                    .filter((id): id is string => Boolean(id))
            ),
        ].filter((id) => mongoose.isValidObjectId(id));

        const users = await User.find({
            _id: { $in: userIds },
        })
            .select("_id fullName")
            .lean();

        const userNameMap = new Map(
            users.map((user) => [
                user._id.toString(),
                user.fullName,
            ])
        );

        const exportAttempts = filteredAttempts.map((attempt) => ({
            ...attempt,
            participantName: attempt.userId
                ? userNameMap.get(attempt.userId) ?? null
                : null,
        }));

        const buffer = await buildResearchExcel(
            exportAttempts as unknown as ResearchExportRow[]
        );

        // 6. Trả về file Excel bằng NextResponse
        return new NextResponse(
            new Uint8Array(buffer),
            {
                status: 200,
                headers: {
                    "Content-Type":
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    "Content-Disposition":
                        'attachment; filename="bookease-research.xlsx"',
                    "Cache-Control": "no-store",
                },
            }
        );
    });
}
