import assert from "node:assert/strict";
import test from "node:test";
import {
  getParticipationFlow,
  getTerminalParticipationState,
  isDefinitiveStartRejection,
} from "../lib/research/participation-flow.ts";

const readyToSubmit = {
  enabled: true,
  hasAttempt: false,
  ordinary: false,
  ended: false,
  done: false,
  uncertain: false,
  pendingStart: false,
  ready: true,
  busy: false,
  checking: false,
};

test("requires consent/start before showing the research form", () => {
  const flow = getParticipationFlow(readyToSubmit);

  assert.equal(flow.intro, true);
  assert.equal(flow.researchActive, false);
});

test("uses a started attempt for the form and auth request", () => {
  const flow = getParticipationFlow({
    ...readyToSubmit,
    hasAttempt: true,
  });

  assert.equal(flow.intro, false);
  assert.equal(flow.researchActive, true);
  assert.equal(flow.submitBlocked, false);
});

test("blocks submission while restoring, starting, or reconciling an uncertain attempt", () => {
  for (const overrides of [
    { ready: false },
    { pendingStart: true },
    { hasAttempt: true, uncertain: true },
    { checking: true },
  ]) {
    assert.equal(
      getParticipationFlow({ ...readyToSubmit, ...overrides }).submitBlocked,
      true,
    );
  }
});

test("allows regular authentication after declining research or ending an attempt", () => {
  for (const overrides of [
    { ordinary: true },
    { hasAttempt: true, ended: true },
  ]) {
    const flow = getParticipationFlow({
      ...readyToSubmit,
      ...overrides,
    });

    assert.equal(flow.researchActive, false);
    assert.equal(flow.submitBlocked, false);
  }
});

test("distinguishes successful, abandoned, timed-out, and ongoing attempts", () => {
  assert.deepEqual(getTerminalParticipationState("success"), {
    done: true,
    ended: false,
    finished: true,
  });
  assert.deepEqual(getTerminalParticipationState("abandoned"), {
    done: false,
    ended: true,
    finished: true,
  });
  assert.deepEqual(getTerminalParticipationState("timeout"), {
    done: false,
    ended: true,
    finished: true,
  });
  assert.deepEqual(getTerminalParticipationState("running"), {
    done: false,
    ended: false,
    finished: false,
  });
});

test("releases a pending start only for server responses that guarantee no attempt was created", () => {
  for (const code of [
    "DISABLED",
    "INVALID_RESEARCH_EVENT",
    "RATE_LIMITED",
    "RESEARCH_REQUIRES_REPLICA_SET",
  ]) {
    assert.equal(isDefinitiveStartRejection(code), true);
  }

  assert.equal(isDefinitiveStartRejection("SERVER_ERROR"), false);
  assert.equal(isDefinitiveStartRejection(undefined), false);
});
