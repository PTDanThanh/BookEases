import { z } from "zod";
import mongoose from "mongoose";
import { route, json, readJSON, ApiError } from "@/lib/auth/http";
import { requireSameOrigin } from "@/lib/auth/csrf";
import { limit, clientBucket } from "@/lib/auth/rate-limit";
import { tokenHash } from "@/lib/auth/tokens";
import { connectDB } from "@/lib/mongodb";
import TaskAttempt from "@/models/TaskAttempt";
import { researchCapabilitySchema } from "@/schemas/auth.schema";
import {
    mutateAttempt,
    expireAttempt,
} from "@/lib/research/server";
import { effectiveStatus } from "@/lib/research/metrics";
import { studyConfig } from "@/lib/research/config";
import { getStudySession } from "@/lib/study-session";
// [MỚI] Đọc thời điểm consent thực tế đã lưu trên server.
import StudySession from "@/models/StudySession";

// Tạo helper validate mã ngắn (chấp nhận cả nanoid ngắn từ 6-36 ký tự lẫn UUID cũ để không lỗi dữ liệu cũ)
const shortIdSchema = z
    .string()
    .trim()
    .min(4)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã định danh chỉ gồm chữ, số, gạch ngang hoặc gạch dưới");
// 1. Schema cho action "start" (Đã mở khóa cho nanoid / mã ngắn)
const start = z.object({
    action: z.literal("start"),
    task: z.enum(["login", "register", "preferences", "search_filter_save", "reading_goal"]),
    participantId: shortIdSchema,      // <-- Đổi từ z.string().uuid() sang shortIdSchema
    consent: z.literal(true),
    startRequestId: shortIdSchema,     // <-- Đổi từ z.string().uuid() sang shortIdSchema
    token: z.string().regex(/^[a-f0-9]{64}$/),
    researchSessionId: shortIdSchema.optional(), // [SỬA] Chấp nhận client cũ; server quyết định ID thật
    uiVersion: z.enum(["V1", "V2"]),
    orderGroup: z.enum(["V1_FIRST", "V2_FIRST"]),
    taskSet: z.enum(["A", "B"]),
});
// 2. Schema cho action "event" (Đã mở khóa cho eventId và relatedErrorId)
const eventPayloadSchema = z.object({
    action: z.literal("event"),
    capability: researchCapabilitySchema,
    eventId: shortIdSchema,            // <-- Đổi từ z.string().uuid() sang shortIdSchema
    type: z.enum([
        "validation_failed",
        "wrong_action",
        "navigation_back",
        "error_detected",
        "error_recovered",
        "retry_action",
        "moderator_help",
    ]),
    code: z.string().max(100).nullable().optional(),
    relatedErrorId: shortIdSchema.nullable().optional(), // <-- Đổi sang shortIdSchema
    field: z.enum(["fullName", "email", "password", "confirmPassword"]).nullable().optional(),
    // [SỬA] Từ chối ngày không hợp lệ trước khi lưu MongoDB.
    occurredAt: z.string().datetime({ offset: true }).optional(),
});
// 3. Schema cho legacyErrorSchema
const legacyErrorSchema = z.object({
    action: z.literal("error"),
    capability: researchCapabilitySchema,
    eventId: shortIdSchema,            // <-- Đổi từ z.string().uuid() sang shortIdSchema
    code: z.enum([
        "NAME_INVALID",
        "EMAIL_INVALID",
        "PASSWORD_INVALID",
        "CONFIRM_MISMATCH",
        "NETWORK_ERROR",
        "SERVER_ERROR",
        "RATE_LIMITED",
        "REQUEST_REJECTED",
    ]),
});
const control = z.object({ action: z.enum(["abandon", "status"]), capability: researchCapabilitySchema });
// Chỉ các tác vụ không phải xác thực mới được hoàn thành từ client.
// Login/register vẫn chỉ được đánh dấu thành công bởi auth handler.
const complete = z.object({
    action: z.literal("complete"),
    capability: researchCapabilitySchema,
    task: z.enum(["preferences", "search_filter_save", "reading_goal"]),
});
export const runtime = "nodejs";
export async function POST(request: Request) {
    return route(async () => {
        requireSameOrigin(request);
        await limit(`research:${clientBucket(request)}`, 240, 60);
        // Kết hợp các schema qua z.union
        const parsed = z.union([start, eventPayloadSchema, legacyErrorSchema, control, complete]).safeParse(await readJSON(request));
        if (!parsed.success) throw new ApiError(422, "INVALID_RESEARCH_EVENT", "Sự kiện không hợp lệ.");
        const input = parsed.data;
        await connectDB();
        // 1. Xử lý action "status"
        if (input.action === "status") {
            const row = await expireAttempt(input.capability);
            if (!row) {
                throw new ApiError(
                    404,
                    "ATTEMPT_NOT_FOUND",
                    "Không tìm thấy tác vụ.",
                );
            }
            return json({
                status: effectiveStatus(row),
                eventCount: row.eventCount,
                studyId: row.studyId,
                cohort: row.cohort,
                review: row.review.decision,
                participantId: row.participantId,
                researchSessionId: row.researchSessionId ?? null,
                uiVersion: row.uiVersion ?? null,
                orderGroup: row.orderGroup ?? null,
                taskSet: row.taskSet ?? null,
                taskId: row.taskId ?? null,
                assisted: row.assisted ?? null,
                usabilitySubmitted: Boolean(row.usabilityResponse),
            });
        }
        if (process.env.RESEARCH_ENABLED !== "true")
            throw new ApiError(404, "DISABLED", "Nghiên cứu chưa được bật.");
        // 2. Xử lý action "start"
        if (input.action === "start") {
            // [MỚI] Xác thực phiên nghiên cứu bằng cookie HttpOnly.
            const studySession = await getStudySession();
            if (!studySession) {
                throw new ApiError(
                    401,
                    "STUDY_SESSION_REQUIRED",
                    "Không tìm thấy phiên nghiên cứu hợp lệ. Vui lòng mở lại link được cung cấp.",
                );
            }
            if (!studySession.consented) {
                throw new ApiError(
                    403,
                    "STUDY_CONSENT_REQUIRED",
                    "Bạn cần đồng ý tham gia nghiên cứu trước khi bắt đầu.",
                );
            }
            if (studySession.finished) {
                throw new ApiError(
                    409,
                    "STUDY_SESSION_FINISHED",
                    "Lượt nghiên cứu này đã hoàn thành.",
                );
            }


            // [MỚI] Lấy assignment từ server, không tin request body.
            const uiVersion = studySession.uiVersion;
            const orderGroup = studySession.orderGroup;
            const taskSet = studySession.taskSet;
            // [SỬA] Liên kết attempt với phiên MongoDB đã xác thực.
            // Yêu cầu getStudySession() trả về sessionId = String(row._id).
            const researchSessionId = studySession.sessionId;
            if (!researchSessionId || !studySession.consented) {
                throw new ApiError(409, "STUDY_SESSION_INVALID", "Phiên nghiên cứu thiếu định danh hoặc thời điểm đồng ý.");
            }
            // [MỚI] Lấy thời điểm consent thực tế từ MongoDB.
            const verifiedSession = await StudySession.findById(researchSessionId)
                .select("consentedAt")
                .lean();
            // [MỚI] Phát hiện request cố tình dùng assignment khác.

            // [MỚI] Không cho phép bắt đầu nếu chưa có consent.
            if (!verifiedSession?.consentedAt) {
                throw new ApiError(
                    409,
                    "STUDY_CONSENT_REQUIRED",
                    "Bạn cần xác nhận đồng ý tham gia nghiên cứu trước."
                );
            }

            // [MỚI] Sử dụng thời điểm consent đã được server ghi nhận.
            const consentedAt = verifiedSession.consentedAt;

            if (
                input.uiVersion !== uiVersion ||
                input.orderGroup !== orderGroup ||
                input.taskSet !== taskSet
            ) {
                throw new ApiError(
                    409,
                    "STUDY_ASSIGNMENT_MISMATCH",
                    "Thông tin lượt nghiên cứu không khớp với link được cung cấp.",
                );
            }
            const taskId = `${taskSet}_${input.task.toUpperCase()}`;
            // Giữ nguyên phần xử lý startRequestId,
            // tạo TaskAttempt và trả capability bên dưới.
            const query = { startRequestId: input.startRequestId };
            let attempt = await TaskAttempt.findOne(query).select("+tokenHash");
            if (!attempt) {
                const config = studyConfig();
                const topology = await mongoose.connection.db!.admin().command({ hello: 1 });
                if (!topology.setName && topology.msg !== "isdbgrid")
                    throw new ApiError(503, "RESEARCH_REQUIRES_REPLICA_SET",
                        "Nghiên cứu v2 cần MongoDB replica set hoặc Atlas. Chưa tạo tác vụ.");
                await limit(`research-participant:${input.participantId}`, 20, 3600);
                const now = new Date();
                try {
                    attempt = await TaskAttempt.findOneAndUpdate(query, {
                        $setOnInsert: {
                            ...config,
                            ...query,
                            participantId: input.participantId,
                            tokenHash: tokenHash(input.token),
                            researchSessionId,
                            uiVersion: uiVersion,
                            orderGroup,
                            taskSet,
                            taskId,
                            assisted: null,
                            task: input.task,
                            taxonomyVersion: "auth-errors-v1",
                            startMode: "before-instructions",
                            consentVersion: "auth-study-consent-v2",
                            consentedAt, // [SỬA] Thời điểm consent thực tế từ server
                            startedAt: now,
                            events: [
                                {
                                    eventId: `start:${input.startRequestId}`,
                                    type: "task_started",
                                    at: now,
                                    source: "server",
                                },
                            ],
                            eventCount: 1,
                            errorCount: 0,
                            deadlineAt: new Date(now.getTime() + 10 * 60 * 1000),
                            expiresAt: new Date(now.getTime() + 90 * 86400000),
                        },
                    }, {
                        upsert: true,
                        new: true,
                        setDefaultsOnInsert: true,
                        runValidators: true,
                    }).select("+tokenHash");
                } catch (error) {
                    if ((error as { code?: number }).code !== 11000) throw error;
                    attempt = await TaskAttempt.findOne(query).select("+tokenHash");
                }
            }
            if (!attempt) {
                throw new ApiError(
                    404,
                    "ATTEMPT_NOT_FOUND",
                    "Không tìm thấy tác vụ.",
                );
            }
            if (
                attempt.tokenHash !== tokenHash(input.token) ||
                attempt.participantId !== input.participantId ||
                attempt.task !== input.task ||
                (attempt.researchSessionId ?? null) !== researchSessionId ||
                (attempt.orderGroup ?? null) !== orderGroup ||
                (attempt.taskSet ?? null) !== taskSet ||
                (attempt.taskId ?? null) !== taskId ||
                (attempt.uiVersion ?? "V2") !== uiVersion
            ) {
                throw new ApiError(
                    409,
                    "START_REQUEST_CONFLICT",
                    "Yêu cầu bắt đầu đã được dùng cho tác vụ khác.",
                );
            }
            const reconciled = await expireAttempt({
                attemptId: attempt.id,
                token: input.token,
            });
            if (!reconciled) {
                throw new ApiError(
                    404,
                    "ATTEMPT_NOT_FOUND",
                    "Không tìm thấy tác vụ.",
                );
            }
            return json(
                {
                    capability: {
                        attemptId: reconciled.id,
                        token: input.token,
                    },
                    deadlineAt: reconciled.deadlineAt.toISOString(),
                    studyId: reconciled.studyId,
                    cohort: reconciled.cohort,
                    status: effectiveStatus(reconciled),
                    participantId: reconciled.participantId,
                    researchSessionId: reconciled.researchSessionId ?? null,
                    uiVersion: reconciled.uiVersion ?? null,
                    orderGroup: reconciled.orderGroup ?? null,
                    taskSet: reconciled.taskSet ?? null,
                    taskId: reconciled.taskId ?? null,
                    assisted: reconciled.assisted ?? null,
                    usabilitySubmitted: Boolean(reconciled.usabilityResponse),
                },
                201,
            );
        }
        // Xử lý khi người tham gia hoàn thành nhiệm vụ
        // Xử lý khi người tham gia hoàn thành nhiệm vụ
        if (input.action === "complete") {
            // Ghi nhận thời điểm hoàn thành
            const now = new Date();

            // Khai báo điều kiện truy vấn với kiểu Mongoose
            // Điều kiện xác định attempt hợp lệ
            const filter = {
                _id: input.capability.attemptId,
                tokenHash: tokenHash(input.capability.token),
                task: input.task,
                status: "running",
                deadlineAt: { $gt: now },
            } as const;

            // Nội dung cập nhật khi hoàn thành
            const update = {
                $set: {
                    status: "success",
                    endedAt: now,
                },
                $push: {
                    events: {
                        eventId: `complete:${input.capability.attemptId}`,
                        type: "task_completed",
                        at: now,
                        source: "client",
                    },
                },
                $inc: {
                    eventCount: 1,
                },
            };

            // Tìm attempt hợp lệ theo điều kiện filter
            const attempt = await TaskAttempt.findOne(filter)
                .setOptions({ select: "+tokenHash" })
                .exec();

            // Trả về kết quả xác nhận
            return json({
                accepted: Boolean(attempt),
            });
        }
        // 3. [MỚI] Xử lý khi client gửi sự kiện hành vi / lỗi nâng cao (action === "event")
        if (input.action === "event") {
            const now = new Date();
            const attempt = await TaskAttempt.findOne({
                _id: input.capability.attemptId,
                tokenHash: tokenHash(input.capability.token),
                // [SỬA] Không lọc status/deadline ở bước đọc để nhận diện retry trùng.
            }).select("+tokenHash");
            if (!attempt || attempt.tokenHash !== tokenHash(input.capability.token)) {
                throw new ApiError(404, "ATTEMPT_NOT_FOUND", "Không tìm thấy tác vụ hoặc token không hợp lệ.");
            }
            // [MỚI] Trả thành công cho event đã ghi, không ghi đè hay đếm lại.
            if (attempt.events.some((event) => event.eventId === input.eventId)) {
                return json({ accepted: true, duplicate: true });
            }
            if (attempt.status !== "running" || attempt.deadlineAt <= now) {
                return json({ accepted: false, message: "Lượt thử đã kết thúc, không thể ghi thêm sự kiện." });
            }
            const newEvent = {
                eventId: input.eventId,
                type: input.type,
                at: now,
                occurredAt: input.occurredAt ? new Date(input.occurredAt) : null,
                source: "client",
                code: input.code ?? null,
                relatedErrorId: input.relatedErrorId ?? null,
                field: input.field ?? null,
            };
            const isCountedError =
                input.type === "error_detected" ||
                input.type === "wrong_action" ||
                (input.type === "validation_failed" && !input.relatedErrorId);
            const updated = await TaskAttempt.findOneAndUpdate(
                {
                    _id: input.capability.attemptId,
                    tokenHash: tokenHash(input.capability.token),
                    status: "running",
                    deadlineAt: { $gt: now }, // [SỬA] Chặn ghi sự kiện sau hạn ngay trong cập nhật atomic.
                    "events.eventId": { $ne: input.eventId },
                    $expr: {
                        $and: [
                            { $lt: [{ $size: { $ifNull: ["$events", []] } }, 998] },
                            ...(isCountedError
                                ? [{ $lt: [{ $ifNull: ["$errorCount", "$eventCount"] }, 200] }]
                                : []),
                        ],
                    },
                },
                {
                    $push: { events: newEvent },
                    $inc: {
                        eventCount: 1,
                        ...(isCountedError ? { errorCount: 1 } : {}),
                    },
                },
                { new: true },
            );
            if (updated) return json({ accepted: true });
            const duplicate = await TaskAttempt.exists({
                _id: input.capability.attemptId,
                tokenHash: tokenHash(input.capability.token),
                "events.eventId": input.eventId,
            });
            if (duplicate) return json({ accepted: true, duplicate: true });
            return json({ accepted: false });
        }
        // 4. Xử lý legacy error (nếu client cũ gọi action "error") hoặc action "abandon"
        if (input.action === "abandon") {
            const updated = await mutateAttempt(
                input.capability,
                undefined,
                "abandoned",
            );
            return json({ accepted: Boolean(updated) });
        }
        if (input.action === "error") {
            const updated = await mutateAttempt(
                input.capability,
                undefined,
                input.code,
                input.eventId,
            );
            return json({ accepted: Boolean(updated) });
        }
        throw new ApiError(
            422,
            "INVALID_RESEARCH_EVENT",
            "Sự kiện không hợp lệ.",
        );
    });
}