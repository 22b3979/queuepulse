// Waiting-room display wiring (bindings.json + actions.js + index.js, twice:
// once for DOM events, once for WebSocket messages).
import { bindEvents } from "dom-primitive-bindings";
import bindings from "./bindings.json" with { type: "json" };
import actions, { paintSoundButton } from "./actions.js";
import wsBindings from "./ws-bindings.json" with { type: "json" };
import wsActions from "./ws-actions.js";
import { connectLive } from "../shared/live.js";

bindEvents("display-app", bindings, actions);
paintSoundButton();

// role=display lets the server count screens and show the number on the doctor console.
connectLive({ role: "display", bindings: wsBindings, actions: wsActions });

const clock = document.getElementById("clock");
const tick = () => {
  clock.textContent = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
};
tick();
setInterval(tick, 10_000);
