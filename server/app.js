// Entry point: one Node process serves the REST API, the WebSocket hub,
// the two interfaces (public/) and the KeshavSoft browser libraries.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { QueueError } from "./queue/rules.js";
import { crud, getState } from "./queue/service.js";
import { queueRoutes } from "./queue/routes.js";
import { createHub } from "./realtime/hub.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// serveStatic resolves `root` against the working directory, so make ours relative to it.
const fromCwd = (...parts) => path.relative(process.cwd(), path.join(projectRoot, ...parts)) || ".";

// Browser imports such as "dom-primitive-bindings" are mapped (see the import map
// in public/*.html) to /vendor/<name>/..., served straight from node_modules.
// Only these folders are exposed, never the whole node_modules.
const VENDOR = {
  "json-to-dom": "@keshavsoft/json-to-dom/src",
  "json-to-tag": "@keshavsoft/json-to-tag/src",
  "spec-to-dom": "spec-to-dom/src",
  "json-traversal": "json-traversal/src",
  "dom-primitive-bindings": "dom-primitive-bindings/src",
  "ws-primitive-bindings": "ws-primitive-bindings/src"
};

function ensureDataFile() {
  const file = path.join(projectRoot, "data", "appointments.json");
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "[]\n");
  }
}

export function createApp(publish) {
  const app = new Hono();

  app.route("/api/queue", queueRoutes(publish));

  // The generated CRUD API, exposed read-only for inspection
  // (writes must go through /api/queue so the rules are applied).
  app.get("/api/v1/appointments", (c) => crud.fetch(c.req.raw));
  app.get("/api/v1/appointments/:id", (c) => crud.fetch(c.req.raw));

  // Always revalidate static files, so an updated page is never mixed with a cached script or stylesheet.
  app.use("*", async (c, next) => {
    await next();
    if (!c.req.path.startsWith("/api/")) c.header("Cache-Control", "no-cache");
  });

  app.use("/vendor/*", serveStatic({
    root: fromCwd("node_modules"),
    rewriteRequestPath: (requestPath) => {
      const [, , name, ...rest] = requestPath.split("/");
      return VENDOR[name] ? `/${VENDOR[name]}/${rest.join("/")}` : "/__not-exposed__";
    }
  }));
  // Pages use relative imports (./index.js), so they need the trailing slash.
  app.get("/doctor", (c) => c.redirect("/doctor/"));
  app.get("/display", (c) => c.redirect("/display/"));
  app.use("/*", serveStatic({ root: fromCwd("public") }));

  app.notFound((c) => c.json({ error: "Not found" }, 404));
  app.onError((error, c) => {
    if (error instanceof QueueError) {
      return c.json({ error: error.message, errors: error.errors }, error.status);
    }
    console.error(error);
    return c.json({ error: "Something went wrong on the server." }, 500);
  });

  return app;
}

export function startServer(port = Number(process.env.PORT ?? 3000)) {
  ensureDataFile();
  let hub;
  const app = createApp((cause, announcement) => hub.broadcast(cause, announcement));
  const server = serve({ fetch: app.fetch, port, hostname: "0.0.0.0" });
  hub = createHub(server, getState);
  server.on("close", () => hub.close());
  return server;
}

// Start only when run directly (`npm start`), not when imported by the tests.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const server = startServer();
  server.on("listening", () => {
    const { port } = server.address();
    console.log(`QueuePulse running on http://localhost:${port}`);
    console.log(`  Doctor console   http://localhost:${port}/doctor/`);
    console.log(`  Waiting display  http://localhost:${port}/display/`);
  });
}
