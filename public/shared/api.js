// Small fetch wrapper for /api/queue. Throws an Error carrying the server's
// message and per-field errors, so forms can highlight the right input.
export async function api(path = "", { method = "GET", body } = {}) {
  const res = await fetch(`/api/queue${path}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error ?? `Request failed (${res.status})`);
    error.fields = data.errors ?? {};
    throw error;
  }
  return data;
}
