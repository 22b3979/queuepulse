// Doctor console state and rendering. Data always comes from GET /api/queue;
// the DOM is produced by @keshavsoft/json-to-dom from the specs in views.js.
import jsonToDom from "@keshavsoft/json-to-dom";
import { api } from "../shared/api.js";
import { appointmentsTable, statCards, filterTabs, tokenSlip } from "./views.js";
import { tokenLabel } from "../shared/format.js";

export const ui = { state: null, filter: "all", query: "", editingId: null };

const $ = (id) => document.getElementById(id);

export async function refresh() {
  ui.state = await api();
  render();
}

function visibleRows() {
  const query = ui.query.trim().toLowerCase();
  return ui.state.appointments.filter((row) =>
    (ui.filter === "all" || row.status === ui.filter) &&
    (!query || row.name.toLowerCase().includes(query) || row.mobile.includes(query) || tokenLabel(row.token).includes(query))
  );
}

export function render() {
  if (!ui.state) return;
  const empty = ui.state.counts.total === 0
    ? "No appointments yet today. Register the first patient on the left."
    : "No appointments match this filter.";

  // A single spec object replaces the target's content, so each call is a full re-render.
  jsonToDom({ jsonSpec: statCards(ui.state), targetHtmlId: "stats" });
  jsonToDom({ jsonSpec: filterTabs(ui.state.counts, ui.filter), targetHtmlId: "tabs" });
  jsonToDom({ jsonSpec: appointmentsTable(visibleRows(), empty), targetHtmlId: "appointments" });
  $("call-next").disabled = ui.state.counts.waiting === 0;
}

export const findRow = (id) => ui.state?.appointments.find((row) => row.id === id);

export function showSlip(appointment) {
  jsonToDom({ jsonSpec: tokenSlip(appointment), targetHtmlId: "slip" });
}

export function toast(message, isError = false) {
  const box = document.createElement("div");
  box.className = `qp-toast${isError ? " is-error" : ""}`;
  box.textContent = message;
  $("toasts").append(box);
  setTimeout(() => box.remove(), 4000);
}

// ---- registration / edit form ----

export function showFieldErrors(fields = {}) {
  for (const name of ["name", "mobile"]) {
    const input = $(`patient-${name}`);
    const message = fields[name] ?? "";
    input.setAttribute("aria-invalid", String(Boolean(message)));
    document.querySelector(`[data-error-for="${name}"]`).textContent = message;
  }
}

export function startEdit(row) {
  ui.editingId = row.id;
  $("patient-name").value = row.name;
  $("patient-mobile").value = row.mobile;
  $("form-title").textContent = `Edit token ${tokenLabel(row.token)}`;
  $("form-submit").textContent = "Save changes";
  $("cancel-edit").classList.remove("qp-hidden");
  showFieldErrors();
  $("patient-name").focus();
}

export function resetForm() {
  ui.editingId = null;
  $("patient-form").reset();
  $("form-title").textContent = "Register patient";
  $("form-submit").textContent = "Register & issue token";
  $("cancel-edit").classList.add("qp-hidden");
  showFieldErrors();
}
