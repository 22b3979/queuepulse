// DOM actions, wired by dom-primitive-bindings from bindings.json.
// Signature (v7): (event, matchedElement). Buttons carry the id in data-id.
import { api } from "../shared/api.js";
import { tokenLabel } from "../shared/format.js";
import { ui, refresh, render, findRow, showSlip, toast, showFieldErrors, startEdit, resetForm } from "./screen.js";

// Runs one REST call, then refreshes. The WebSocket broadcast refreshes too;
// refreshing here as well keeps this console correct even if the socket is down.
async function run(request, successMessage) {
  try {
    const result = await request();
    if (successMessage) toast(successMessage(result));
    await refresh();
    return result;
  } catch (error) {
    toast(error.message, true);
    return null;
  }
}

const label = (result) => `token ${tokenLabel(result.appointment.token)}`;

export const actions = {
  submitPatient: async (event, form) => {
    event.preventDefault();
    const body = { name: form.elements.name.value, mobile: form.elements.mobile.value };
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    try {
      if (ui.editingId) {
        const result = await api(`/${ui.editingId}`, { method: "PATCH", body });
        toast(`Saved ${label(result)}`);
      } else {
        const result = await api("", { method: "POST", body });
        showSlip(result.appointment);
        toast(`Registered ${result.appointment.name} as ${label(result)}`);
      }
      resetForm();
      await refresh();
    } catch (error) {
      showFieldErrors(error.fields);
      toast(error.message, true);
    } finally {
      button.disabled = false;
    }
  },

  cancelEdit: () => resetForm(),

  callNext: () => run(() => api("/next", { method: "POST" }), (r) => `Calling ${label(r)}: ${r.appointment.name}`),

  callPatient: (event, button) =>
    run(() => api(`/${button.dataset.id}/call`, { method: "POST" }), (r) => `Calling ${label(r)}: ${r.appointment.name}`),

  recallPatient: (event, button) =>
    run(() => api(`/${button.dataset.id}/recall`, { method: "POST" }), (r) => `Announced ${label(r)} again`),

  completePatient: (event, button) =>
    run(() => api(`/${button.dataset.id}/complete`, { method: "POST" }), (r) => `Completed ${label(r)}`),

  editPatient: (event, button) => {
    const row = findRow(button.dataset.id);
    if (row) startEdit(row);
  },

  removePatient: (event, button) => {
    const row = findRow(button.dataset.id);
    if (!row || !confirm(`Remove token ${tokenLabel(row.token)} (${row.name}) from today's queue?`)) return;
    if (ui.editingId === row.id) resetForm();
    return run(() => api(`/${row.id}`, { method: "DELETE" }), (r) => `Removed ${label(r)}`);
  },

  setFilter: (event, tab) => {
    ui.filter = tab.dataset.filter;
    render();
  },

  search: (event, input) => {
    ui.query = input.value;
    render();
  }
};

export default actions;
