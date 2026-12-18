const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function handleResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function checkBackendHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return handleResponse(res);
}

export async function getJourneys() {
  const res = await fetch(`${API_BASE}/journeys`);
  return handleResponse(res);
}

export async function createJourney(payload) {
  const res = await fetch(`${API_BASE}/journeys`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function simulateDelay(id, payload) {
  const res = await fetch(`${API_BASE}/journeys/${id}/simulate`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function deleteJourney(id) {
  const res = await fetch(`${API_BASE}/journeys/${id}`, {
    method: 'DELETE',
  });
  return handleResponse(res);
}