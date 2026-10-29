
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { ApiError, json, readJSON, route } from "@/lib/auth/http";
import { requireSameOrigin } from "@/lib/auth/csrf";
import { tokenHash } from "@/lib/auth/tokens";
import { connectDB } from "@/lib/mongodb";
import TaskAttempt from "@/models/TaskAttempt";
import { researchCapabilitySchema } from "@/schemas/auth.schema";

// [MỚI] Danh sách nhóm tuổi hợp lệ.
// Phải đồng bộ với UsabilitySurvey.tsx và TaskAttempt.ts.
const ageGroupSchema = z.enum([
    "under18",
    "18-24",
    "25-34",
    "35-44",
    "45+",
]);

const payloadSchema = z.object({
    capability: researchCapabilitySchema,

    // [GIỮ] Chỉ 10 câu SUS được dùng để tính điểm.
    answers: z.array(z.number().int().min(1).max(5)).length(10),

    // [MỚI] Câu hỏi độ tuổi được lưu riêng.
    ageGroup: ageGroupSchema,

    trigger: z.enum(["reading", "favorites", "active_2m"]),
});

// [GIỮ] Công thức SUS hiện tại.
function susScore(answers: number[]) {
    return answers.reduce(
        (sum, answer, index) =>
            sum + (index % 2 === 0 ? answer - 1 : 5 - answer),
        0,
    ) * 2.5;
}

// [MỚI] So sánh phản hồi đã lưu với phản hồi vừa gửi.
// Kiểm tra cả 10 câu SUS và nhóm tuổi.
function isSameResponse(
    existing: {
        answers: number[];
        ageGroup?: string | null;
    },
    answers: number[],
    ageGroup: string,
): boolean {
    const sameAnswers =
        existing.answers.length === answers.length &&
        existing.answers.every(
            (answer, index) => answer === answers[index],
        );

    return sameAnswers && existing.ageGroup === ageGroup;
}

export async function POST(request: Request) {
    return route(async () => {
        // [GIỮ] Bảo vệ CSRF.
        requireSameOrigin(request);

        // [SỬA] Validation bao gồm ageGroup.
        const parsed = payloadSchema.safeParse(
            await readJSON(request),
        );

        if (!parsed.success) {
            throw new ApiError(
                422,
                "INVALID_USABILITY_RESPONSE",
                "Câu trả lời không hợp lệ.",
            );
        }

        let operation = "connect_database";

        try {
            await connectDB();

            // [SỬA] Lấy thêm ageGroup từ dữ liệu đã kiểm tra.
            const {
                capability,
                answers,
                ageGroup,
                trigger,
            } = parsed.data;

            operation = "load_attempt";

            // [GIỮ] Xác thực capability và token.
            const attempt = await TaskAttempt.findOne({
                _id: capability.attemptId,
                tokenHash: tokenHash(capability.token),
            });

            if (!attempt) {
                throw new ApiError(
                    404,
                    "ATTEMPT_NOT_FOUND",
                    "Không tìm thấy lượt thử.",
                );
            }

            // [GIỮ] Kiểm tra thông tin phân nhóm nghiên cứu.
            if (!attempt.uiVersion || !attempt.researchSessionId) {
                throw new ApiError(
                    409,
                    "MISSING_ASSIGNMENT",
                    "Lượt thử thiếu thông tin phiên bản nghiên cứu.",
                );
            }

            // [GIỮ] Chỉ cho phép đánh giá khi tác vụ kết thúc.
            if (
                !["success", "abandoned", "timeout"].includes(
                    attempt.status,
                )
            ) {
                throw new ApiError(
                    409,
                    "TASK_NOT_FINISHED",
                    "Hoàn tất lượt thử trước khi gửi đánh giá.",
                );
            }

            // [GIỮ] Nhóm tuổi không tham gia tính điểm SUS.
            const score = susScore(answers);

            // [SỬA] Kiểm tra gửi trùng bao gồm nhóm tuổi.
            if (attempt.usabilityResponse) {
                const sameResponse = isSameResponse(
                    attempt.usabilityResponse,
                    answers,
                    ageGroup,
                );

                if (!sameResponse) {
                    throw new ApiError(
                        409,
                        "RESPONSE_ALREADY_SUBMITTED",
                        "Đánh giá cho lượt này đã được gửi.",
                    );
                }

                return json({
                    accepted: true,
                    duplicate: true,
                    score: attempt.usabilityResponse.score,
                });
            }

            const submittedAt = new Date();

            operation = "save_response";

            // [GIỮ] Ghi phản hồi và sự kiện trong cùng thao tác.
            const updated = await TaskAttempt.findOneAndUpdate(
                {
                    _id: attempt._id,
                    tokenHash: tokenHash(capability.token),
                    status: {
                        $in: ["success", "abandoned", "timeout"],
                    },
                    usabilityResponse: null,
                    $expr: {
                        $lt: [
                            {
                                $size: {
                                    $ifNull: ["$events", []],
                                },
                            },
                            1000,
                        ],
                    },
                },
                {
                    $set: {
                        usabilityResponse: {
                            scale: "SUS",

                            // [GIỮ] Mảng 10 câu SUS.
                            answers,

                            // [GIỮ] Điểm SUS.
                            score,

                            submittedAt,
                            trigger,

                            // [MỚI] Lưu nhóm tuổi vào MongoDB.
                            ageGroup,
                        },
                    },

                    // [GIỮ] Sự kiện usability_response.
                    $push: {
                        events: {
                            eventId: randomUUID(),
                            type: "usability_response",
                            at: submittedAt,
                            occurredAt: submittedAt,
                            source: "client",
                            code: "SUS",
                        },
                    },

                    // [GIỮ] Tăng số lượng sự kiện.
                    $inc: {
                        eventCount: 1,
                    },
                },
                {
                    // [GIỮ] Tương thích Mongoose 9.
                    returnDocument: "after",
                    runValidators: true,
                },
            );
            // [DEBUG] Kiểm tra dữ liệu sau khi MongoDB lưu.
            console.log("[Usability] Save result:", {
                attemptId: String(attempt._id),

                // Nhóm tuổi frontend gửi đến API.
                receivedAgeGroup: ageGroup,

                // Nhóm tuổi MongoDB trả về sau khi lưu.
                savedAgeGroup: updated?.usabilityResponse?.ageGroup,

                // Kiểm tra đã lưu phản hồi chưa.
                hasSurvey: Boolean(updated?.usabilityResponse),

                // Điểm SUS.
                score: updated?.usabilityResponse?.score,
            });
            if (!updated) {
                operation = "verify_existing_response";

                const saved = await TaskAttempt.findOne({
                    _id: attempt._id,
                    tokenHash: tokenHash(capability.token),
                });

                // [SỬA] Kiểm tra cả answers và ageGroup.
                if (saved?.usabilityResponse) {
                    const sameResponse = isSameResponse(
                        saved.usabilityResponse,
                        answers,
                        ageGroup,
                    );

                    if (sameResponse) {
                        return json({
                            accepted: true,
                            duplicate: true,
                            score: saved.usabilityResponse.score,
                        });
                    }
                }

                throw new ApiError(
                    409,
                    "USABILITY_WRITE_CONFLICT",
                    "Không thể lưu đánh giá này.",
                );
            }

            // [GIỮ] Phản hồi thành công.
            return json({
                accepted: true,
                score,
            });
        } catch (error) {
            if (error instanceof ApiError) {
                throw error;
            }

            const details =
                error && typeof error === "object"
                    ? (
                        error as {
                            name?: unknown;
                            code?: unknown;
                            codeName?: unknown;
                        }
                    )
                    : {};

            console.error(
                "[research/usability] storage operation failed",
                {
                    operation,
                    errorName:
                        typeof details.name === "string"
                            ? details.name
                            : "UnknownError",
                    errorMessage:
                        error instanceof Error
                            ? error.message
                            : String(error),
                    errorCode:
                        typeof details.code === "string" ||
                            typeof details.code === "number"
                            ? details.code
                            : undefined,
                    errorCodeName:
                        typeof details.codeName === "string"
                            ? details.codeName
                            : undefined,
                },
            );

            throw new ApiError(
                503,
                "USABILITY_SAVE_FAILED",
                "Máy chủ chưa lưu được đánh giá. Câu trả lời vẫn còn trên trang; vui lòng thử lại sau.",
            );
        }
    });
}
