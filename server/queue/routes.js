// REST endpoints the doctor console uses. Each mutation returns its result to
// the caller and then pushes a fresh state to every screen over WebSocket.
import { Hono } from "hono";
import { QueueError } from "./rules.js";
import * as queue from "./service.js";

async function readJson(c) {
  try {
    return await c.req.json();
  } catch {
    throw new QueueError(400, "Request body must be JSON.");
  }
}

export function queueRoutes(publish) {
  const routes = new Hono();

  // Run an action, broadcast what changed, answer the HTTP request.
  // (publish never throws, see realtime/hub.js)
  const act = (c, action, status = 200) => action
    .then(async (result) => {
      await publish(result.cause, result.announcement);
      return c.json(result, status);
    });

  routes.get("/", async (c) => c.json(await queue.getState()));
  routes.post("/", async (c) => act(c, queue.register(await readJson(c)), 201));
  routes.post("/next", (c) => act(c, queue.callNext()));
  routes.post("/:id/call", (c) => act(c, queue.callPatient(c.req.param("id"))));
  routes.post("/:id/recall", (c) => act(c, queue.recall(c.req.param("id"))));
  routes.post("/:id/complete", (c) => act(c, queue.complete(c.req.param("id"))));
  routes.patch("/:id", async (c) => act(c, queue.editPatient(c.req.param("id"), await readJson(c))));
  routes.delete("/:id", (c) => act(c, queue.removePatient(c.req.param("id"))));

  return routes;
}
