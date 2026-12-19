const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  return data;
}

export async function checkBackendHealth() {
  return request('/health');
}

export async function getJourneys() {
  return request('/journeys');
}

export async function createJourney(payload) {
  return request('/journeys', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function simulateDelay(id, payload) {
  return request(`/journeys/${encodeURIComponent(id)}/simulate`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteJourney(id) {
  return request(`/journeys/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function getStationWeather(stationCode) {
  return request(`/weather/${encodeURIComponent(stationCode)}`);
}

export async function getWeatherByCoords(lat, lon) {
  return request(
    `/weather/coords?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`
  );
}

export async function getLiveTrainStatus(trainNumber, startDay = 0) {
  return request(
    `/trains/${encodeURIComponent(trainNumber)}/status?startDay=${encodeURIComponent(startDay)}`
  );
}

export async function askFogAssistant(payload) {
  return request('/assistant/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}