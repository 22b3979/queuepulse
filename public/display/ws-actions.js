// WebSocket actions for the display, wired by ws-primitive-bindings.
import jsonToDom from "@keshavsoft/json-to-dom";
import { setStatus } from "../shared/live.js";
import { tokenLabel } from "../shared/format.js";
import { nowServing, tokenList, ticker } from "./views.js";
import { announce } from "./sound.js";

const privacy = new URLSearchParams(location.search).get("privacy") === "on";
let latest = null;            // last state message, re-rendered every 30 s for "called 3 min ago"
let lastAnnouncementAt = null;

export function render() {
  if (!latest) return;
  jsonToDom({ jsonSpec: nowServing(latest.current, { privacy }), targetHtmlId: "now" });
  jsonToDom({ jsonSpec: tokenList(latest.upNext, "No one waiting", { privacy }), targetHtmlId: "up-next" });
  jsonToDom({ jsonSpec: tokenList(latest.recent.slice(0, 3), "No earlier calls yet", { privacy, showStatus: true }), targetHtmlId: "recent" });
  jsonToDom({ jsonSpec: ticker(latest), targetHtmlId: "ticker" });
}

function flash(token) {
  const now = document.getElementById("now");
  now.classList.remove("is-flashing");
  void now.offsetWidth; // restart the CSS animation
  now.classList.add("is-flashing");
  document.title = `▶ ${tokenLabel(token)} · QueuePulse Display`;
}

export const wsActions = {
  onConnected: () => {
    document.body.classList.remove("is-offline");
    setStatus(document.getElementById("live-status"), true, "Live");
  },

  onState: (payload) => {
    latest = payload;
    render();

    // Only "call" and "recall" carry an announcement. A refresh or reconnect
    // gets a plain snapshot without one, so it never replays the sound.
    const call = payload.announcement;
    if (call && call.at !== lastAnnouncementAt) {
      lastAnnouncementAt = call.at;
      flash(call.token);
      announce({ token: call.token, name: privacy ? call.name.split(" ")[0] : call.name });
    }
  },

  onDisconnected: () => {
    document.body.classList.add("is-offline");
    setStatus(document.getElementById("live-status"), false, "Reconnecting…");
  }
};

setInterval(render, 30_000);

export default wsActions;
