/**
 * BookEase research regression tests.
 * Place at: tests/research/metrics.test.ts
 * Run: npx vitest run tests/research/metrics.test.ts
 * Requires: vitest (npm i -D vitest)
 *
 * Some tests intentionally reveal bugs in the code shared on 2026-10-21.
 * Do not change assertions just to make them pass.
 */
import { describe, expect, it } from "vitest";
import {
  effectiveStatus,
  summarize,
  type MetricAttempt,
} from "../lib/research/metrics";

const t0 = new Date("2026-10-20T09:00:00.000Z");
const t1 = new Date("2026-10-20T09:01:00.000Z");
const t2 = new Date("2026-10-20T09:02:00.000Z");
const deadline = new Date("2026-10-20T09:10:00.000Z");

function attempt(overrides: Partial<MetricAttempt> = {}): MetricAttempt {
  return {
    task: "login",
    status: "success",
    startedAt: t0,
    deadlineAt: deadline,
    endedAt: t2,
    errorEvents: [],
    errorCount: 0,
    events: [],
    assisted: false,
    usabilityResponse: null,
    ...overrides,
  };
}

describe("Research metrics: correctness and regression", () => {
  it("marks a running attempt timed out after its deadline", () => {
    expect(effectiveStatus(attempt({ status: "running" }), t2)).toBe("running");
    expect(effectiveStatus(attempt({ status: "running" }), new Date("2026-10-20T09:11:00Z"))).toBe("timeout");
  });

  it("computes completion rate and successful duration", () => {
    const report = summarize([
      attempt(),
      attempt({ status: "abandoned", endedAt: t1 }),
    ], t2);
    expect(report.eligibleAttempts).toBe(2);
    expect(report.successful).toBe(1);
    expect(report.completionRatePercent).toBe(50);
    expect(report.meanSuccessfulTimeSeconds).toBe(120);
  });

  it("counts one server authentication error once", () => {
    const report = summarize([attempt({
      errorCount: 1,
      errorEvents: [{ code: "CREDENTIALS_REJECTED" }],
      events: [{ eventId: "e1", type: "error_detected", at: t1 }],
    })], t2);
    expect(report.countedErrors).toBe(1);
    expect(report.humanErrors).toBe(1);
    expect(report.meanErrorsPerTask).toBe(1);
  });

  it("does not double-count wrong_action already included in errorCount (REGRESSION)", () => {
    const report = summarize([attempt({
      errorCount: 1,
      events: [{ eventId: "w1", type: "wrong_action", at: t1 }],
    })], t2);
    expect(report.countedErrors).toBe(1);
    expect(report.meanErrorsPerTask).toBe(1);
  });

  it("does not double-count standalone validation_failed already included in errorCount (REGRESSION)", () => {
    const report = summarize([attempt({
      errorCount: 1,
      events: [{ eventId: "v1", type: "validation_failed", at: t1 }],
    })], t2);
    expect(report.countedErrors).toBe(1);
  });

  it("uses legacy errorEvents and standalone behavior events when errorCount is absent", () => {
    const report = summarize([attempt({
      errorCount: undefined,
      errorEvents: [{ code: "EMAIL_INVALID" }],
      events: [{ eventId: "w1", type: "wrong_action", at: t1 }],
    })], t2);
    expect(report.countedErrors).toBe(2);
  });

  it("measures recovery from linked error_detected to error_recovered", () => {
    const report = summarize([attempt({
      errorCount: 1,
      errorEvents: [{ code: "CREDENTIALS_REJECTED" }],
      events: [
        { eventId: "err-1", type: "error_detected", at: t1 },
        { eventId: "retry-1", type: "retry_action", at: new Date("2026-10-20T09:01:30Z"), relatedErrorId: "err-1" },
        { eventId: "rec-1", type: "error_recovered", at: t2, relatedErrorId: "err-1" },
      ],
    })], t2);
    expect(report.recoveredErrors).toBe(1);
    expect(report.recoveryRatePercent).toBe(100);
    expect(report.meanRecoveryTimeSeconds).toBe(60);
  });

  it("does not count recovery with an unknown relatedErrorId", () => {
    const report = summarize([attempt({
      events: [{ eventId: "rec-1", type: "error_recovered", at: t2, relatedErrorId: "missing" }],
    })], t2);
    expect(report.meanRecoveryTimeSeconds).toBeNull();
    // A recovery referencing a nonexistent error must not count.
    expect(report.recoveredErrors).toBe(0);
  });

  it("excludes running attempts from completion denominator", () => {
    const report = summarize([attempt(), attempt({ status: "running", endedAt: null })], t2);
    expect(report.eligibleAttempts).toBe(1);
    expect(report.ongoing).toBe(1);
    expect(report.completionRatePercent).toBe(100);
  });

  it("calculates SUS mean and moderator assistance", () => {
    const report = summarize([
      attempt({ assisted: true, usabilityResponse: { score: 80 } }),
      attempt({ assisted: false, usabilityResponse: { score: 60 } }),
    ], t2);
    expect(report.meanUsabilityScore).toBe(70);
    expect(report.assistedAttempts).toBe(1);
  });
});
