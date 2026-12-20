import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CloudFog,
  Droplets,
  ExternalLink,
  Eye,
  Gauge,
  LayoutDashboard,
  LocateFixed,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Sliders,
  Sparkles,
  Thermometer,
  TrainFront,
  Trash2,
} from 'lucide-react';
import {
  checkBackendHealth,
  getJourneys,
  createJourney,
  simulateDelay,
  deleteJourney,
  getStationWeather,
  getWeatherByCoords,
  getLiveTrainStatus,
} from '../services/api';
import JourneyEntryPage from '../components/JourneyEntryPage';
import LiveTrainTimeline from '../components/LiveTrainTimeline';
import FogAssistant from '../components/FogAssistant';
import VisibilityChart from '../components/VisibilityChart';

function formatHHMM(date) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getStatusPill(status) {
  switch (status) {
    case 'SAFE':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'WATCH':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'AT_RISK':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'MISSED':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

function getVisibilityPercent(meters) {
  if (typeof meters !== 'number') return 100;
  return Math.max(4, Math.min(100, Math.round((meters / 6000) * 100)));
}

function cleanStationQuery(raw) {
  if (!raw) return '';
  return String(raw).replace(/[~*]/g, '').trim();
}

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'route', label: 'Live Route Map', icon: MapPin },
  { id: 'telemetry', label: 'Fog & GPS Weather', icon: CloudFog },
  { id: 'journeys', label: 'Journeys & Simulator', icon: TrainFront },
  { id: 'alerts', label: 'Alerts & Backup', icon: Bell },
];

export default function Dashboard() {
  const [enteredDashboard, setEnteredDashboard] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  const [backendOk, setBackendOk] = useState(false);
  const [journeys, setJourneys] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [weather, setWeather] = useState(null);
  const [gpsWeather, setGpsWeather] = useState(null);
  const [weatherQuery, setWeatherQuery] = useState('');
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  // Real-time Train 1 & Searched Train state
  const [liveTrain1, setLiveTrain1] = useState(null);
  const [customTrain, setCustomTrain] = useState(null);
  const [routeView, setRouteView] = useState('train1'); // 'train1' | 'search'
  const [trainSearchQuery, setTrainSearchQuery] = useState('');
  const [startDay, setStartDay] = useState(0); // 0=Today, 1=Yesterday, ...
  const [trainLoading, setTrainLoading] = useState(false);
  const [trainError, setTrainError] = useState('');

  const [simDelayA, setSimDelayA] = useState(0);
  const [simFog, setSimFog] = useState(1.0);
  const [simLoading, setSimLoading] = useState(false);

  const selectedJourney = journeys.find((j) => j.id === selectedId) || journeys[0] || null;
  const activeJunction =
    selectedJourney?.trainA?.to ||
    selectedJourney?.trainA?.station ||
    '';

  const train1Num = selectedJourney?.trainA?.trainNumber || '';
  const train2Num = selectedJourney?.trainB?.trainNumber || '';

  const activeTrain = routeView === 'search' && customTrain ? customTrain : liveTrain1;
  const currentStop =
    activeTrain?.stops?.find((s) => s.state === 'current') ||
    activeTrain?.stops?.[0] ||
    null;
  const currentStopLabel = cleanStationQuery(
    activeTrain?.currentStation || currentStop?.name || ''
  );

  const liveWeatherTarget = currentStopLabel || activeJunction;

  const atRiskCount = journeys.filter(
    (j) => j.riskStatus === 'AT_RISK' || j.riskStatus === 'MISSED' || j.riskStatus === 'WATCH'
  ).length;

  // Demo: CBE -> MAS (12676 Kovai Express) -> NDLS (12621 Tamil Nadu Express)
  function handleLoadDemo() {
    const demoJourney = {
      id: 'demo-cbe-mas-ndls',
      passengerName: 'Balaji (Demo)',
      trainA: {
        trainNumber: '12676',
        pnr: '4528193042',
        fromName: 'Coimbatore Junction',
        from: 'CBE',
        toName: 'MGR Chennai Central',
        to: 'MAS',
        delayMinutes: 40,
      },
      trainB: {
        trainNumber: '12621',
        pnr: '4528193099',
        fromName: 'MGR Chennai Central',
        from: 'MAS',
        toName: 'New Delhi',
        to: 'NDLS',
      },
      fogMultiplier: 1.45,
      fogCondition: 'Dense Fog (North Corridor)',
      bufferMinutes: 20,
      riskStatus: 'AT_RISK',
    };

    const demoTrain1 = {
      trainNumber: '12676',
      trainName: 'Kovai SF Express (CBE → MAS)',
      currentStation: 'Katpadi Junction',
      delayMinutes: 40,
      source: 'demo-mode',
      stops: [
        { name: 'Coimbatore Junction', code: 'CBE', km: 0, state: 'passed' },
        { name: 'Tiruppur', code: 'TUP', km: 51, state: 'passed' },
        { name: 'Erode Junction', code: 'ED', km: 101, state: 'passed' },
        { name: 'Salem Junction', code: 'SA', km: 163, state: 'passed' },
        { name: 'Katpadi Junction', code: 'KPD', km: 367, state: 'current' },
        { name: 'MGR Chennai Central', code: 'MAS', km: 497, state: 'upcoming' },
      ],
    };

    const demoTrain2 = {
      trainNumber: '12621',
      trainName: 'Tamil Nadu SF Express (MAS → NDLS)',
      currentStation: 'New Delhi',
      delayMinutes: 65,
      source: 'demo-mode',
      stops: [
        { name: 'MGR Chennai Central', code: 'MAS', km: 0, state: 'passed' },
        { name: 'Vijayawada Junction', code: 'BZA', km: 431, state: 'passed' },
        { name: 'Nagpur Junction', code: 'NGP', km: 1090, state: 'passed' },
        { name: 'Bhopal Junction', code: 'BPL', km: 1479, state: 'passed' },
        { name: 'Agra Cantt', code: 'AGC', km: 1986, state: 'passed' },
        { name: 'New Delhi', code: 'NDLS', km: 2182, state: 'current' },
      ],
    };

    const demoWeather = {
      stationCode: 'MAS',
      stationName: 'MGR Chennai Central / Katpadi Corridor',
      temperatureC: 22,
      humidityPercent: 92,
      visibilityMeters: 420,
      observedAt: new Date().toLocaleTimeString(),
      fog: { label: 'Dense Fog', multiplier: 1.45 },
    };

    const demoGpsWeather = {
      coordinates: { lat: 11.0168, lon: 76.9558 },
      temperatureC: 21,
      humidityPercent: 86,
      visibilityMeters: 680,
      fog: { label: 'Moderate Fog (CBE)', multiplier: 1.25 },
    };

    setError('');
    setTrainError('');
    setJourneys([demoJourney]);
    setSelectedId(demoJourney.id);
    setLiveTrain1(demoTrain1);
    setCustomTrain(demoTrain2);
    setRouteView('train1');
    setWeather(demoWeather);
    setGpsWeather(demoGpsWeather);
    setWeatherQuery('MAS');
    setSimDelayA(40);
    setSimFog(1.45);
  }

  async function loadDashboard() {
    try {
      setLoading(true);
      setError('');
      await checkBackendHealth();
      setBackendOk(true);

      const res = await getJourneys();
      const list = res.data || res || [];
      setJourneys(Array.isArray(list) ? list : []);
      if (Array.isArray(list) && list.length > 0) {
        setSelectedId(list[0].id);
        setSimDelayA(list[0].trainA?.delayMinutes ?? 0);
        setSimFog(list[0].fogMultiplier ?? 1.0);
      }
    } catch (err) {
      setError(err.message || 'Could not reach backend API');
      setBackendOk(false);
    } finally {
      setLoading(false);
    }
  }

  async function loadWeather(stationQuery) {
    const cleaned = cleanStationQuery(stationQuery);
    if (!cleaned) return;
    try {
      setWeatherLoading(true);
      const res = await getStationWeather(cleaned);
      setWeather(res.data || res);
    } catch (err) {
      console.error('Weather lookup failed:', err.message);
    } finally {
      setWeatherLoading(false);
    }
  }

  async function fetchTrain1Live(dayOverride = startDay) {
    if (!train1Num) return;
    setTrainLoading(true);
    setTrainError('');
    try {
      const res = await getLiveTrainStatus(train1Num, dayOverride);
      setLiveTrain1(res.data || res);
    } catch (err) {
      setLiveTrain1(null);
      setTrainError(err.message || `Could not fetch live status for Train ${train1Num}`);
    } finally {
      setTrainLoading(false);
    }
  }

  async function handleSearchAnyTrain(e, dayOverride = startDay) {
    if (e) e.preventDefault();
    const num = (trainSearchQuery || customTrain?.trainNumber || '').trim();
    if (!num) return;
    setTrainLoading(true);
    setTrainError('');
    try {
      const res = await getLiveTrainStatus(num, dayOverride);
      const data = res.data || res;
      setCustomTrain(data);
      setRouteView('search');
      if (data?.currentStation) {
        loadWeather(data.currentStation);
      }
    } catch (err) {
      setCustomTrain(null);
      setTrainError(err.message || `Could not fetch live status for Train ${num}`);
    } finally {
      setTrainLoading(false);
    }
  }

  function handleStartDayChange(newDay) {
    setStartDay(newDay);
    if (routeView === 'search' && (trainSearchQuery || customTrain?.trainNumber)) {
      handleSearchAnyTrain(null, newDay);
    } else if (train1Num) {
      fetchTrain1Live(newDay);
    }
  }

  function detectGpsWeather() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await getWeatherByCoords(latitude, longitude);
          setGpsWeather(res.data || res);
        } catch (err) {
          setError(err.message || 'Failed to fetch GPS weather');
        } finally {
          setGpsLoading(false);
        }
      },
      (geoErr) => {
        setGpsLoading(false);
        setError(`Location access denied: ${geoErr.message}`);
      }
    );
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (backendOk && liveWeatherTarget && selectedId !== 'demo-cbe-mas-ndls') {
      setWeatherQuery(liveWeatherTarget);
      loadWeather(liveWeatherTarget);
    }
  }, [backendOk, liveWeatherTarget, selectedId]);

  useEffect(() => {
    if (backendOk && train1Num && selectedId !== 'demo-cbe-mas-ndls') {
      fetchTrain1Live(startDay);
    }
  }, [backendOk, train1Num, selectedId]);

  useEffect(() => {
    if (selectedJourney) {
      setSimDelayA(selectedJourney.trainA?.delayMinutes ?? 0);
      setSimFog(selectedJourney.fogMultiplier ?? 1.0);
    }
  }, [selectedId]);

  async function handleEntrySubmit(formData) {
    const bufferMins = Number(formData.scheduledBufferMins || 0);
    const arrivalDate = new Date();
    const departureDate = new Date(arrivalDate.getTime() + bufferMins * 60000);

    const apiPayload = {
      passengerName: formData.passengerName.trim(),
      trainA: {
        trainNumber: formData.train1Number.trim(),
        pnr: formData.train1Pnr.trim(),
        fromName: formData.train1FromName.trim(),
        from: formData.train1FromCode.trim().toUpperCase(),
        toName: formData.train1ToName.trim(),
        to: formData.train1ToCode.trim().toUpperCase(),
      },
      trainB: {
        trainNumber: formData.train2Number.trim(),
        pnr: formData.train2Pnr.trim(),
        fromName: formData.train2FromName.trim(),
        from: formData.train2FromCode.trim().toUpperCase(),
        toName: formData.train2ToName.trim(),
        to: formData.train2ToCode.trim().toUpperCase(),
      },
      trainAScheduledArrival: formatHHMM(arrivalDate),
      trainBScheduledDeparture: formatHHMM(departureDate),
      scheduledBufferMins: bufferMins,
      transferTimeMinutes: Number(formData.transferTimeMinutes || 0),
    };

    const res = await createJourney(apiPayload);
    const created = res.data || res;
    setJourneys((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setEnteredDashboard(true);
    setActiveTab('overview');
  }

  async function handleRunSimulation() {
    if (!selectedJourney) return;
    try {
      setSimLoading(true);
      setError('');
      const res = await simulateDelay(selectedJourney.id, {
        trainADelayMinutes: Number(simDelayA),
        fogMultiplier: Number(simFog),
      });
      const updated = res.data || res;
      setJourneys((prev) => prev.map((j) => (j.id === selectedJourney.id ? updated : j)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSimLoading(false);
    }
  }

  async function handleDelete(id) {
    try {
      setError('');
      if (id === 'demo-cbe-mas-ndls') {
        setJourneys((prev) => prev.filter((j) => j.id !== id));
        setSelectedId(null);
        return;
      }
      await deleteJourney(id);
      setJourneys((prev) => prev.filter((j) => j.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  const visPercent = getVisibilityPercent(weather?.visibilityMeters);

  // =========================================================================
  // STAGE 1: OFFICIAL ENTRY SCREEN
  // =========================================================================
  if (!enteredDashboard) {
    return (
      <JourneyEntryPage
        backendOk={backendOk}
        savedCount={journeys.length}
        onSkipToDashboard={() => setEnteredDashboard(true)}
        onSubmit={handleEntrySubmit}
      />
    );
  }

  // =========================================================================
  // STAGE 2: MULTI-PAGE DASHBOARD
  // =========================================================================
  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-800">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white px-4 py-5">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <TrainFront className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">Fog Mode</h1>
              <p className="text-[11px] font-medium text-slate-500">Railway Ops Console</p>
            </div>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          onClick={() => setEnteredDashboard(false)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" />
          New Train Entry
        </button>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-8 py-4 backdrop-blur-md">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </h2>
            <p className="text-xs text-slate-500">
              {selectedJourney
                ? `Corridor ${selectedJourney.trainA?.from || ''} → ${activeJunction} → ${selectedJourney.trainB?.to || ''}`
                : 'No active journey selected'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {weather && (
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-blue-600" />
                <span className="font-bold text-slate-900">
                  {currentStopLabel || weather.stationCode || weather.stationName}
                </span>
                <span className="text-slate-300">|</span>
                <span className="inline-flex items-center gap-1 font-medium">
                  <Thermometer className="h-3.5 w-3.5 text-rose-500" />
                  {weather.temperatureC}°C
                </span>
                <span className="text-slate-300">|</span>
                <span className="inline-flex items-center gap-1 font-medium">
                  <Droplets className="h-3.5 w-3.5 text-blue-500" />
                  {weather.humidityPercent}%
                </span>
                <span className="text-slate-300">|</span>
                <span className="font-semibold text-amber-700">
                  {weather.fog?.label || 'Clear'}
                </span>
              </div>
            )}

            <button
              onClick={handleLoadDemo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Load Demo
            </button>

            <button
              onClick={detectGpsWeather}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <LocateFixed className={`h-3.5 w-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
              {gpsLoading ? 'Locating...' : 'My GPS Fog'}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl space-y-6 p-8">
          {error && (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Current / Nearby Stop</span>
                    <MapPin className="h-4 w-4 text-blue-600" />
                  </div>
                  <p className="mt-2 truncate text-xl font-bold text-slate-900">
                    {currentStopLabel || (trainError ? 'Unavailable' : 'Tracking...')}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {currentStop?.code
                      ? `${currentStop.code} • ${currentStop.km ?? 0} km`
                      : activeTrain?.trainNumber
                      ? `Train ${activeTrain.trainNumber}`
                      : 'Awaiting live location'}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Junction Visibility</span>
                    <Eye className="h-4 w-4 text-slate-400" />
                  </div>
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    {weather ? `${weather.visibilityMeters} m` : '--'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {weather?.fog?.label || 'Waiting...'}{' '}
                    {liveWeatherTarget ? `(${liveWeatherTarget})` : ''}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>At-Risk / Watch</span>
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                  </div>
                  <p className="mt-2 text-3xl font-bold text-amber-600">{atRiskCount}</p>
                  <p className="mt-1 text-xs text-slate-500">Requires monitoring</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Train Live Delay</span>
                    <TrainFront className="h-4 w-4 text-blue-600" />
                  </div>
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    {activeTrain ? `${activeTrain.delayMinutes}m` : '--'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {activeTrain?.source === 'rapidapi-live'
                      ? 'RapidAPI Live'
                      : activeTrain?.source === 'demo-mode'
                      ? 'Demo Mode'
                      : 'Awaiting live status'}
                  </p>
                </div>
              </div>

              {selectedJourney && (
                <div
                  onClick={() => {
                    setRouteView('train1');
                    setActiveTab('route');
                  }}
                  className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                      TRAIN 1 • LIVE TRACKING (CONNECTION: {train2Num} TAMIL NADU EXP)
                    </span>
                    <span className="text-xs font-semibold text-blue-600">View all stops →</span>
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">
                    {train1Num} {liveTrain1?.trainName ? `— ${liveTrain1.trainName}` : ''}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Current Station:{' '}
                    <strong>{currentStopLabel || (trainError ? 'Unavailable' : 'Loading...')}</strong>{' '}
                    • Live Delay:{' '}
                    <strong
                      className={
                        activeTrain?.delayMinutes > 0 ? 'text-rose-600' : 'text-emerald-600'
                      }
                    >
                      {activeTrain ? `${activeTrain.delayMinutes} min` : '--'}
                    </strong>{' '}
                    • Buffer: <strong>{selectedJourney?.bufferMinutes ?? '--'} min</strong>
                    {selectedJourney?.trainA?.pnr ? ` • PNR: ${selectedJourney.trainA.pnr}` : ''}
                  </p>
                </div>
              )}

              <VisibilityChart currentVisibility={weather?.visibilityMeters} />
            </div>
          )}

          {/* LIVE ROUTE MAP TAB */}
          {activeTab === 'route' && (
            <div className="space-y-5">
              <form
                onSubmit={handleSearchAnyTrain}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={trainSearchQuery}
                  onChange={(e) => setTrainSearchQuery(e.target.value)}
                  placeholder="Enter ANY train number to track live..."
                  className="flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
                <select
                  value={startDay}
                  onChange={(e) => handleStartDayChange(Number(e.target.value))}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
                >
                  <option value={0}>Today (Day 0)</option>
                  <option value={1}>Yesterday (Day 1)</option>
                  <option value={2}>2 Days Ago (Day 2)</option>
                  <option value={3}>3 Days Ago (Day 3)</option>
                  <option value={4}>4 Days Ago (Day 4)</option>
                </select>
                <button
                  type="submit"
                  disabled={trainLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${trainLoading ? 'animate-spin' : ''}`} />
                  Track Live
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-2">
                {train1Num && (
                  <button
                    onClick={() => setRouteView('train1')}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      routeView === 'train1'
                        ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Train 1 ({train1Num} Kovai Exp)
                  </button>
                )}
                {customTrain && (
                  <button
                    onClick={() => setRouteView('search')}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      routeView === 'search'
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Train 2 / Searched ({customTrain.trainNumber})
                  </button>
                )}
              </div>

              {trainError && (
                <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>{trainError}</span>
                </div>
              )}

              {activeTrain ? (
                <LiveTrainTimeline
                  train={activeTrain}
                  startDay={startDay}
                  onStartDayChange={handleStartDayChange}
                  onRefresh={() =>
                    routeView === 'search' ? handleSearchAnyTrain() : fetchTrain1Live()
                  }
                  loading={trainLoading}
                />
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                  <p className="text-sm font-semibold text-slate-700">No Live Train Loaded</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Enter a running train number and departure day above, then click Track Live.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* FOG & GPS WEATHER TAB */}
          {activeTab === 'telemetry' && (
            <div className="space-y-6">
              {gpsWeather && (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                        Your Live GPS Location
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        Lat {gpsWeather.coordinates.lat.toFixed(3)}, Lon{' '}
                        {gpsWeather.coordinates.lon.toFixed(3)} • {gpsWeather.fog?.label}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs font-semibold">
                      <span className="rounded-lg border border-blue-100 bg-white px-3 py-1.5 text-slate-800">
                        {gpsWeather.temperatureC}°C
                      </span>
                      <span className="rounded-lg border border-blue-100 bg-white px-3 py-1.5 text-slate-800">
                        Humidity {gpsWeather.humidityPercent}%
                      </span>
                      <span className="rounded-lg border border-blue-100 bg-white px-3 py-1.5 text-slate-800">
                        Visibility {gpsWeather.visibilityMeters} m
                      </span>
                      <span className="rounded-lg bg-amber-100 px-3 py-1.5 text-amber-800">
                        Fog {gpsWeather.fog?.multiplier}x
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={weatherQuery}
                  onChange={(e) => setWeatherQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadWeather(weatherQuery)}
                  placeholder="Search any station code or Indian town..."
                  className="flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
                <button
                  onClick={() => loadWeather(weatherQuery)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                  Fetch Live
                </button>
              </div>

              {weather && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                      Live Open-Meteo Station
                    </p>
                    <h3 className="mt-1 text-xl font-bold text-slate-900">{weather.stationName}</h3>
                    <p className="mt-1 text-xs text-slate-500">Observed at: {weather.observedAt}</p>
                    <div className="mt-6 grid grid-cols-3 gap-4">
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                        <Thermometer className="mb-2 h-5 w-5 text-blue-600" />
                        <p className="text-2xl font-bold text-slate-900">{weather.temperatureC}°C</p>
                        <p className="text-xs text-slate-500">Temp</p>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                        <Droplets className="mb-2 h-5 w-5 text-indigo-600" />
                        <p className="text-2xl font-bold text-slate-900">
                          {weather.humidityPercent}%
                        </p>
                        <p className="text-xs text-slate-500">Humidity</p>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                        <Gauge className="mb-2 h-5 w-5 text-amber-600" />
                        <p className="text-2xl font-bold text-amber-700">
                          {weather.fog?.multiplier}x
                        </p>
                        <p className="text-xs text-amber-700">Multiplier</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Visibility Condition
                      </p>
                      <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-4xl font-bold text-slate-900">
                          {weather.visibilityMeters} m
                        </span>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                          {weather.fog?.label}
                        </span>
                      </div>
                      <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            weather.visibilityMeters < 500
                              ? 'bg-rose-500'
                              : weather.visibilityMeters < 1000
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${visPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* JOURNEYS & SIMULATOR TAB */}
          {activeTab === 'journeys' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-8">
                <div className="border-b border-slate-200 px-6 py-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    Monitored Connection Journeys ({journeys.length})
                  </h3>
                </div>
                {loading ? (
                  <p className="p-6 text-sm text-slate-500">Loading journeys...</p>
                ) : journeys.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">
                    No journeys yet. Click New Train Entry or Load Demo.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Connection</th>
                          <th className="px-5 py-3">Fog Factor</th>
                          <th className="px-5 py-3">Buffer</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {journeys.map((j) => (
                          <tr
                            key={j.id}
                            onClick={() => setSelectedId(j.id)}
                            className={`cursor-pointer transition ${
                              selectedId === j.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="px-5 py-3.5 font-semibold text-slate-900">
                              {j.trainA?.trainNumber} → {j.trainB?.trainNumber} ({j.trainA?.from}→{j.trainA?.to}→{j.trainB?.to})
                            </td>
                            <td className="px-5 py-3.5 text-slate-600">
                              {j.fogMultiplier}x ({j.fogCondition})
                            </td>
                            <td className="px-5 py-3.5 font-medium text-slate-900">
                              {j.bufferMinutes} mins
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusPill(
                                  j.riskStatus
                                )}`}
                              >
                                {j.riskStatus}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(j.id);
                                }}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4">
                <div className="mb-4 flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900">Delay &amp; Fog Simulator</h3>
                </div>
                {selectedJourney ? (
                  <div className="space-y-5">
                    <div>
                      <div className="mb-1.5 flex justify-between text-xs font-medium">
                        <span className="text-slate-600">Train 1 Delay</span>
                        <span className="text-blue-600">{simDelayA} mins</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="180"
                        value={simDelayA}
                        onChange={(e) => setSimDelayA(e.target.value)}
                        className="w-full accent-blue-600"
                      />
                    </div>
                    <div>
                      <div className="mb-1.5 flex justify-between text-xs font-medium">
                        <span className="text-slate-600">Fog Multiplier</span>
                        <span className="text-amber-600">{simFog}x</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="2"
                        step="0.05"
                        value={simFog}
                        onChange={(e) => setSimFog(e.target.value)}
                        className="w-full accent-amber-500"
                      />
                    </div>
                    <button
                      onClick={handleRunSimulation}
                      disabled={simLoading}
                      className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {simLoading ? 'Recalculating...' : 'Recalculate Risk'}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Select a journey to simulate.</p>
                )}
              </div>
            </div>
          )}

          {/* ALERTS & BACKUP TAB */}
          {activeTab === 'alerts' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    AWS SNS / SMS Alert Dispatch Log
                  </h3>
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                  Preview Mode
                </span>
              </div>
              {journeys.length === 0 ? (
                <p className="text-sm text-slate-500">No alerts yet.</p>
              ) : (
                <div className="space-y-3">
                  {journeys.map((j) => (
                    <div
                      key={j.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getStatusPill(
                              j.riskStatus
                            )}`}
                          >
                            {j.riskStatus}
                          </span>
                          <span className="text-xs font-semibold text-slate-900">
                            {j.trainA?.trainNumber} → {j.trainB?.trainNumber}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          [FOG MODE ALERT] Remaining buffer: {j.bufferMinutes}m at{' '}
                          {j.trainA?.to || 'Junction'} (Fog {j.fogMultiplier}x).
                        </p>
                      </div>
                      <a
                        href="https://www.irctc.co.in/"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                      >
                        IRCTC Backup
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Built-in Gemini AI Assistant */}
      <FogAssistant
        journey={selectedJourney}
        weather={weather}
        gpsWeather={gpsWeather}
        journeysCount={journeys.length}
      />
    </div>
  );
}