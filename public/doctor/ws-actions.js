// WebSocket actions, wired by ws-primitive-bindings from ws-bindings.json.
// Signatures: open/close -> (event, socket); message -> (payload, event, socket).
import { setStatus } from "../shared/live.js";
import { refresh } from "./screen.js";

const status = () => document.getElementById("live-status");

export const wsActions = {
  onConnected: () => setStatus(status(), true, "Live"),

  // The broadcast says *that* something changed; the full list is re-read over REST.
  onState: (payload) => {
    const screens = payload.displays;
    document.getElementById("display-count").textContent =
      `${screens} display${screens === 1 ? "" : "s"} listening`;
    refresh();
  },

  onDisconnected: () => setStatus(status(), false, "Reconnecting…")
};

export default wsActions;
