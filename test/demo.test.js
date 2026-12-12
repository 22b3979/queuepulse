import test from "node:test";
import assert from "node:assert/strict";
import { sampleDay, demoEnabled } from "../server/queue/demo.js";
import { buildSnapshot } from "../server/queue/rules.js";

test("demo day: 3 completed, token 4 called, 6 waiting, real average wait", () => {
  const rows = sampleDay("2026-12-12");
  const snap = buildSnapshot(rows, "2026-12-12");
  assert.deepEqual(snap.counts, { total: 10, waiting: 6, called: 1, completed: 3 });
  assert.equal(snap.current.token, 4);
  assert.equal(snap.upNext[0].token, 5);
  assert.ok(snap.avgWaitMin > 0);
});

test("demo mode is off unless DEMO_SEED=on", () => {
  assert.equal(demoEnabled(), process.env.DEMO_SEED === "on");
});
