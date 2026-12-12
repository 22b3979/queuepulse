// Opens the /ws socket and wires it with KeshavSoft's ws-primitive-bindings:
// bindings.json says which message type goes to which action, bindWs() does the routing.
// The library binds one socket; reconnecting (with backoff) is added here.
import { bindWs } from "ws-primitive-bindings";

export function connectLive({ role, bindings, actions }) {
  let attempt = 0;

  const open = () => {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(`${protocol}//${location.host}/ws?role=${role}`);

    bindWs(socket, bindings, actions);

    socket.addEventListener("open", () => { attempt = 0; });
    socket.addEventListener("close", () => {
      const delay = Math.min(1000 * 2 ** attempt, 10_000); // 1s, 2s, 4s ... max 10s
      attempt += 1;
      setTimeout(open, delay);
    });
  };

  open();
}

export function setStatus(element, live, text) {
  element.classList.toggle("is-live", live);
  element.textContent = text;
}
