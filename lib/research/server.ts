import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongoose";

import TaskAttempt, {
  type ResearchEvent,
} from "@/models/TaskAttempt";

import { connectDB } from "@/lib/mongodb";
import { tokenHash } from "@/lib/auth/tokens";
import { researchCapabilitySchema } from "@/schemas/auth.schema";
import {
  HUMAN_ERRORS,
  SYSTEM_ERRORS,
  type ErrorCode,
} from "./metrics";
import type { ResearchCapability } from "@/types/auth";

const MAX_ERRORS = 200;
const MAX_EVENTS = 1000;

const VALIDATION_FIELDS: Partial<
  Record<ErrorCode, NonNullable<ResearchEvent["field"]>>
> = {
  NAME_INVALID: "fullName",
  EMAIL_INVALID: "email",
  PASSWORD_INVALID: "password",
  CONFIRM_MISMATCH: "confirmPassword",
};

const ERROR_CODES = new Set<string>([
  ...HUMAN_ERRORS,
  ...SYSTEM_ERRORS,
]);


function eventCapacity(additionalEvents: number) {
  // Dành trước 1 vị trí cho sự kiện kết thúc tác vụ.
  // additionalEvents là số sự kiện sẽ thêm trong lần ghi hiện tại.
  const reservedLifecycleSlots = 1;

  return {
    $expr: {
      $lte: [
        {
          $size: {
            $ifNull: ["$events", []],
          },
        },
        MAX_EVENTS - reservedLifecycleSlots - additionalEvents,
      ],
    },
  };
}


export async function recordAuthOutcome(
  cap: unknown,
  task: "login" | "register",
  outcome: "success" | ErrorCode,
): Promise<{
  researchRecorded: boolean | null;
  researchErrorId: string | null;
}> {
  if (process.env.RESEARCH_ENABLED !== "true") {
    return { researchRecorded: null, researchErrorId: null };
  }

  const parsed = researchCapabilitySchema.safeParse(cap);

  if (!parsed.success) {
    return { researchRecorded: null, researchErrorId: null };
  }

  const eventId = randomUUID();

  try {
    const updated = await mutateAttempt(
      parsed.data,
      task,
      outcome,
      eventId,
    );

    return {
      researchRecorded: Boolean(updated),
      researchErrorId:
        updated && outcome !== "success" ? eventId : null,
    };
  } catch {
    console.error("[research] outcome write failed");

    return {
      researchRecorded: false,
      researchErrorId: null,
    };
  }
}

export async function mutateAttempt(
  cap: ResearchCapability,
  task: "login" | "register" | undefined,
  outcome: "success" | "abandoned" | ErrorCode,
  eventId: string = randomUUID(),
  transaction?: ClientSession,
  userId?: string,
) {
  await connectDB();

  const now = new Date();

  const identity = {
    _id: cap.attemptId,
    tokenHash: tokenHash(cap.token),
    ...(task ? { task } : {}),
  };

  const runningQuery = {
    ...identity,
    status: "running" as const,
    deadlineAt: { $gt: now },
  };

  /*
   * Hoàn thành / bỏ cuộc:
   * cập nhật status, endedAt và lifecycle event cùng lúc.
   */
  if (outcome === "success" || outcome === "abandoned") {
    if (outcome === "success" && !task) {
      throw new Error(
        "Task completion must come from the auth handler.",
      );
    }

    const priorAttempt =
      outcome === "success"
        ? await TaskAttempt.findOne(identity)
          .session(transaction ?? null)
        : null;
    const recoveredEventId = priorAttempt?.events
      .filter((event) => event.type === "error_detected")
      .reverse()
      .find(
        (event) =>
          !priorAttempt.events.some(
            (candidate) =>
              candidate.type === "error_recovered" &&
              candidate.relatedErrorId === event.eventId,
          ),
      )?.eventId;
    const recoveryEvent: ResearchEvent | null = recoveredEventId
      ? {
        eventId: randomUUID(),
        type: "error_recovered",
        relatedErrorId: recoveredEventId,
        at: now,
        source: "server",
      }
      : null;
    const lifecycleEvent: ResearchEvent = {
      eventId,
      type:
        outcome === "success"
          ? "task_completed"
          : "task_abandoned",
      at: now,
      source: "server",
    };

    const result = await TaskAttempt.findOneAndUpdate(
      runningQuery,
      {
        $set: {
          // [GIỮ] Trạng thái và thời gian hoàn thành
          status: outcome,
          endedAt: now,

          // [MỚI] Chỉ lưu userId khi xác thực thành công
          ...(outcome === "success" && userId
            ? { userId }
            : {}),
        },
        $push: {
          events: {
            $each: recoveryEvent
              ? [recoveryEvent, lifecycleEvent]
              : [lifecycleEvent],
          },
        },
        $inc: {
          eventCount: recoveryEvent ? 2 : 1,
        },
      },
      {
        new: true,
        session: transaction,
        runValidators: true,
      },
    );

    if (result) return result;

    // Bỏ cuộc đã được ghi nhưng client mất phản hồi:
    // trả lại bản ghi, không thêm sự kiện lần nữa.
    if (outcome === "abandoned") {
      return TaskAttempt.findOne({
        ...identity,
        status: "abandoned",
      }).session(transaction ?? null);
    }

    // Không nhận một request xác thực mới là thành công
    // chỉ vì lượt thử trước đã hoàn thành.
    return null;
  }

  if (!ERROR_CODES.has(outcome)) {
    throw new Error("Unsupported research error code.");
  }

  const source: "client" | "server" = task
    ? "server"
    : "client";

  // error_detected dùng cùng ID với lỗi trong errorEvents.
  const detectedEvent: ResearchEvent = {
    eventId,
    type: "error_detected",
    code: outcome,
    at: now,
    source,
  };

  const events: ResearchEvent[] = [detectedEvent];
  const field = VALIDATION_FIELDS[outcome];

  if (field) {
    events.push({
      // ID ổn định khi gửi lại cùng sự kiện.
      eventId: `validation:${eventId}`,
      type: "validation_failed",
      code: outcome,
      field,
      relatedErrorId: eventId,
      at: now,
      source,
    });
  }

  const result = await TaskAttempt.findOneAndUpdate(
    {
      ...runningQuery,
      "errorEvents.eventId": { $ne: eventId },
      "events.eventId": {
        $nin: events.map((event) => event.eventId),
      },
      ...eventCapacity(events.length),
      $expr: {
        $and: [
          eventCapacity(events.length).$expr.$lte,
          {
            $lt: [
              {
                $ifNull: [
                  "$errorCount",
                  { $size: { $ifNull: ["$errorEvents", []] } },
                ],
              },
              MAX_ERRORS,
            ],
          },
        ],
      },
    },
    {
      $push: {
        errorEvents: {
          eventId,
          code: outcome,
          at: now,
          source,
        },
        events: {
          $each: events,
        },
      },

      // Một lỗi chỉ được tính một lần.
      $inc: {
        eventCount: events.length,
        errorCount: 1,
      },
    },
    {
      new: true,
      session: transaction,
      runValidators: true,
    },
  );

  if (result) return result;

  // Gửi lại lỗi đã lưu: xác nhận lại thay vì đếm trùng.
  // Áp dụng cả khi tác vụ đã kết thúc.
  return TaskAttempt.findOne({
    ...identity,
    errorEvents: {
      $elemMatch: {
        eventId,
        code: outcome,
      },
    },
  }).session(transaction ?? null);
}

/*
 * Ghi timeout một lần khi API kiểm tra trạng thái.
 * endedAt lấy thời hạn tác vụ, không lấy thời điểm kiểm tra muộn.
 */
export async function expireAttempt(
  cap: ResearchCapability,
  transaction?: ClientSession,
) {
  await connectDB();

  const now = new Date();

  const identity = {
    _id: cap.attemptId,
    tokenHash: tokenHash(cap.token),
  };

  const attempt = await TaskAttempt.findOne(identity).session(
    transaction ?? null,
  );

  if (!attempt) return null;

  if (
    attempt.status !== "running" ||
    attempt.deadlineAt.getTime() > now.getTime()
  ) {
    return attempt;
  }

  const timeoutEvent: ResearchEvent = {
    eventId: `timeout:${attempt.id}`,
    type: "task_timed_out",
    at: now,
    occurredAt: attempt.deadlineAt,
    source: "server",
  };

  const updated = await TaskAttempt.findOneAndUpdate(
    {
      ...identity,
      status: "running",
      deadlineAt: { $lte: now },
    },
    {
      $set: {
        status: "timeout",
        endedAt: attempt.deadlineAt,
      },
      $push: {
        events: timeoutEvent,
      },
      $inc: {
        eventCount: 1,
      },
    },
    {
      new: true,
      session: transaction,
      runValidators: true,
    },

  );

  // Request khác có thể vừa ghi timeout hoặc kết thúc tác vụ.
  return (
    updated ??
    TaskAttempt.findOne(identity).session(transaction ?? null)
  );
}