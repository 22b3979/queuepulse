// Demo mode for the hosted copy (set DEMO_SEED=on).
// When today's queue is empty, it is refilled with sample patients so a
// visitor always sees a working queue. Off by default: local runs and the
// tests never use it.
import { randomUUID } from "node:crypto";
import { STATUS } from "./rules.js";

export const demoEnabled = () => process.env.DEMO_SEED === "on";

const SAMPLES = [
  ["Ravi Kumar", "9876543210"],
  ["Asha Rao", "9123456789"],
  ["Meera Iyer", "7012345678"],
  ["Arjun Mehta", "8899001122"],
  ["Fatima Shaikh", "9988776655"],
  ["Sanjay Patil", "7766554433"],
  ["Lakshmi Narayanan", "9090909090"],
  ["Kabir Singh", "6301234567"],
  ["Neha Joshi", "9822012345"],
  ["Rohan Desai", "9819098190"]
];

// Builds today's sample queue: tokens 1-3 completed, 4 called, 5-10 waiting.
// Times are spread over the last hour so "average wait" shows a real number.
export function sampleDay(day, nowMs = Date.now()) {
  const minutesAgo = (m) => new Date(nowMs - m * 60_000).toISOString();
  const calledAgo = [40, 30, 20, 10]; // minutes ago that tokens 1-4 were called

  return SAMPLES.map(([name, mobile], i) => {
    const called = i < calledAgo.length;
    const completed = i < calledAgo.length - 1;
    return {
      id: randomUUID(),
      token: i + 1,
      day,
      name,
      mobile,
      status: completed ? STATUS.COMPLETED : called ? STATUS.CALLED : STATUS.WAITING,
      createdAt: minutesAgo(60 - 3 * i),
      calledAt: called ? minutesAgo(calledAgo[i]) : null,
      completedAt: completed ? minutesAgo(calledAgo[i + 1]) : null
    };
  });
}
