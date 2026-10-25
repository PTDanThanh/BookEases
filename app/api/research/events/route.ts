import { randomUUID } from "node:crypto";
import { z } from "zod";

import { ApiError, json, readJSON, route } from "@/lib/auth/http";
import { requireSameOrigin } from "@/lib/auth/csrf";
import { requireAdmin } from "@/lib/auth/require-auth";
import { connectDB } from "@/lib/mongodb";
import TaskAttempt from "@/models/TaskAttempt";

const payloadSchema = z.object({
    attemptId: z.string().regex(/^[a-f0-9]{24}$/i),
    type: z.enum(["wrong_action", "navigation_back", "moderator_help"]),
    code: z.string().trim().max(100).optional(),
    relatedErrorId: z.string().uuid().optional(),
    occurredAt: z.string().datetime().optional(),
});

export async function POST(request: Request) {
    return route(async () => {
        requireSameOrigin(request);
        await requireAdmin();
        const parsed = payloadSchema.safeParse(await readJSON(request));
        if (!parsed.success) {
            throw new ApiError(422, "INVALID_RESEARCH_EVENT", "Sự kiện nghiên cứu không hợp lệ.");
        }

        await connectDB();
        const { attemptId, type, code, relatedErrorId, occurredAt } = parsed.data;
        const at = new Date();
        const event = {
            eventId: randomUUID(),
            type,
            at,
            occurredAt: occurredAt ? new Date(occurredAt) : at,
            source: "moderator" as const,
            code: code || null,
            relatedErrorId: relatedErrorId ?? null,
        };
        const updated = await TaskAttempt.findOneAndUpdate(
            {
                _id: attemptId,
                expiresAt: { $gt: at },
                $expr: { $lt: [{ $size: { $ifNull: ["$events", []] } }, 1000] },
            },
            {
                $push: { events: event },
                $inc: {
                    eventCount: 1,
                    ...(type === "wrong_action" ? { errorCount: 1 } : {}),
                },
                ...(type === "moderator_help" ? { $set: { assisted: true } } : {}),
            },
            { new: true, runValidators: true },
        );
        if (!updated) {
            throw new ApiError(404, "ATTEMPT_NOT_FOUND", "Không tìm thấy lượt thử hoặc đã hết hạn lưu trữ.");
        }
        return json({ accepted: true, eventId: event.eventId });
    });
}
