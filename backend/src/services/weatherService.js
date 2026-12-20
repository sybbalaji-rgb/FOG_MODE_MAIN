// Fast lookup cache for common Indian Railways station codes
const STATION_COORDS = {
  NDLS: { name: 'New Delhi', lat: 28.6419, lon: 77.2194 },
  PNBE: { name: 'Patna Junction', lat: 25.6039, lon: 85.1376 },
  CDG: { name: 'Chandigarh', lat: 30.7016, lon: 76.8213 },
  MAS: { name: 'MGR Chennai Central', lat: 13.0827, lon: 80.2757 },
  CBE: { name: 'Coimbatore Junction', lat: 10.9968, lon: 76.9669 },
  SBC: { name: 'KSR Bengaluru', lat: 12.9781, lon: 77.5696 },
  HWH: { name: 'Howrah Junction', lat: 22.5839, lon: 88.3426 },
  CSMT: { name: 'Mumbai CSMT', lat: 18.9398, lon: 72.8355 },
  CNB: { name: 'Kanpur Central', lat: 26.454, lon: 80.3506 },
  LKO: { name: 'Lucknow Charbagh', lat: 26.8318, lon: 80.9191 },
  ALD: { name: 'Prayagraj Junction', lat: 25.4448, lon: 81.8295 },
  PRYJ: { name: 'Prayagraj Junction', lat: 25.4448, lon: 81.8295 },
  DDU: { name: 'Pt. DD Upadhyaya Jn', lat: 25.2818, lon: 83.1194 },
  ADI: { name: 'Ahmedabad Junction', lat: 23.0265, lon: 72.6009 },
  JP: { name: 'Jaipur Junction', lat: 26.9196, lon: 75.7878 },
  HYB: { name: 'Hyderabad Deccan', lat: 17.3921, lon: 78.4682 },
  SC: { name: 'Secunderabad Junction', lat: 17.4335, lon: 78.5016 },
};

function computeFogLevel(visibilityMeters) {
  if (visibilityMeters < 200) {
    return { level: 'DENSE', label: 'Dense Fog', multiplier: 1.65 };
  }
  if (visibilityMeters < 500) {
    return { level: 'MODERATE', label: 'Moderate Fog', multiplier: 1.35 };
  }
  if (visibilityMeters < 1000) {
    return { level: 'LIGHT', label: 'Light Fog', multiplier: 1.15 };
  }
  return { level: 'CLEAR', label: 'Clear', multiplier: 1.0 };
}

async function fetchWeatherByCoords(lat, lon, label = 'Current Location', code = 'GPS') {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,visibility,weather_code` +
    `&timezone=Asia%2FKolkata`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Open-Meteo API failed with status ${response.status}`);
  }

  const data = await response.json();
  const current = data.current || {};
  const visibilityMeters =
    typeof current.visibility === 'number' ? current.visibility : 10000;
  const fog = computeFogLevel(visibilityMeters);

  return {
    stationCode: code,
    stationName: label,
    coordinates: { lat: Number(lat), lon: Number(lon) },
    temperatureC: current.temperature_2m ?? null,
    humidityPercent: current.relative_humidity_2m ?? null,
    visibilityMeters,
    weatherCode: current.weather_code ?? null,
    fog,
    observedAt: current.time || new Date().toISOString(),
    source: 'open-meteo',
  };
}

async function resolveCoordinates(stationOrCity) {
  const raw = String(stationOrCity || '').trim();
  const code = raw.toUpperCase();

  if (STATION_COORDS[code]) {
    return STATION_COORDS[code];
  }

  const geoUrl =
    `https://geocoding-api.open-meteo.com/v1/search` +
    `?name=${encodeURIComponent(raw)}&count=1&language=en&format=json&countryCode=IN`;

  const geoRes = await fetch(geoUrl);
  if (geoRes.ok) {
    const geoData = await geoRes.json();
    const match = geoData.results && geoData.results[0];
    if (match) {
      const resolved = {
        name: `${match.name}${match.admin1 ? ', ' + match.admin1 : ''}`,
        lat: match.latitude,
        lon: match.longitude,
      };
      STATION_COORDS[code] = resolved;
      return resolved;
    }
  }

  throw new Error(`Could not find coordinates for "${raw}". Try a city/town name like Madurai, Erode, or Coimbatore.`);
}

async function getStationWeather(stationCode) {
  const code = String(stationCode || 'NDLS').trim().toUpperCase();
  const station = await resolveCoordinates(stationCode || 'NDLS');
  return fetchWeatherByCoords(station.lat, station.lon, station.name, code);
}

module.exports = { getStationWeather, fetchWeatherByCoords };