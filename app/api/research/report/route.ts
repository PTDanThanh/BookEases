
import { requireAdmin } from "@/lib/auth/require-auth";
import { route, json, ApiError } from "@/lib/auth/http";

import TaskAttempt from "@/models/TaskAttempt";

import { parseResearchFilters } from "@/lib/research/filters";
import {
    effectiveStatus,
    summarize,
} from "@/lib/research/metrics";

import { analysisReport } from "@/lib/research/analysis";
import User from "@/models/User";
import mongoose from "mongoose";

// ============================================================
// CONFIGURATION
// ============================================================

// [GIỮ] API sử dụng Node.js runtime.
export const runtime = "nodejs";

// [GIỮ] Giới hạn số lượt được tải trong một báo cáo.
const MAX_ATTEMPTS = 10_000;

// [GIỮ] Các mã lỗi hệ thống cần chú ý.
const SYSTEM_ERROR_CODES = new Set([
    "NETWORK_ERROR",
    "SERVER_ERROR",
    "RATE_LIMITED",
    "REQUEST_REJECTED",
]);

// ============================================================
// HELPERS
// ============================================================

// [MỚI] Xác định lượt có dấu hiệu cần kiểm tra kỹ thuật.
// Chỉ dùng để hiển thị thông tin, KHÔNG loại khỏi thống kê.
function requiresTechnicalAttention(
    attempt: {
        errorCount?: number | null;
        errorEvents?: {
            code?: string | null;
        }[] | null;
    }
): boolean {
    const errorEvents = attempt.errorEvents ?? [];

    const errorCount = Math.max(
        attempt.errorCount ?? 0,
        errorEvents.length
    );

    return (
        errorCount >= 200 ||
        errorEvents.some((error) =>
            SYSTEM_ERROR_CODES.has(error.code ?? "")
        )
    );
}

// ============================================================
// GET REPORT
// ============================================================

export async function GET(request: Request) {
    return route(async () => {
        // ====================================================
        // 1. AUTHORIZATION
        // ====================================================

        // [GIỮ] Chỉ Admin được xem báo cáo nghiên cứu.
        await requireAdmin();

        // ====================================================
        // 2. PARSE FILTERS
        // ====================================================

        // [GIỮ] Sử dụng bộ lọc hiện có của dự án.
        // Không thay đổi quy tắc lọc tại API này.
        const searchParams = new URL(
            request.url
        ).searchParams;

        const {
            studyId,
            query,
            values,
        } = parseResearchFilters(searchParams);

        // ====================================================
        // 3. LOAD ATTEMPTS
        // ====================================================

        // [SỬA] Lấy tất cả attempts khớp bộ lọc.
        // KHÔNG thêm điều kiện:
        // review.decision === "include"
        //
        // Pilot và Main vẫn được phân biệt bằng studyId
        // do dashboard truyền vào.

        const attempts = await TaskAttempt.find(query)
            .sort({ startedAt: -1, _id: -1 })
            .limit(MAX_ATTEMPTS + 1)
            .lean();

        // [GIỮ] Không âm thầm cắt bớt dữ liệu,
        // vì điều đó có thể làm sai các chỉ số.
        if (attempts.length > MAX_ATTEMPTS) {
            throw new ApiError(
                413,
                "TOO_MANY_ATTEMPTS",
                "Báo cáo vượt quá 10.000 lượt thực hiện. Vui lòng thu hẹp bộ lọc."
            );
        }

        // ====================================================
        // 4. EFFECTIVE STATUS
        // ====================================================

        const now = new Date();

        // [GIỮ] Lọc trạng thái dựa trên effectiveStatus.
        // Ví dụ: một lượt đang chạy nhưng đã quá deadline
        // có thể được xác định là timeout.
        const filteredAttempts = values.status
            ? attempts.filter(
                (attempt) =>
                    effectiveStatus(attempt, now) ===
                    values.status
            )
            : attempts;

        console.log(
            "[Research] Participant mapping:",
            filteredAttempts.slice(0, 5).map((attempt) => ({
                participantId: attempt.participantId,
                userId: attempt.userId ?? null,
                researchSessionId: attempt.researchSessionId,
            }))
        );

        // ======================================================
        // [MỚI] LẤY TÊN NGƯỜI ĐĂNG KÝ TỪ DATABASE
        // ======================================================

        // [MỚI] Lấy danh sách userId không trùng nhau
        const userIds = [
            ...new Set(
                filteredAttempts
                    .map((attempt) => attempt.userId)
                    .filter((id): id is string => Boolean(id))
            ),

        ];

        // [MỚI] Truy vấn tài khoản người dùng
        const users = await User.find({
            _id: {
                $in: userIds.filter((id) =>
                    mongoose.isValidObjectId(id)
                ),
            },
        })
            .select("_id fullName")
            .lean();

        // [MỚI] Tạo Map để tra cứu tên theo userId
        const userNameMap = new Map(
            users.map((user) => [
                user._id.toString(),
                user.fullName,
            ])
        );
        // [DEBUG] Kiểm tra liên kết tài khoản và tên người tham gia
        console.log("[RESEARCH NAME CHECK]", {
            totalAttempts: filteredAttempts.length,

            linkedAttempts: filteredAttempts.filter(
                (attempt) => Boolean(attempt.userId)
            ).length,

            usersFound: users.length,

            namesFound: filteredAttempts.filter(
                (attempt) =>
                    attempt.userId &&
                    userNameMap.has(attempt.userId)
            ).length,
        });

        // [SỬA] Toàn bộ lượt sau khi lọc đều được
        // chuyển vào các hàm phân tích.
        //
        // Không kiểm tra:
        // - review.decision
        // - canInclude()
        // - requiresAttention
        //
        // [GIỮ] Công thức nghiên cứu nằm ở:
        // lib/research/metrics.ts
        // lib/research/analysis.ts

        // ====================================================
        // 5. RESEARCH ANALYSIS
        // ====================================================

        const analysis = analysisReport(
            filteredAttempts,
            now
        );

        const metrics = summarize(
            filteredAttempts,
            now
        );

        // ====================================================
        // 6. FORMAT ATTEMPTS
        // ====================================================

        const formattedAttempts = filteredAttempts.map(
            (attempt) => {
                const errorEvents =
                    attempt.errorEvents ?? [];

                const events = attempt.events ?? [];

                const errorCount = Math.max(
                    attempt.errorCount ?? 0,
                    errorEvents.length
                );

                // [GIỮ] Thời gian hoàn thành chỉ áp dụng
                // cho các lượt thành công có endedAt.
                const completionTimeSeconds =
                    attempt.status === "success" &&
                        attempt.endedAt
                        ? (
                            attempt.endedAt.getTime() -
                            attempt.startedAt.getTime()
                        ) / 1000
                        : null;

                return {
                    // ========================================
                    // IDENTIFIERS
                    // ========================================

                    attemptId: attempt._id.toString(),

                    participantId:
                        attempt.participantId,
                    // [MỚI] ID tài khoản BookEase liên kết với lượt nghiên cứu
                    userId: attempt.userId ?? null,

                    // [MỚI] Lấy họ tên tài khoản từ User.fullName
                    // Nếu chưa liên kết tài khoản thì trả về null
                    participantName: attempt.userId
                        ? userNameMap.get(attempt.userId) ?? null
                        : null,
                    cohort:
                        attempt.cohort ?? "legacy",

                    protocolVersion:
                        attempt.protocolVersion ?? "legacy",

                    task: attempt.task,

                    taskId:
                        attempt.taskId ?? null,

                    researchSessionId:
                        attempt.researchSessionId ?? null,


                    // ========================================
                    // EXPERIMENT CONFIGURATION
                    // ========================================

                    uiVersion:
                        attempt.uiVersion ?? null,

                    orderGroup:
                        attempt.orderGroup ?? null,

                    taskSet:
                        attempt.taskSet ?? null,

                    // ========================================
                    // TASK STATUS
                    // ========================================

                    status: effectiveStatus(
                        attempt,
                        now
                    ),

                    startedAt:
                        attempt.startedAt,

                    deadlineAt:
                        attempt.deadlineAt,

                    endedAt:
                        attempt.endedAt,

                    startMode:
                        attempt.startMode,

                    completionTimeSeconds,

                    // ========================================
                    // EVENTS AND ERRORS
                    // ========================================

                    taxonomyVersion:
                        attempt.taxonomyVersion,

                    eventCount:
                        attempt.eventCount ?? events.length,

                    errorCount,

                    // [GIỮ] Cờ kiểm tra kỹ thuật.
                    // Không ảnh hưởng tới việc thống kê.
                    requiresAttention:
                        requiresTechnicalAttention(attempt),

                    errorLimitReached:
                        errorCount >= 200,

                    errors: errorEvents.map(
                        (error) => ({
                            code: error.code,
                            at: error.at,
                            source: error.source,
                        })
                    ),

                    events: events.map(
                        (event) => ({
                            eventId: event.eventId,
                            type: event.type,
                            at: event.at,
                            occurredAt:
                                event.occurredAt ?? null,
                            source: event.source,
                            code:
                                event.code ?? null,
                            relatedErrorId:
                                event.relatedErrorId ?? null,
                            field:
                                event.field ?? null,
                        })
                    ),

                    // ========================================
                    // ASSISTANCE
                    // ========================================

                    // [GIỮ] Thông tin hỗ trợ được lưu
                    // độc lập với quy trình xét duyệt.
                    assisted:
                        attempt.assisted ?? null,

                    // ========================================
                    // SUS
                    // ========================================

                    usabilityResponse:
                        attempt.usabilityResponse ?? null,

                    // ========================================
                    // LEGACY REVIEW FIELDS
                    // ========================================

                    // [GIỮ] Chỉ để tương thích với
                    // cấu trúc dữ liệu và TypeScript cũ.
                    // Không được sử dụng để lọc thống kê.
                    review:
                        attempt.review ?? {
                            decision: "pending",
                            reason: "",
                            at: null,
                        },

                    reviewHistory:
                        attempt.reviewHistory ?? [],
                };
            }
        );

        // ====================================================
        // 7. RESPONSE
        // ====================================================

        return json({
            studyId,

            generatedAt: now.toISOString(),

            taxonomyVersion: "auth-errors-v1",

            // [GIỮ] Kết quả phân tích theo nhiệm vụ.
            ...analysis,

            // [GIỮ] Metrics được tính từ tất cả
            // lượt thực hiện phù hợp bộ lọc.
            metrics,

            // [SỬA] Mô tả chính sách phân tích mới.
            analysisPolicy:
                "All attempts matching report filters are included; no manual review required.",

            // [GIỮ] Danh sách lượt cho bảng và modal.
            attempts: formattedAttempts,
        });
    });
}
