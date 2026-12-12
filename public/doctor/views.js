// Pure functions: data in, JSON UI spec out. @keshavsoft/json-to-dom turns
// these specs into DOM (see screen.js). Spec keys: tagName, textContent,
// classList, attributes, children.
import { tokenLabel, timeOf, prettyMobile } from "../shared/format.js";

const el = (tagName, props = {}, children) => ({ tagName, ...props, ...(children ? { children } : {}) });

const BUTTONS = {
  waiting: [["call", "Call", "qp-btn"], ["edit", "Edit", "qp-btn-ghost"], ["remove", "Remove", "qp-btn-danger"]],
  called: [["recall", "Recall", "qp-btn-ghost"], ["complete", "Complete", "qp-btn"], ["edit", "Edit", "qp-btn-ghost"]],
  completed: []
};

function actionButtons(row) {
  const buttons = BUTTONS[row.status].map(([act, label, style]) => el("button", {
    classList: `qp-btn qp-btn-sm ${style}`,
    textContent: label,
    attributes: { type: "button", "data-act": act, "data-id": row.id, "aria-label": `${label} token ${tokenLabel(row.token)}` }
  }));
  return buttons.length ? buttons : [el("span", { classList: "qp-muted", textContent: `done ${timeOf(row.completedAt)}` })];
}

function rowSpec(row) {
  return el("tr", { classList: row.status === "called" ? "is-called" : "" }, [
    el("td", { classList: "qp-token-cell", textContent: tokenLabel(row.token) }),
    el("td", { textContent: row.name }),
    el("td", { classList: "qp-nowrap", textContent: prettyMobile(row.mobile) }),
    el("td", { textContent: timeOf(row.createdAt) }),
    el("td", {}, [el("span", { classList: `qp-badge qp-badge-${row.status}`, textContent: row.status })]),
    el("td", { classList: "qp-actions" }, actionButtons(row))
  ]);
}

export function appointmentsTable(rows, emptyText) {
  const head = ["Token", "Patient", "Mobile", "Registered", "Status", "Actions"];
  return el("table", { classList: "qp-table" }, [
    el("thead", {}, [el("tr", {}, head.map((text) => el("th", { textContent: text, attributes: { scope: "col" } })))]),
    el("tbody", {}, rows.length
      ? rows.map(rowSpec)
      : [el("tr", {}, [el("td", { classList: "qp-empty", textContent: emptyText, attributes: { colspan: "6" } })])])
  ]);
}

export function statCards(state) {
  const { counts, current, avgWaitMin } = state;
  const card = (label, value, hint, tone) => el("div", { classList: `qp-card qp-stat qp-stat-${tone}` }, [
    el("span", { classList: "qp-stat-label", textContent: label }),
    el("strong", { classList: "qp-stat-value", textContent: value }),
    el("span", { classList: "qp-stat-hint", textContent: hint })
  ]);
  return el("div", { classList: "qp-stats" }, [
    card("Now serving", current ? tokenLabel(current.token) : "—", current ? `${current.name} · ${current.status}` : "Nobody called yet", "teal"),
    card("Waiting", String(counts.waiting), counts.waiting === 1 ? "patient in queue" : "patients in queue", "amber"),
    card("Completed", String(counts.completed), `of ${counts.total} registered today`, "green"),
    card("Average wait", avgWaitMin === null ? "—" : `${avgWaitMin} min`, "registration to call", "violet")
  ]);
}

export function filterTabs(counts, active) {
  const tabs = [["all", "All", counts.total], ["waiting", "Waiting", counts.waiting], ["called", "Called", counts.called], ["completed", "Completed", counts.completed]];
  return el("div", { classList: "qp-tabs", attributes: { role: "tablist" } }, tabs.map(([key, label, count]) => el("button", {
    classList: `qp-tab${key === active ? " is-active" : ""}`,
    attributes: { type: "button", role: "tab", "data-filter": key, "aria-selected": String(key === active) }
  }, [
    el("span", { textContent: label }),
    el("span", { classList: "qp-tab-count", textContent: String(count) })
  ])));
}

export function tokenSlip(appointment) {
  return el("div", { classList: "qp-slip" }, [
    el("span", { classList: "qp-slip-label", textContent: "Token issued" }),
    el("strong", { classList: "qp-slip-token", textContent: tokenLabel(appointment.token) }),
    el("span", { textContent: `${appointment.name} · ${timeOf(appointment.createdAt)}` })
  ]);
}
