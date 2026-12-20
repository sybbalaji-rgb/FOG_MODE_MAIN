import { useState } from 'react';
import { ArrowRight, AlertTriangle, Sparkles, TrainFront, ShieldCheck } from 'lucide-react';
import { lookupStationName } from '../data/stationCodes';

export default function JourneyEntryPage({
  backendOk,
  savedCount = 0,
  onSubmit,
  onSkipToDashboard,
}) {
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  const [form, setForm] = useState({
    passengerName: '',
    scheduledBufferMins: '',
    transferTimeMinutes: '',

    train1Number: '',
    train1Pnr: '',
    train1FromName: '',
    train1FromCode: '',
    train1ToName: '',
    train1ToCode: '',

    train2Number: '',
    train2Pnr: '',
    train2FromName: '',
    train2FromCode: '',
    train2ToName: '',
    train2ToCode: '',
  });

  function handleLoadDemo() {
    setLocalError('');
    setForm({
      passengerName: 'Demo',
      scheduledBufferMins: '90',
      transferTimeMinutes: '15',

      train1Number: '12676',
      train1Pnr: '4528193042',
      train1FromCode: 'CBE',
      train1FromName: 'Coimbatore Junction',
      train1ToCode: 'MAS',
      train1ToName: 'MGR Chennai Central',

      train2Number: '12621',
      train2Pnr: '4528193099',
      train2FromCode: 'MAS',
      train2FromName: 'MGR Chennai Central',
      train2ToCode: 'NDLS',
      train2ToName: 'New Delhi',
    });
  }

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateStationCode(codeKey, nameKey, rawValue, syncTarget = null) {
    const code = rawValue.toUpperCase();
    const matchedName = lookupStationName(code);

    setForm((prev) => {
      const next = {
        ...prev,
        [codeKey]: code,
        ...(matchedName ? { [nameKey]: matchedName } : {}),
      };

      if (syncTarget) {
        next[syncTarget.codeKey] = code;
        if (matchedName) {
          next[syncTarget.nameKey] = matchedName;
        }
      }

      return next;
    });
  }

  function updateTrain1JunctionName(value) {
    setForm((prev) => ({
      ...prev,
      train1ToName: value,
      train2FromName: value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');

    if (form.train1Pnr && !/^\d{10}$/.test(form.train1Pnr.trim())) {
      setLocalError('Train 1 PNR must be exactly 10 digits.');
      return;
    }
    if (form.train2Pnr && !/^\d{10}$/.test(form.train2Pnr.trim())) {
      setLocalError('Train 2 PNR must be exactly 10 digits.');
      return;
    }

    try {
      setSubmitting(true);
      await onSubmit(form);
    } catch (err) {
      setLocalError(err.message || 'Could not submit journey.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10 text-slate-800">
      <div className="w-full max-w-4xl space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md">
            <TrainFront className="h-6 w-6" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Fog Mode — Journey Protection
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-slate-500">
            Enter your station code (e.g. CBE, JTJ, TPJ, MPA) to auto-fill the station name, along with train numbers and PNRs.
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
                backendOk
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  backendOk ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {backendOk ? 'API Connected • Live Telemetry Ready' : 'Connecting to backend API...'}
            </span>

            <button
              type="button"
              onClick={handleLoadDemo}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Load Demo (CBE → MAS → NDLS)
            </button>
          </div>
        </div>

        {localError && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{localError}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
        >
          <div className="grid grid-cols-1 gap-4 border-b border-slate-100 pb-6 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Passenger Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Enter full name"
                value={form.passengerName}
                onChange={(e) => updateField('passengerName', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Scheduled Buffer (mins) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 90"
                value={form.scheduledBufferMins}
                onChange={(e) => updateField('scheduledBufferMins', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Transfer Walk Time (mins) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 15"
                value={form.transferTimeMinutes}
                onChange={(e) => updateField('transferTimeMinutes', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* TRAIN 1 */}
            <div className="space-y-4 rounded-2xl border border-blue-100 bg-blue-50/40 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Train 1 — Incoming Leg
                </p>
                <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                  LEG 1
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Train Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="5-digit train no"
                    value={form.train1Number}
                    onChange={(e) => updateField('train1Number', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    PNR Number (10 digits)
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="10-digit PNR"
                    value={form.train1Pnr}
                    onChange={(e) => updateField('train1Pnr', e.target.value.replace(/\D/g, ''))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    From Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Code"
                    value={form.train1FromCode}
                    onChange={(e) =>
                      updateStationCode('train1FromCode', 'train1FromName', e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm uppercase text-slate-900 outline-none focus:border-blue-500"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Boarding Station Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-fills from code"
                    value={form.train1FromName}
                    onChange={(e) => updateField('train1FromName', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Stop Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Code"
                    value={form.train1ToCode}
                    onChange={(e) =>
                      updateStationCode('train1ToCode', 'train1ToName', e.target.value, {
                        codeKey: 'train2FromCode',
                        nameKey: 'train2FromName',
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm uppercase text-slate-900 outline-none focus:border-blue-500"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Stop / Junction Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-fills from code"
                    value={form.train1ToName}
                    onChange={(e) => updateTrain1JunctionName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>
            </div>

            {/* TRAIN 2 */}
            <div className="space-y-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Train 2 — Connecting Leg
                </p>
                <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                  LEG 2
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Train Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="5-digit train no"
                    value={form.train2Number}
                    onChange={(e) => updateField('train2Number', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    PNR Number (10 digits)
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="10-digit PNR"
                    value={form.train2Pnr}
                    onChange={(e) => updateField('train2Pnr', e.target.value.replace(/\D/g, ''))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    From Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Code"
                    value={form.train2FromCode}
                    onChange={(e) =>
                      updateStationCode('train2FromCode', 'train2FromName', e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm uppercase text-slate-900 outline-none focus:border-indigo-500"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Boarding Station Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-fills from code"
                    value={form.train2FromName}
                    onChange={(e) => updateField('train2FromName', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Stop Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Code"
                    value={form.train2ToCode}
                    onChange={(e) =>
                      updateStationCode('train2ToCode', 'train2ToName', e.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm uppercase text-slate-900 outline-none focus:border-indigo-500"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Stop / Destination Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-fills from code"
                    value={form.train2ToName}
                    onChange={(e) => updateField('train2ToName', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Real-time Open-Meteo &amp; RapidAPI IRCTC monitoring</span>
            </div>

            <div className="flex items-center gap-3">
              {savedCount > 0 && (
                <button
                  type="button"
                  onClick={onSkipToDashboard}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Open Saved Journeys ({savedCount})
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Starting Monitor...' : 'Analyze & Protect Journey'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}