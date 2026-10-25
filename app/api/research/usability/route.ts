import { randomUUID } from "node:crypto";
import { z } from "zod";

import { ApiError, json, readJSON, route } from "@/lib/auth/http";
import { requireSameOrigin } from "@/lib/auth/csrf";
import { tokenHash } from "@/lib/auth/tokens";
import { connectDB } from "@/lib/mongodb";
import TaskAttempt from "@/models/TaskAttempt";
import { researchCapabilitySchema } from "@/schemas/auth.schema";

const payloadSchema = z.object({
    capability: researchCapabilitySchema,
    answers: z.array(z.number().int().min(1).max(5)).length(10),
    trigger: z.enum(["reading", "favorites", "active_2m"]),
});

function susScore(answers: number[]) {
    return answers.reduce(
        (sum, answer, index) =>
            sum + (index % 2 === 0 ? answer - 1 : 5 - answer),
        0,
    ) * 2.5;
}

export async function POST(request: Request) {
    return route(async () => {
        requireSameOrigin(request);
        const parsed = payloadSchema.safeParse(await readJSON(request));
        if (!parsed.success) {
            throw new ApiError(422, "INVALID_USABILITY_RESPONSE", "Câu trả lời không hợp lệ.");
        }

        let operation = "connect_database";
        try {
            await connectDB();
            const { capability, answers, trigger } = parsed.data;
            operation = "load_attempt";
            const attempt = await TaskAttempt.findOne({
                _id: capability.attemptId,
                tokenHash: tokenHash(capability.token),
            });
            if (!attempt) {
                throw new ApiError(404, "ATTEMPT_NOT_FOUND", "Không tìm thấy lượt thử.");
            }
            if (!attempt.uiVersion || !attempt.researchSessionId) {
                throw new ApiError(409, "MISSING_ASSIGNMENT", "Lượt thử thiếu thông tin phiên bản nghiên cứu.");
            }
            if (!["success", "abandoned", "timeout"].includes(attempt.status)) {
                throw new ApiError(409, "TASK_NOT_FINISHED", "Hoàn tất lượt thử trước khi gửi đánh giá.");
            }

            const score = susScore(answers);
            if (attempt.usabilityResponse) {
                const sameAnswers =
                    attempt.usabilityResponse.answers.length === answers.length &&
                    attempt.usabilityResponse.answers.every(
                        (answer, index) => answer === answers[index],
                    );
                if (!sameAnswers) {
                    throw new ApiError(409, "RESPONSE_ALREADY_SUBMITTED", "Đánh giá cho lượt này đã được gửi.");
                }
                return json({ accepted: true, duplicate: true, score: attempt.usabilityResponse.score });
            }

            const submittedAt = new Date();
            operation = "save_response";
            const updated = await TaskAttempt.findOneAndUpdate(
                {
                    _id: attempt._id,
                    tokenHash: tokenHash(capability.token),
                    status: { $in: ["success", "abandoned", "timeout"] },
                    usabilityResponse: null,
                    $expr: { $lt: [{ $size: { $ifNull: ["$events", []] } }, 1000] },
                },
                {
                    $set: {
                        usabilityResponse: {
                            scale: "SUS",
                            answers,
                            score,
                            submittedAt,
                            trigger,
                        },
                    },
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
                    $inc: { eventCount: 1 },
                },
                { returnDocument: "after", runValidators: true }, // <-- Đã chuẩn hóa cho Mongoose 9
            );
            if (!updated) {
                operation = "verify_existing_response";
                const saved = await TaskAttempt.findOne({
                    _id: attempt._id,
                    tokenHash: tokenHash(capability.token),
                });
                if (saved?.usabilityResponse) {
                    const sameAnswers =
                        saved.usabilityResponse.answers.length === answers.length &&
                        saved.usabilityResponse.answers.every(
                            (answer, index) => answer === answers[index],
                        );
                    if (sameAnswers) {
                        return json({
                            accepted: true,
                            duplicate: true,
                            score: saved.usabilityResponse.score,
                        });
                    }
                }
                throw new ApiError(409, "USABILITY_WRITE_CONFLICT", "Không thể lưu đánh giá này.");
            }

            return json({ accepted: true, score });
        } catch (error) {
            if (error instanceof ApiError) throw error;

            const details =
                error && typeof error === "object"
                    ? (error as { name?: unknown; code?: unknown; codeName?: unknown })
                    : {};
            console.error("[research/usability] storage operation failed", {
                operation,
                errorName: typeof details.name === "string" ? details.name : "UnknownError",
                errorMessage: error instanceof Error ? error.message : String(error), // <-- Thêm dòng này
                errorCode:
                    typeof details.code === "string" || typeof details.code === "number"
                        ? details.code
                        : undefined,
                errorCodeName:
                    typeof details.codeName === "string" ? details.codeName : undefined,
            });

            throw new ApiError(
                503,
                "USABILITY_SAVE_FAILED",
                "Máy chủ chưa lưu được đánh giá. Câu trả lời vẫn còn trên trang; vui lòng thử lại sau.",
            );
        }
    });
}
