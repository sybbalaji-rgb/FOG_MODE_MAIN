import { useState } from 'react';
import { SlidersHorizontal, CloudFog, Clock, TrainFront } from 'lucide-react';

const FOG_OPTIONS = [
  { id: 'Clear', label: 'Clear', multiplier: '1.0x' },
  { id: 'Light', label: 'Light', multiplier: '1.15x' },
  { id: 'Moderate', label: 'Moderate', multiplier: '1.35x' },
  { id: 'Dense', label: 'Dense', multiplier: '1.65x' },
];

const DEFAULT_VALUES = {
  train1DelayMins: 45,
  train2DelayMins: 0,
  fogDensity: 'Moderate',
};

export default function SimulatorPanel({ values = DEFAULT_VALUES, onChange }) {
  const current = {
    train1DelayMins: values?.train1DelayMins ?? 0,
    train2DelayMins: values?.train2DelayMins ?? 0,
    fogDensity: values?.fogDensity ?? 'Clear',
  };

  const [dualDelayEnabled, setDualDelayEnabled] = useState(
    current.train2DelayMins > 0
  );

  const emitChange = (patch) => {
    onChange?.({
      ...current,
      ...patch,
    });
  };

  const handleToggleDualDelay = () => {
    const next = !dualDelayEnabled;
    setDualDelayEnabled(next);
    if (!next) {
      emitChange({ train2DelayMins: 0 });
    }
  };

  return (
    <section className="rounded-2xl bg-slate-900/70 backdrop-blur-xl border border-slate-700/60 p-5 sm:p-6 shadow-xl space-y-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400">
          <SlidersHorizontal className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Fog &amp; Delay Simulator
          </h2>
          <p className="text-xs text-slate-400">
            Stress-test your transfer window under winter fog conditions
          </p>
        </div>
      </div>

      {/* Train 1 Delay Slider */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="train1-delay-slider"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-200"
          >
            <Clock className="h-4 w-4 text-sky-400" />
            Train 1 Delay
          </label>
          <span className="rounded-lg bg-sky-500/15 border border-sky-400/30 px-2.5 py-0.5 text-xs font-semibold font-mono text-sky-300">
            {current.train1DelayMins} mins
          </span>
        </div>

        <input
          id="train1-delay-slider"
          type="range"
          min={0}
          max={180}
          step={5}
          value={current.train1DelayMins}
          onChange={(e) =>
            emitChange({ train1DelayMins: Number(e.target.value) })
          }
          className="w-full accent-sky-400 cursor-pointer"
        />

        <div className="flex justify-between text-[11px] font-mono text-slate-500">
          <span>0m</span>
          <span>60m</span>
          <span>120m</span>
          <span>180m</span>
        </div>
      </div>

      {/* Fog Density Toggle Buttons */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-200">
          <CloudFog className="h-4 w-4 text-amber-400" />
          Fog Density Multiplier
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {FOG_OPTIONS.map((option) => {
            const isActive = current.fogDensity === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => emitChange({ fogDensity: option.id })}
                className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 text-center transition cursor-pointer ${
                  isActive
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200 shadow-sm shadow-sky-500/15'
                    : 'bg-slate-950/50 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                <span className="text-xs font-semibold">{option.label}</span>
                <span
                  className={`mt-0.5 text-[11px] font-mono ${
                    isActive ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {option.multiplier}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Train 2 Also Delayed (Dual-Delay) Toggle */}
      <div className="rounded-xl bg-slate-950/50 border border-slate-700/50 p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrainFront className="h-4 w-4 text-indigo-400" />
            <div>
              <p className="text-sm font-medium text-slate-200">
                Train 2 Also Delayed
              </p>
              <p className="text-xs text-slate-400">
                Simulate dual-delay cascading recovery
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={dualDelayEnabled}
            onClick={handleToggleDualDelay}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition cursor-pointer ${
              dualDelayEnabled
                ? 'bg-indigo-500 border-indigo-400'
                : 'bg-slate-800 border-slate-600'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                dualDelayEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {dualDelayEnabled && (
          <div className="space-y-2 pt-1 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <label
                htmlFor="train2-delay-slider"
                className="text-xs font-medium text-slate-300"
              >
                Train 2 Delay
              </label>
              <span className="rounded-lg bg-indigo-500/15 border border-indigo-400/30 px-2.5 py-0.5 text-xs font-semibold font-mono text-indigo-300">
                {current.train2DelayMins} mins
              </span>
            </div>

            <input
              id="train2-delay-slider"
              type="range"
              min={0}
              max={120}
              step={5}
              value={current.train2DelayMins}
              onChange={(e) =>
                emitChange({ train2DelayMins: Number(e.target.value) })
              }
              className="w-full accent-indigo-400 cursor-pointer"
            />

            <div className="flex justify-between text-[11px] font-mono text-slate-500">
              <span>0m</span>
              <span>40m</span>
              <span>80m</span>
              <span>120m</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
