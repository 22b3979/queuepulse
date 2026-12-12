// End-to-end: real server on a random port, REST calls plus a WebSocket "display".
// data/appointments.json is backed up first and restored afterwards.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { once } from "node:events";
import { WebSocket } from "ws";
import { startServer } from "../server/app.js";

const dataFile = new URL("../data/appointments.json", import.meta.url);

test("register, call, complete and broadcast to a display", async (t) => {
  const backup = fs.existsSync(dataFile) ? fs.readFileSync(dataFile, "utf8") : "[]\n";
  fs.writeFileSync(dataFile, "[]\n");

  const server = startServer(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => {
    server.close();
    fs.writeFileSync(dataFile, backup);
  });

  const post = (path, body) => fetch(`${base}/api/queue${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  });

  // A display connects and immediately receives the current state.
  const display = new WebSocket(`${base.replace("http", "ws")}/ws?role=display`);
  const messages = [];
  display.on("message", (data) => messages.push(JSON.parse(data)));
  await once(display, "open");
  t.after(() => display.close());

  // Validation errors come back per field.
  const bad = await post("", { name: "", mobile: "1" });
  assert.equal(bad.status, 422);
  assert.deepEqual(Object.keys((await bad.json()).errors).sort(), ["mobile", "name"]);

  // Registration issues sequential tokens and writes the JSON file.
  const first = await (await post("", { name: "Ravi Kumar", mobile: "9876543210" })).json();
  const second = await (await post("", { name: "Asha Rao", mobile: "9123456789" })).json();
  assert.equal(first.appointment.token, 1);
  assert.equal(second.appointment.token, 2);
  assert.equal(JSON.parse(fs.readFileSync(dataFile, "utf8")).length, 2);

  // Calling next announces token 1 to the display.
  const called = await (await post("/next")).json();
  assert.equal(called.appointment.status, "called");
  await new Promise((resolve) => setTimeout(resolve, 100));
  const announced = messages.find((m) => m.cause === "call");
  assert.equal(announced.type, "state");
  assert.equal(announced.announcement.token, 1);
  assert.equal(announced.current.name, "Ravi Kumar");
  assert.equal(messages[0].cause, "display-joined"); // first message on connect = current state
  assert.equal(messages[0].displays, 1);
  assert.equal(messages[0].announcement, null);      // so a refreshed display never replays the sound

  // Calling token 2 completes token 1 automatically.
  await post(`/${second.appointment.id}/call`);
  const state = await (await fetch(`${base}/api/queue`)).json();
  assert.equal(state.current.token, 2);
  assert.equal(state.appointments.find((a) => a.token === 1).status, "completed");

  // Invalid transition is refused.
  const again = await post(`/${first.appointment.id}/call`);
  assert.equal(again.status, 409);

  // The generated CRUD API is readable but not writable from outside.
  assert.equal((await fetch(`${base}/api/v1/appointments`)).status, 200);
  const blocked = await fetch(`${base}/api/v1/appointments/${first.appointment.id}`, { method: "DELETE" });
  assert.equal(blocked.status, 404);
});
