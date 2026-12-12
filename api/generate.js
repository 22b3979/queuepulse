// Generates the appointments CRUD API from api/input/api.json using
// KeshavSoft's json-api-builder-create-endpoints (stage 06 of json-api-builder).
//
// Output (do not hand-edit, re-run `npm run generate` instead):
//   server/api/v1/appointments/end-points.js      Hono router
//   server/api/v1/appointments/handlers/*.js      list, create, read, update, delete
//   data/appointments.json                        reset to the seed in api/input/data
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createEndpoints } from "json-api-builder-create-endpoints";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const result = createEndpoints({
  clientRoot: path.join(projectRoot, "api"), // reads api/input/api.json
  outputRoot: projectRoot                    // writes server/api/... and data/...
});

for (const file of result.generated) {
  console.log("generated", path.relative(projectRoot, file));
}
