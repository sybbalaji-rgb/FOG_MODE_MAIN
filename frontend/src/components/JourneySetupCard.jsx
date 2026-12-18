import { useState } from 'react';
import {
  Train,
  Phone,
  Ticket,
  Clock,
  Sparkles,
  ArrowRight,
  Loader2,
} from 'lucide-react';

const INITIAL_FORM = {
  pnr: '',
  phone: '+91 ',
  train1: { number: '', name: '', from: '', to: '' },
  train2: { number: '', name: '', from: '', to: '' },
  scheduledBufferMins: 90,
};

const SAMPLE_JOURNEY = {
  pnr: '4528193047',
  phone: '+91 9876543210',
  train1: {
    number: '12309',
    name: 'RJPB Tejas Rajdhani',
    from: 'PNBE',
    to: 'NDLS',
  },
  train2: {
    number: '12005',
    name: 'Kalka Shatabdi Exp',
    from: 'NDLS',
    to: 'CDG',
  },
  scheduledBufferMins: 90,
};

const INPUT_CLASS =
  'w-full rounded-xl bg-slate-950/70 border border-slate-700/60 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400/70 focus:ring-2 focus:ring-sky-500/20 transition';

export default function JourneySetupCard({ onSubmit, isLoading = false }) {
  const [form, setForm] = useState(INITIAL_FORM);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateTrain = (trainKey, field, value) => {
    setForm((prev) => ({
      ...prev,
      [trainKey]: {
        ...prev[trainKey],
        [field]: field === 'from' || field === 'to' ? value.toUpperCase() : value,
      },
    }));
  };

  const handleLoadSample = () => {
    setForm(SAMPLE_JOURNEY);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit?.({
      pnr: form.pnr.trim(),
      phone: form.phone.trim(),
      train1: {
        number: form.train1.number.trim(),
        name: form.train1.name.trim(),
        from: form.train1.from.trim().toUpperCase(),
        to: form.train1.to.trim().toUpperCase(),
      },
      train2: {
        number: form.train2.number.trim(),
        name: form.train2.name.trim(),
        from: form.train2.from.trim().toUpperCase(),
        to: form.train2.to.trim().toUpperCase(),
      },
      scheduledBufferMins: Number(form.scheduledBufferMins) || 0,
    });
  };

  return (
    <section className="rounded-2xl bg-slate-900/70 backdrop-blur-xl border border-slate-700/60 p-5 sm:p-6 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-400">
            <Train className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Journey Setup
            </h2>
            <p className="text-xs text-slate-400">
              Configure your connecting Indian Railways legs
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLoadSample}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/30 px-3 py-1.5 text-xs font-medium text-sky-300 transition cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Load Sample (PNBE -&gt; NDLS -&gt; CDG)
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* PNR, Phone, Scheduled Buffer */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
              <Ticket className="h-3.5 w-3.5 text-slate-400" />
              PNR Number
            </label>
            <input
              type="text"
              maxLength={10}
              required
              placeholder="e.g. 4528193047"
              value={form.pnr}
              onChange={(e) => updateField('pnr', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              Alert Phone (+91)
            </label>
            <input
              type="tel"
              required
              placeholder="+91 9876543210"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Scheduled Buffer (mins)
            </label>
            <input
              type="number"
              min={10}
              max={600}
              required
              value={form.scheduledBufferMins}
              onChange={(e) => updateField('scheduledBufferMins', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        {/* Train 1 & Train 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[
            { key: 'train1', label: 'Train 1 (Incoming Leg)', accent: 'sky' },
            { key: 'train2', label: 'Train 2 (Connecting Leg)', accent: 'indigo' },
          ].map(({ key, label }) => (
            <div
              key={key}
              className="rounded-xl bg-slate-950/45 border border-slate-700/50 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  {label}
                </span>
                {form[key].from && form[key].to && (
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded-md">
                    {form[key].from}
                    <ArrowRight className="h-3 w-3" />
                    {form[key].to}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Train No."
                  value={form[key].number}
                  onChange={(e) => updateTrain(key, 'number', e.target.value)}
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  required
                  placeholder="Train Name"
                  value={form[key].name}
                  onChange={(e) => updateTrain(key, 'name', e.target.value)}
                  className={`${INPUT_CLASS} sm:col-span-2`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  maxLength={5}
                  required
                  placeholder="From (e.g. PNBE)"
                  value={form[key].from}
                  onChange={(e) => updateTrain(key, 'from', e.target.value)}
                  className={`${INPUT_CLASS} uppercase font-mono`}
                />
                <input
                  type="text"
                  maxLength={5}
                  required
                  placeholder="To (e.g. NDLS)"
                  value={form[key].to}
                  onChange={(e) => updateTrain(key, 'to', e.target.value)}
                  className={`${INPUT_CLASS} uppercase font-mono`}
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 disabled:opacity-60 disabled:cursor-not-allowed px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 transition cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Evaluating Connection Risk...
            </>
          ) : (
            <>
              Protect Connection
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </section>
  );
}
