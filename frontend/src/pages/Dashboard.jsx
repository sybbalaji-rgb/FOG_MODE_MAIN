import { useEffect, useState } from 'react';
import {
  checkBackendHealth,
  getJourneys,
  createJourney,
  simulateDelay,
  deleteJourney,
} from '../services/api';

export default function Dashboard() {
  const [backendOk, setBackendOk] = useState(false);
  const [journeys, setJourneys] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const selectedJourney = journeys.find((j) => j.id === selectedId) || null;

  async function loadDashboard() {
    try {
      setLoading(true);
      setError('');
      await checkBackendHealth();
      setBackendOk(true);

      const res = await getJourneys();
      const list = res.data || [];
      setJourneys(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      setError(err.message || 'Could not reach backend API');
      setBackendOk(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleCreateJourney(payload) {
    try {
      setError('');
      const created = await createJourney(payload);
      setJourneys((prev) => [created, ...prev]);
      setSelectedId(created.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSimulate(id, payload) {
    try {
      setError('');
      const updated = await simulateDelay(id, payload);
      setJourneys((prev) => prev.map((j) => (j.id === id ? updated : j)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    try {
      setError('');
      await deleteJourney(id);
      setJourneys((prev) => prev.filter((j) => j.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Fog Mode</h1>
            <p className="text-sm text-slate-400">Predict. Alert. Protect.</p>
          </div>
          <span
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
              backendOk
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${backendOk ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            {backendOk ? 'API Connected' : 'Waiting for /api/journeys'}
          </span>
        </header>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-xl p-4">
            {error}
          </div>
        )}

        {/* Main Integration Grid — Teammate 1's components plug in here */}
        <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-1 space-y-6">
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-slate-300 mb-2">
                Journey Setup Slot
              </h2>
              <p className="text-xs text-slate-500">
                Drop Teammate 1&apos;s <code>&lt;JourneySetupCard onSubmit=&#123;handleCreateJourney&#125; /&gt;</code> here.
              </p>
            </div>

            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-slate-300 mb-2">
                Saved Journeys ({journeys.length})
              </h2>
              {loading ? (
                <p className="text-xs text-slate-500">Loading journeys...</p>
              ) : journeys.length === 0 ? (
                <p className="text-xs text-slate-500">No journeys yet.</p>
              ) : (
                <ul className="space-y-2">
                  {journeys.map((j) => (
                    <li
                      key={j.id}
                      onClick={() => setSelectedId(j.id)}
                      className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between text-xs ${
                        selectedId === j.id
                          ? 'border-sky-500/50 bg-sky-500/10'
                          : 'border-slate-800 bg-slate-950/40 hover:border-slate-700'
                      }`}
                    >
                      <span>
                        {j.train1?.number} → {j.train2?.number}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(j.id);
                        }}
                        className="text-slate-400 hover:text-red-400"
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="lg:col-span-2 space-y-6">
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-slate-300 mb-2">
                Risk Gauge &amp; Alert Banner Slot
              </h2>
              <p className="text-xs text-slate-500">
                Drop <code>&lt;RiskGaugeCard risk=&#123;selectedJourney?.risk&#125; /&gt;</code> and{' '}
                <code>&lt;AlertBanner journey=&#123;selectedJourney&#125; /&gt;</code> here.
              </p>
            </div>

            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-slate-300 mb-2">
                Fog &amp; Delay Simulator Slot
              </h2>
              <p className="text-xs text-slate-500">
                Drop <code>&lt;SimulatorPanel journey=&#123;selectedJourney&#125; onSimulate=&#123;handleSimulate&#125; /&gt;</code> here.
              </p>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}