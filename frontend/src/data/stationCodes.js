import stationsGeoJson from './stations.json';

// Build an O(1) lookup map from all ~7,000+ Indian Railways stations
const STATION_MAP = new Map();

if (Array.isArray(stationsGeoJson?.features)) {
  for (const feature of stationsGeoJson.features) {
    const code = String(feature?.properties?.code || '').trim().toUpperCase();
    const name = String(feature?.properties?.name || '').trim();
    if (code && name && !STATION_MAP.has(code)) {
      STATION_MAP.set(code, name);
    }
  }
}

export function lookupStationName(code) {
  if (!code) return '';
  return STATION_MAP.get(String(code).trim().toUpperCase()) || '';
}

export function getTotalStationsCount() {
  return STATION_MAP.size;
}