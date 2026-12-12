// Display UI as JSON specs, rendered by @keshavsoft/json-to-dom.
import { tokenLabel, minutesAgo, shortName } from "../shared/format.js";

const el = (tagName, props = {}, children) => ({ tagName, ...props, ...(children ? { children } : {}) });

const STATUS_TEXT = {
  called: "Please proceed to the doctor",
  completed: "Consultation completed"
};

export function nowServing(current, { privacy }) {
  if (!current) {
    return el("div", { classList: "qp-now-empty" }, [
      el("span", { classList: "qp-now-label", textContent: "Now serving" }),
      el("strong", { classList: "qp-now-token", textContent: "—" }),
      el("p", { classList: "qp-now-name", textContent: "The doctor will call the first token shortly" })
    ]);
  }
  return el("div", { classList: `qp-now-card is-${current.status}` }, [
    el("span", { classList: "qp-now-label", textContent: "Now serving" }),
    el("strong", { classList: "qp-now-token", textContent: tokenLabel(current.token), attributes: { "aria-label": `Token ${current.token}` } }),
    el("p", { classList: "qp-now-name", textContent: privacy ? shortName(current.name) : current.name }),
    el("div", { classList: "qp-now-meta" }, [
      el("span", { classList: `qp-now-status is-${current.status}`, textContent: current.status }),
      el("span", { textContent: STATUS_TEXT[current.status] }),
      el("span", { classList: "qp-now-since", textContent: `called ${minutesAgo(current.calledAt)}` })
    ])
  ]);
}

export function tokenList(rows, emptyText, { privacy, showStatus = false }) {
  if (!rows.length) return el("p", { classList: "qp-list-empty", textContent: emptyText });
  return el("ol", { classList: "qp-list" }, rows.map((row) => el("li", {}, [
    el("strong", { textContent: tokenLabel(row.token) }),
    el("span", { textContent: privacy ? shortName(row.name) : row.name }),
    ...(showStatus ? [el("small", { classList: `is-${row.status}`, textContent: row.status })] : [])
  ])));
}

// Patient-facing only: how many are still waiting helps people plan.
// Clinic metrics (completed count, average wait) stay on the doctor console.
export function ticker({ counts }) {
  const waiting = counts.waiting === 1 ? "1 patient waiting" : `${counts.waiting} patients waiting`;
  return el("p", { textContent: `${waiting}  •  Please keep your token number ready` });
}
