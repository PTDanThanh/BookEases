export const HUMAN_ERRORS = [
  "NAME_INVALID",
  "EMAIL_INVALID",
  "PASSWORD_INVALID",
  "CONFIRM_MISMATCH",
  "CREDENTIALS_REJECTED",
  "EMAIL_UNAVAILABLE",
] as const;
export const SYSTEM_ERRORS = [
  "NETWORK_ERROR",
  "SERVER_ERROR",
  "RATE_LIMITED",
  "REQUEST_REJECTED",
] as const;
export type ErrorCode =
  | (typeof HUMAN_ERRORS)[number]
  | (typeof SYSTEM_ERRORS)[number];
export type TaskStatus = "running" | "success" | "abandoned" | "timeout";
export interface MetricAttempt {
  // Các loại nhiệm vụ được hỗ trợ trong nghiên cứu BookEase
  task:
  | "login"
  | "register"
  | "preferences"
  | "search_filter_save"
  | "reading_goal";
  status: TaskStatus;
  startedAt: Date;
  deadlineAt: Date;
  endedAt?: Date | null;
  errorEvents: { code: string }[];
  errorCount?: number;
  events?: {
    eventId: string;
    type: string;
    at: Date;
    relatedErrorId?: string | null;
  }[];
  usabilityResponse?: {
    score: number;
    trigger?: "reading" | "favorites" | "active_2m";
  } | null;
  assisted?: boolean | null;
}
export function effectiveStatus(
  a: MetricAttempt,
  now = new Date(),
): TaskStatus {
  return a.status === "running" && a.deadlineAt <= now ? "timeout" : a.status;
}
export function summarize(attempts: MetricAttempt[], now = new Date()) {
  const rows = attempts.map((a) => ({ a, status: effectiveStatus(a, now) }));
  const terminal = rows.filter((r) => r.status !== "running");
  const completed = terminal.filter((r) => r.status === "success");
  const errorsFor = (attempt: MetricAttempt) => {
    if (typeof attempt.errorCount === "number") {
      return attempt.errorCount;
    }

    const additionalErrors = (attempt.events ?? []).filter(
      (event) =>
        event.type === "wrong_action" ||
        (event.type === "validation_failed" && !event.relatedErrorId),
    ).length;

    return attempt.errorEvents.length + additionalErrors;
  };
  const humanCount = terminal.reduce(
    (sum, r) =>
      sum +
      r.a.errorEvents.filter((e) =>
        (HUMAN_ERRORS as readonly string[]).includes(e.code),
      ).length,
    0,
  );
  const times = completed
    .map((r) =>
      Math.max(0, (r.a.endedAt!.getTime() - r.a.startedAt.getTime()) / 1000),
    )
    .sort((a, b) => a - b);
  const count = terminal.length;
  const attemptsWithErrors = terminal.filter((r) => errorsFor(r.a) > 0).length;
  const countedErrors = terminal.reduce((sum, r) => sum + errorsFor(r.a), 0);
  const detectedErrors = new Map<string, Date>();
  const recoveredErrors = new Set<string>();
  const recoveryDurations: number[] = [];

  for (const { a } of rows) {
    // Chỉ liên kết lỗi trong cùng một lượt thử.
    const attemptDetected = new Map<string, Date>();

    for (const event of a.events ?? []) {
      if (event.type === "error_detected") {
        const detectedAt = new Date(event.at);

        attemptDetected.set(event.eventId, detectedAt);
        detectedErrors.set(event.eventId, detectedAt);
      }
    }

    for (const event of a.events ?? []) {
      if (
        event.type !== "error_recovered" ||
        !event.relatedErrorId
      ) {
        continue;
      }

      const detectedAt = attemptDetected.get(event.relatedErrorId);

      // Không tính recovery nếu không có lỗi gốc.
      if (!detectedAt) continue;

      // Tránh tính trùng recovery của cùng một lỗi.
      if (recoveredErrors.has(event.relatedErrorId)) continue;

      const recoveredAt = new Date(event.at);

      // Recovery không thể xảy ra trước lỗi.
      if (recoveredAt.getTime() < detectedAt.getTime()) continue;

      recoveredErrors.add(event.relatedErrorId);

      recoveryDurations.push(
        (recoveredAt.getTime() - detectedAt.getTime()) / 1000,
      );
    }
  }

  const usabilityScores = rows
    .map(({ a }) => a.usabilityResponse)
    .filter(
      (response): response is NonNullable<typeof response> =>
        response !== null &&
        response !== undefined &&
        response.trigger !== undefined &&
        typeof response.score === "number" &&
        Number.isFinite(response.score) &&
        response.score >= 0 &&
        response.score <= 100
    )
    .map((response) => response.score);

  return {
    started: rows.length,
    eligibleAttempts: count,
    ongoing: rows.length - count,
    successful: completed.length,
    abandoned: terminal.filter((r) => r.status === "abandoned").length,
    timedOut: terminal.filter((r) => r.status === "timeout").length,
    humanErrors: humanCount,
    countedErrors,
    errorRatePercent: count ? (attemptsWithErrors / count) * 100 : null,
    recoveredErrors: recoveredErrors.size,
    recoveryRatePercent: detectedErrors.size
      ? (recoveredErrors.size / detectedErrors.size) * 100
      : null,
    meanRecoveryTimeSeconds: recoveryDurations.length
      ? recoveryDurations.reduce((sum, time) => sum + time, 0) /
      recoveryDurations.length
      : null,
    meanUsabilityScore: usabilityScores.length
      ? usabilityScores.reduce((sum, score) => sum + score, 0) /
      usabilityScores.length
      : null,
    usabilityResponses: usabilityScores.length,
    assistedAttempts: terminal.filter((r) => r.a.assisted === true).length,
    systemErrors: terminal.reduce(
      (s, r) =>
        s +
        r.a.errorEvents.filter((e) =>
          (SYSTEM_ERRORS as readonly string[]).includes(e.code),
        ).length,
      0,
    ),
    meanErrorsPerTask: count ? countedErrors / count : null,
    completionRatePercent: count ? (completed.length / count) * 100 : null,
    meanSuccessfulTimeSeconds: times.length
      ? times.reduce((s, t) => s + t, 0) / times.length
      : null,
    medianSuccessfulTimeSeconds: times.length
      ? (times[Math.floor((times.length - 1) / 2)] +
        times[Math.floor(times.length / 2)]) /
      2
      : null,
  };
}
