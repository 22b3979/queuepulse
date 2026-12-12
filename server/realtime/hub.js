// WebSocket hub on /ws. Server -> browser only: the doctor console changes
// things over REST, and every screen receives the new state from here.
//
// Message shape follows KeshavSoft's CareCall convention, so the browser can
// route it with ws-primitive-bindings ({ "event": "message", "type": "state" }):
//   { type: "state", cause, current, upNext, recent, counts, displays, announcement, sentAt }
import { WebSocket, WebSocketServer } from "ws";

const HEARTBEAT_MS = 25_000; // keeps idle TV browsers and proxies from dropping the socket

export function createHub(server, getState) {
  const wss = new WebSocketServer({ server, path: "/ws" });

  const displayCount = () =>
    [...wss.clients].filter((client) => client.role === "display").length;

  async function stateMessage(cause, announcement = null) {
    const { appointments, ...snapshot } = await getState(); // screens don't need the full list
    return JSON.stringify({
      type: "state",
      cause,
      ...snapshot,
      displays: displayCount(),
      announcement,
      sentAt: new Date().toISOString()
    });
  }

  // Never throws: a failed broadcast is logged, it must not crash the server
  // or fail the REST request that triggered it.
  async function broadcast(cause, announcement) {
    try {
      const message = await stateMessage(cause, announcement);
      for (const client of wss.clients) {
        if (client.readyState === WebSocket.OPEN) client.send(message);
      }
    } catch (error) {
      console.error(`broadcast (${cause}) failed:`, error);
    }
  }

  wss.on("connection", async (socket, request) => {
    const role = new URL(request.url, "http://localhost").searchParams.get("role");
    socket.role = role === "display" ? "display" : "console";
    socket.isAlive = true;
    socket.on("pong", () => { socket.isAlive = true; });
    socket.on("error", (error) => console.error("socket error:", error.message));

    if (socket.role === "display") {
      socket.on("close", () => broadcast("display-left"));
      await broadcast("display-joined"); // every screen (this one too) gets state + new display count
    } else {
      // Recovery: a new or refreshed console gets the current state right away.
      try {
        socket.send(await stateMessage("connect"));
      } catch (error) {
        console.error("initial state failed:", error);
      }
    }
  });

  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.isAlive) { socket.terminate(); continue; }
      socket.isAlive = false;
      socket.ping();
    }
  }, HEARTBEAT_MS);

  wss.on("close", () => clearInterval(heartbeat));

  return { broadcast, close: () => wss.close() };
}
