// Queue service: the business actions (register, call, complete...).
//
// It never touches data/appointments.json directly. All reads and writes go
// through the CRUD router that json-api-builder-create-endpoints generated
// (server/api/v1/appointments). Hono's app.request() runs that router
// in-process, so no HTTP round trip and no second copy of the file logic.
import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import appointmentEndpoints from "../api/v1/appointments/end-points.js";
import {
  STATUS, QueueError, dayKey, validatePatient, nextToken, assertAllowed, buildSnapshot
} from "./rules.js";
import { demoEnabled, sampleDay } from "./demo.js";

export const CRUD_BASE = "/api/v1/appointments";
export const crud = new Hono().route(CRUD_BASE, appointmentEndpoints);

async function crudRequest(method, id, body) {
  const res = await crud.request(id ? `${CRUD_BASE}/${id}` : CRUD_BASE, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new QueueError(res.status, data.error ?? "Storage error");
  return data;
}

const listAll = () => crudRequest("GET");
const create = (row) => crudRequest("POST", null, row);
const update = (id, changes) => crudRequest("PUT", id, changes);
const remove = (id) => crudRequest("DELETE", id);

// The generated handlers do read-modify-write on one JSON file. Running two
// at once could lose a write, so every mutation waits for the previous one.
let lastWrite = Promise.resolve();
function oneAtATime(task) {
  const run = lastWrite.then(task, task);
  lastWrite = run.catch(() => {});
  return run;
}

async function findToday(id) {
  const rows = await listAll();
  const appointment = rows.find((row) => row.id === id && row.day === dayKey());
  if (!appointment) throw new QueueError(404, "Appointment not found for today.");
  return { rows, appointment };
}

const now = () => new Date().toISOString();
const announce = (row) => ({ id: row.id, token: row.token, name: row.name, at: now() });

// Demo mode only: refill an empty day with sample patients (see demo.js).
const fillDemoDay = () => oneAtATime(async () => {
  const day = dayKey();
  if ((await listAll()).some((row) => row.day === day)) return;
  for (const row of sampleDay(day)) await create(row);
});

export async function getState() {
  const day = dayKey();
  let rows = await listAll();
  if (demoEnabled() && !rows.some((row) => row.day === day)) {
    await fillDemoDay();
    rows = await listAll();
  }
  return {
    ...buildSnapshot(rows, day),
    appointments: rows.filter((row) => row.day === day).sort((a, b) => a.token - b.token)
  };
}

export const register = (input) => oneAtATime(async () => {
  const { value, errors } = validatePatient(input);
  if (errors) throw new QueueError(422, "Please fix the highlighted fields.", errors);

  const day = dayKey();
  const rows = await listAll();
  const appointment = await create({
    id: randomUUID(),
    token: nextToken(rows, day),
    day,
    ...value,
    status: STATUS.WAITING,
    createdAt: now(),
    calledAt: null,
    completedAt: null
  });
  return { appointment, cause: "register" };
});

async function call(id) {
  const { rows, appointment } = await findToday(id);
  assertAllowed("call", appointment);

  // Calling the next patient means the doctor has finished with the current one.
  const stillCalled = rows.filter((row) => row.day === appointment.day && row.status === STATUS.CALLED);
  for (const row of stillCalled) {
    await update(row.id, { status: STATUS.COMPLETED, completedAt: now() });
  }

  const called = await update(id, { status: STATUS.CALLED, calledAt: now() });
  return { appointment: called, cause: "call", announcement: announce(called) };
}

export const callPatient = (id) => oneAtATime(() => call(id));

// Picks the lowest waiting token inside the same lock, so two quick clicks
// can never call the same patient twice.
export const callNext = () => oneAtATime(async () => {
  const next = buildSnapshot(await listAll(), dayKey()).upNext[0];
  if (!next) throw new QueueError(409, "Nobody is waiting.");
  return call(next.id);
});

export const recall = (id) => oneAtATime(async () => {
  const { appointment } = await findToday(id);
  assertAllowed("recall", appointment);
  return { appointment, cause: "recall", announcement: announce(appointment) };
});

export const complete = (id) => oneAtATime(async () => {
  const { appointment } = await findToday(id);
  assertAllowed("complete", appointment);
  const done = await update(id, { status: STATUS.COMPLETED, completedAt: now() });
  return { appointment: done, cause: "complete" };
});

export const editPatient = (id, input) => oneAtATime(async () => {
  const { appointment } = await findToday(id);
  assertAllowed("edit", appointment);
  const { value, errors } = validatePatient(input);
  if (errors) throw new QueueError(422, "Please fix the highlighted fields.", errors);
  return { appointment: await update(id, value), cause: "edit" };
});

export const removePatient = (id) => oneAtATime(async () => {
  const { appointment } = await findToday(id);
  assertAllowed("remove", appointment);
  await remove(id);
  return { appointment, cause: "remove" };
});
