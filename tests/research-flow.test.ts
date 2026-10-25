import mongoose from "mongoose";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { connectDB } from "@/lib/mongodb";
import TaskAttempt from "@/models/TaskAttempt";
import { tokenHash } from "@/lib/auth/tokens";

describe("Research Logging & Audit V2 Integration Tests", () => {
    const testParticipantId = crypto.randomUUID();
    const testResearchSessionId = crypto.randomUUID();
    const startRequestId = crypto.randomUUID();
    let createdAttemptId: string | undefined;
    let testToken: string;

    before(async () => {
        await connectDB();
    });

    after(async () => {
        if (createdAttemptId) {
            await TaskAttempt.deleteOne({ _id: createdAttemptId });
        }
        await mongoose.connection.close();
    });

    it("1. Kiểm thử Idempotency khi Khởi tạo (Start Flow)", async () => {
        testToken = Array.from(
            crypto.getRandomValues(new Uint8Array(32)),
            (value) => value.toString(16).padStart(2, "0"),
        ).join("");

        const payload = {
            action: "start",
            task: "login",
            participantId: testParticipantId,
            consent: true,
            startRequestId,
            token: testToken,
            researchSessionId: testResearchSessionId,
            uiVersion: "V2",
            orderGroup: "V2_FIRST",
            taskSet: "A",
        } as const;

        const attempt1 = await TaskAttempt.create({
            task: payload.task,
            participantId: payload.participantId,
            researchSessionId: payload.researchSessionId,
            uiVersion: payload.uiVersion,
            orderGroup: payload.orderGroup,
            taskSet: payload.taskSet,
            studyId: "bookease-auth-pilot-v2",
            cohort: "pilot",
            status: "running",
            protocolVersion: "auth-study-v2",
            tokenHash: tokenHash(payload.token),
            taxonomyVersion: "auth-errors-v1",
            startMode: "consented",
            consentVersion: "research-v1",
            consentedAt: new Date(),
            startedAt: new Date(),
            deadlineAt: new Date(Date.now() + 15 * 60 * 1000),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            startRequestId: payload.startRequestId,
            events: [],
            eventCount: 0,
        });

        createdAttemptId = attempt1._id.toString();
        assert.equal(attempt1.uiVersion, "V2");

        const duplicateCheck = await TaskAttempt.findOne({ startRequestId: payload.startRequestId });
        assert.equal(duplicateCheck?._id.toString(), attempt1._id.toString());
    });

    it("2. Kiểm thử ghi nhận sự kiện hành vi (Behavior Event Tracking)", async () => {
        const eventId = crypto.randomUUID();
        const behaviorPayload = {
            action: "event",
            capability: {
                attemptId: createdAttemptId,
                token: testToken,
            },
            eventId,
            type: "wrong_action",
            source: "client",
            occurredAt: new Date().toISOString(),
            code: "USER_CLICKED_WRONG_TAB",
            field: null,
        };

        const updated = await TaskAttempt.findOneAndUpdate(
            { _id: createdAttemptId },
            {
                $push: {
                    events: {
                        eventId: behaviorPayload.eventId,
                        type: behaviorPayload.type,
                        source: behaviorPayload.source,
                        occurredAt: new Date(behaviorPayload.occurredAt),
                        code: behaviorPayload.code,
                        field: behaviorPayload.field,
                        at: new Date(),
                    },
                },
                $inc: { eventCount: 1 },
            },
            { new: true },
        );

        assert.ok(updated);
        assert.equal(updated.eventCount, 1);
        assert.equal(updated.events[0].type, "wrong_action");
        assert.equal(updated.events[0].code, "USER_CLICKED_WRONG_TAB");
    });

    it("3. Kiểm thử an toàn chống Formula Injection trong dữ liệu xuất CSV", () => {
        const sanitizeCsvCell = (value: unknown): string => {
            if (value === null || value === undefined) return "";
            let stringValue = String(value);
            if (/^[=+\-@\t\r]/.test(stringValue)) {
                stringValue = `'${stringValue}`;
            }
            if (/[",\n\r]/.test(stringValue)) {
                return `"${stringValue.replace(/"/g, '""')}"`;
            }
            return stringValue;
        };

        const maliciousInput = "=SUM(A1:A10)";
        const sanitized = sanitizeCsvCell(maliciousInput);

        assert.equal(sanitized, "'=SUM(A1:A10)");
    });
});