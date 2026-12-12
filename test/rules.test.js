import test from "node:test";
import assert from "node:assert/strict";
import { validatePatient, nextToken, assertAllowed, buildSnapshot, dayKey, QueueError } from "../server/queue/rules.js";

test("validatePatient cleans name and mobile", () => {
  const { value } = validatePatient({ name: "  Ravi   Kumar ", mobile: "+91 98765-43210" });
  assert.deepEqual(value, { name: "Ravi Kumar", mobile: "9876543210" });
});

test("validatePatient reports every bad field", () => {
  const { errors } = validatePatient({ name: "R", mobile: "12345" });
  assert.ok(errors.name);
  assert.ok(errors.mobile);
  assert.ok(validatePatient({ name: "Asha<script>", mobile: "9123456789" }).errors.name);
  assert.ok(validatePatient({ name: "Asha", mobile: "5123456789" }).errors.mobile); // must start 6-9
});

test("nextToken counts per day", () => {
  const rows = [{ day: "2026-12-11", token: 9 }, { day: "2026-12-12", token: 1 }, { day: "2026-12-12", token: 2 }];
  assert.equal(nextToken(rows, "2026-12-12"), 3);
  assert.equal(nextToken(rows, "2026-12-13"), 1);
});

test("assertAllowed enforces waiting -> called -> completed", () => {
  assert.doesNotThrow(() => assertAllowed("call", { status: "waiting", token: 1 }));
  assert.throws(() => assertAllowed("call", { status: "completed", token: 1 }), (e) => e instanceof QueueError && e.status === 409);
  assert.throws(() => assertAllowed("complete", { status: "waiting", token: 1 }), QueueError);
  assert.throws(() => assertAllowed("remove", { status: "called", token: 1 }), QueueError);
});

test("buildSnapshot picks the latest call as current and orders the queue", () => {
  const day = "2026-12-12";
  const rows = [
    { id: "a", day, token: 1, status: "completed", createdAt: "2026-12-12T09:00:00Z", calledAt: "2026-12-12T09:10:00Z" },
    { id: "b", day, token: 2, status: "called", createdAt: "2026-12-12T09:05:00Z", calledAt: "2026-12-12T09:25:00Z" },
    { id: "d", day, token: 4, status: "waiting", createdAt: "2026-12-12T09:07:00Z", calledAt: null },
    { id: "c", day, token: 3, status: "waiting", createdAt: "2026-12-12T09:06:00Z", calledAt: null },
    { id: "x", day: "2026-12-11", token: 7, status: "waiting", createdAt: "2026-12-11T09:00:00Z", calledAt: null }
  ];
  const s = buildSnapshot(rows, day);
  assert.equal(s.current.id, "b");
  assert.deepEqual(s.upNext.map((r) => r.token), [3, 4]);
  assert.deepEqual(s.recent.map((r) => r.id), ["a"]);
  assert.deepEqual(s.counts, { total: 4, waiting: 2, called: 1, completed: 1 });
  assert.equal(s.avgWaitMin, 15); // (10 + 20) / 2
});

test("dayKey uses the local calendar date", () => {
  assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});
