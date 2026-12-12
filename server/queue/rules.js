// Pure queue rules: no I/O, no Hono, no file system. Everything here is easy to unit test.

export const STATUS = Object.freeze({
  WAITING: "waiting",
  CALLED: "called",
  COMPLETED: "completed"
});

// Which status an appointment must be in for each doctor action.
const ALLOWED_FROM = {
  call: [STATUS.WAITING],
  recall: [STATUS.CALLED],
  complete: [STATUS.CALLED],
  edit: [STATUS.WAITING, STATUS.CALLED],
  remove: [STATUS.WAITING]
};

export class QueueError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

/** Local calendar day as YYYY-MM-DD. Tokens restart from 1 every day. */
export function dayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Cleans and validates the registration form.
 * Returns { value } when valid, or { errors: { field: message } } when not.
 */
export function validatePatient(input = {}) {
  const errors = {};

  const name = String(input.name ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) {
    errors.name = "Name must be 2 to 60 characters.";
  } else if (!/^[\p{L}][\p{L} .'-]*$/u.test(name)) {
    errors.name = "Name can contain letters, spaces, dots, hyphens and apostrophes.";
  }

  // Accept "98765 43210", "+91 98765-43210" or "098765..." and keep the 10 digits.
  const digits = String(input.mobile ?? "").replace(/[\s-]/g, "").replace(/^(\+91|0)/, "");
  if (!/^[6-9]\d{9}$/.test(digits)) {
    errors.mobile = "Enter a valid 10 digit Indian mobile number.";
  }

  return Object.keys(errors).length ? { errors } : { value: { name, mobile: digits } };
}

/** Next appointment number for the given day: highest token that day + 1. */
export function nextToken(rows, day) {
  return rows
    .filter((row) => row.day === day)
    .reduce((max, row) => Math.max(max, row.token), 0) + 1;
}

/** Throws a 409 if the action is not allowed from the appointment's current status. */
export function assertAllowed(action, appointment) {
  if (!ALLOWED_FROM[action].includes(appointment.status)) {
    throw new QueueError(
      409,
      `Cannot ${action} token ${appointment.token}: it is ${appointment.status}.`
    );
  }
}

const byToken = (a, b) => a.token - b.token;
const byCalledDesc = (a, b) => String(b.calledAt).localeCompare(String(a.calledAt));

/**
 * Everything the screens need, derived from the JSON rows. Because it is
 * recomputed from the file every time, a browser refresh or a server restart
 * shows exactly the same state (no in-memory "current token").
 */
export function buildSnapshot(rows, day) {
  const today = rows.filter((row) => row.day === day);
  const called = today.filter((row) => row.calledAt).sort(byCalledDesc);
  const waiting = today.filter((row) => row.status === STATUS.WAITING).sort(byToken);

  const waits = called.map((row) => Date.parse(row.calledAt) - Date.parse(row.createdAt));
  const avgWaitMin = waits.length
    ? Math.round(waits.reduce((sum, ms) => sum + ms, 0) / waits.length / 60000)
    : null;

  return {
    day,
    current: called[0] ?? null, // most recently called patient, with its latest status
    upNext: waiting.slice(0, 5),
    recent: called.slice(1, 6),
    counts: {
      total: today.length,
      waiting: waiting.length,
      called: today.filter((row) => row.status === STATUS.CALLED).length,
      completed: today.filter((row) => row.status === STATUS.COMPLETED).length
    },
    avgWaitMin
  };
}
