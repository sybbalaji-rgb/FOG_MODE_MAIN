const fs = require('fs');
const path = require('path');

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const trainCache = new Map();

let localTrainsMap = null;
let localSchedulesMap = null;
let localStationCoordsMap = null;

// Haversine formula to calculate straight-line distance (km) between two GPS points
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function loadLocalDatasets() {
  if (localTrainsMap && localSchedulesMap && localStationCoordsMap) return;

  localTrainsMap = new Map();
  localSchedulesMap = new Map();
  localStationCoordsMap = new Map();

  const backendDataDir = path.join(__dirname, '..', 'data');
  const trainsPath = path.join(backendDataDir, 'trains.json');
  const schedulesPath = path.join(backendDataDir, 'schedules.json');
  const stationsPath = path.join(
    __dirname,
    '..',
    '..',
    '..',
    'frontend',
    'src',
    'data',
    'stations.json'
  );

  try {
    // 1. Load station coordinates from frontend/src/data/stations.json
    if (fs.existsSync(stationsPath)) {
      const stationsRaw = JSON.parse(fs.readFileSync(stationsPath, 'utf-8'));
      const features = Array.isArray(stationsRaw?.features) ? stationsRaw.features : [];
      for (const f of features) {
        const code = String(f?.properties?.code || '').trim().toUpperCase();
        const coords = f?.geometry?.coordinates;
        if (code && Array.isArray(coords) && coords.length >= 2) {
          localStationCoordsMap.set(code, { lon: Number(coords[0]), lat: Number(coords[1]) });
        }
      }
    }

    // 2. Load train metadata (including official total distance)
    if (fs.existsSync(trainsPath)) {
      const trainsRaw = JSON.parse(fs.readFileSync(trainsPath, 'utf-8'));
      const features = Array.isArray(trainsRaw?.features) ? trainsRaw.features : [];
      for (const f of features) {
        const p = f.properties || {};
        const num = String(p.number || '').trim();
        if (num) {
          localTrainsMap.set(num, {
            trainNumber: num,
            trainName: p.name || `Train ${num}`,
            fromCode: p.from_station_code || '',
            fromName: p.from_station_name || '',
            toCode: p.to_station_code || '',
            toName: p.to_station_name || '',
            distance: Number(p.distance || 0),
          });
        }
      }
    }

    // 3. Load schedules & compute cumulative distance scaled to official total distance
    if (fs.existsSync(schedulesPath)) {
      const schedulesRaw = JSON.parse(fs.readFileSync(schedulesPath, 'utf-8'));
      const list = Array.isArray(schedulesRaw) ? schedulesRaw : [];
      for (const row of list) {
        const num = String(row.train_number || '').trim();
        if (!num) continue;
        if (!localSchedulesMap.has(num)) {
          localSchedulesMap.set(num, []);
        }
        localSchedulesMap.get(num).push({
          code: String(row.station_code || '').trim().toUpperCase(),
          name: String(row.station_name || row.station_code || '').trim(),
          arrival: row.arrival && row.arrival !== 'None' ? row.arrival : '--:--',
          departure: row.departure && row.departure !== 'None' ? row.departure : '--:--',
          time: row.arrival && row.arrival !== 'None' ? row.arrival : row.departure || '--:--',
          day: Number(row.day || 1),
          km: Number(row.distance || 0),
          delay: 0,
          platform: null,
          state: 'upcoming',
        });
      }

      // Scale Haversine cumulative distance to match official total distance when missing
      for (const [trainNum, stops] of localSchedulesMap.entries()) {
        const hasDistance = stops.some((s) => s.km > 0);
        if (!hasDistance && stops.length > 1) {
          let runningKm = 0;
          let prevCoords = null;
          for (const stop of stops) {
            const coords = localStationCoordsMap.get(stop.code);
            if (prevCoords && coords) {
              runningKm += haversineKm(prevCoords.lat, prevCoords.lon, coords.lat, coords.lon);
            }
            stop._rawKm = runningKm;
            if (coords) prevCoords = coords;
          }

          const officialTotal = localTrainsMap.get(trainNum)?.distance || 0;
          const scaleFactor =
            officialTotal > 0 && runningKm > 0 ? officialTotal / runningKm : 1.18;

          for (const stop of stops) {
            stop.km = Math.round((stop._rawKm || 0) * scaleFactor);
            delete stop._rawKm;
          }
        }
      }
    }

    console.log(
      `[trainService] Loaded ${localTrainsMap.size} trains, ${localSchedulesMap.size} schedules, ${localStationCoordsMap.size} station coords.`
    );
  } catch (err) {
    console.warn('[trainService] Could not load local datasets:', err.message);
  }
}

function estimateDuration(startTime, endTime) {
  if (!startTime || !endTime || startTime === '--:--' || endTime === '--:--') {
    return null;
  }
  const [sh, sm] = String(startTime).split(':').map(Number);
  const [eh, em] = String(endTime).split(':').map(Number);
  if (Number.isNaN(sh) || Number.isNaN(sm) || Number.isNaN(eh) || Number.isNaN(em)) {
    return null;
  }
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff <= 0) diff += 24 * 60;
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  return `${hrs}h ${mins}m`;
}

function buildScheduleResponse(num, day, note = null) {
  loadLocalDatasets();
  const meta = localTrainsMap.get(num);
  const stops = localSchedulesMap.get(num) || [];

  if (!meta && stops.length === 0) {
    return null;
  }

  const originStop = stops[0];
  const destStop = stops[stops.length - 1];

  return {
    trainNumber: num,
    startDay: day,
    trainName: meta?.trainName || `Train ${num}`,
    originStation: originStop
      ? `${originStop.name} (${originStop.code})`
      : meta?.fromName
      ? `${meta.fromName} (${meta.fromCode})`
      : null,
    originTime: originStop?.departure || originStop?.time || '--:--',
    destinationStation: destStop
      ? `${destStop.name} (${destStop.code})`
      : meta?.toName
      ? `${meta.toName} (${meta.toCode})`
      : null,
    destinationTime: destStop?.arrival || destStop?.time || '--:--',
    totalDistanceKm: destStop?.km || meta?.distance || 0,
    estimatedDuration: estimateDuration(
      originStop?.departure || originStop?.time,
      destStop?.arrival || destStop?.time
    ),
    currentStation: null,
    delayMinutes: 0,
    stops,
    source: 'offline-schedule',
    note,
    updatedAt: new Date().toISOString(),
  };
}

async function getLiveTrainStatus(trainNumber, startDay = 0) {
  const num = String(trainNumber || '').trim();
  if (!num) {
    throw new Error('Train number is required');
  }

  const day = Math.max(0, Math.min(4, Number(startDay) || 0));
  const cacheKey = `${num}_day${day}`;

  // 1. Return 10-min cached live data if available
  const cached = trainCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) {
    return { ...cached.data, fromCache: true };
  }

  // 2. Try live RapidAPI if key exists
  const rapidApiKey = process.env.RAPIDAPI_KEY;
  const rapidApiHost = process.env.RAPIDAPI_HOST || 'irctc1.p.rapidapi.com';

  if (rapidApiKey) {
    try {
      const url = `https://${rapidApiHost}/api/v1/liveTrainStatus?trainNo=${encodeURIComponent(
        num
      )}&startDay=${encodeURIComponent(day)}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'X-RapidAPI-Key': rapidApiKey,
          'X-RapidAPI-Host': rapidApiHost,
        },
      });

      if (response.ok) {
        const payload = await response.json();
        const data = payload.data || payload;

        const rawStops = [
          ...(Array.isArray(data.previous_stations)
            ? data.previous_stations.map((s) => ({ ...s, _state: 'passed' }))
            : []),
          ...(data.current_station_name
            ? [
                {
                  station_code: data.current_station_code || 'CUR',
                  station_name: data.current_station_name,
                  distance_from_source: data.distance_from_source ?? 0,
                  sta: data.cur_stn_sta || '--:--',
                  eta: data.cur_stn_eta || '--:--',
                  platform_number: data.platform_number || null,
                  delay: data.delay ?? 0,
                  _state: 'current',
                },
              ]
            : []),
          ...(Array.isArray(data.upcoming_stations)
            ? data.upcoming_stations.map((s) => ({ ...s, _state: 'upcoming' }))
            : []),
        ];

        if (rawStops.length > 0) {
          const stops = rawStops
            .filter((s) => s && (s.station_code || s.code || s.station_name || s.name))
            .map((s) => ({
              code: String(s.station_code || s.code || 'STN').trim(),
              name: String(s.station_name || s.name || s.station_code || 'Station')
                .replace(/'$/g, '')
                .trim(),
              km: Number(s.distance_from_source ?? s.km ?? 0),
              time: s.eta || s.sta || s.time || '--:--',
              platform: s.platform_number || s.platform || null,
              delay: Number(s.delay ?? 0),
              state: s._state || 'upcoming',
            }));

          const originStop = stops[0];
          const destStop = stops[stops.length - 1];

          const result = {
            trainNumber: num,
            startDay: day,
            trainName: data.train_name || `Train ${num}`,
            originStation: originStop ? `${originStop.name} (${originStop.code})` : null,
            originTime: originStop?.time || '--:--',
            destinationStation: destStop ? `${destStop.name} (${destStop.code})` : null,
            destinationTime: destStop?.time || '--:--',
            totalDistanceKm: destStop?.km || 0,
            estimatedDuration: estimateDuration(originStop?.time, destStop?.time),
            currentStation: data.current_station_name
              ? String(data.current_station_name).replace(/'$/g, '').trim()
              : null,
            delayMinutes: Number(data.delay ?? 0),
            stops,
            source: 'rapidapi-live',
            updatedAt: new Date().toISOString(),
          };

          trainCache.set(cacheKey, { data: result, savedAt: Date.now() });
          return result;
        }
      }
    } catch (err) {
      console.warn(`[trainService] Live API error for ${num}:`, err.message);
    }
  }

  // 3. Offline Real Schedule Fallback (scaled km, zero dummy data)
  const offlineSchedule = buildScheduleResponse(
    num,
    day,
    'Showing verified offline Indian Railways schedule (Live delay feed rate-limited / unavailable).'
  );

  if (offlineSchedule) {
    return offlineSchedule;
  }

  const err = new Error(`Train ${num} not found in offline schedule DB and live API is unavailable.`);
  err.statusCode = 404;
  throw err;
}

module.exports = { getLiveTrainStatus };