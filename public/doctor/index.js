// Doctor console wiring (KeshavSoft 3-file standard: bindings.json + actions.js + index.js).
import { bindEvents } from "dom-primitive-bindings";
import bindings from "./bindings.json" with { type: "json" };
import actions from "./actions.js";
import wsBindings from "./ws-bindings.json" with { type: "json" };
import wsActions from "./ws-actions.js";
import { connectLive } from "../shared/live.js";
import { refresh, toast } from "./screen.js";

// One delegated listener per event type on #doctor-app handles every button,
// including table rows that are re-rendered later.
bindEvents("doctor-app", bindings, actions);

connectLive({ role: "console", bindings: wsBindings, actions: wsActions });

refresh().catch(() => toast("Could not load appointments. Is the server running?", true));
