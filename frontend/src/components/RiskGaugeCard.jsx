import {
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  ExternalLink,
  FileWarning,
  Train,
} from 'lucide-react';
import {
  getRailOneUrl,
  getIrctcBookingUrl,
  getTdrFilingUrl,
  openExternalLink,
} from '../utils/bookingRedirect';

const DEFAULT_RISK = {
  level: 'MODERATE',
  riskScore: 62,
  remainingBufferMins: 29,
  effectiveTrain1Delay: 61,
  netDelay: 61,
  recommendation:
    'Transfer buffer is tightening due to moderate fog. Keep RailOne live tracking open and review backup trains from NDLS to CDG.',
};

const DEFAULT_JOURNEY = {
  pnr: '4528193047',
  train1: { number: '12309', name: 'RJPB Tejas Rajdhani', from: 'PNBE', to: 'NDLS' },
  train2: { number: '12005', name: 'Kalka Shatabdi Exp', from: 'NDLS', to: 'CDG' },
  scheduledBufferMins: 90,
};

const RISK_STYLES = {
  LOW: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    stroke: '#10b981',
    text: 'text-emerald-400',
    Icon: ShieldCheck,
    label: 'LOW RISK',
  },
  MODERATE: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    stroke: '#f59e0b',
    text: 'text-amber-400',
    Icon: AlertTriangle,
    label: 'MODERATE RISK',
  },
  CRITICAL: {
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    stroke: '#f43f5e',
    text: 'text-rose-400',
    Icon: ShieldAlert,
    label: 'CRITICAL RISK',
  },
};

export default function RiskGaugeCard({
  risk = DEFAULT_RISK,
  journey = DEFAULT_JOURNEY,
}) {
  const level = RISK_STYLES[risk?.level] ? risk.level : 'LOW';
  const theme = RISK_STYLES[level];
  const StatusIcon = theme.Icon;

  const score = Math.max(0, Math.min(100, Number(risk?.riskScore ?? 0)));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;

  const isCritical = level === 'CRITICAL';

  return (
    <section className="rounded-2xl bg-slate-900/70 backdrop-blur-xl border border-slate-700/60 p-5 sm:p-6 shadow-xl space-y-5">
      {/* Header & Risk Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Connection Risk Assessment
          </h2>
          <p className="text-xs text-slate-400">
            {journey?.train1?.from || 'Leg 1'} &rarr;{' '}
            {journey?.train1?.to || 'Hub'} &rarr;{' '}
            {journey?.train2?.to || 'Dest'}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${theme.badge}`}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          {theme.label}
        </span>
      </div>

      {/* Circular Gauge + Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        {/* SVG Circular Progress Gauge */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center">
          <div className="relative h-36 w-36 flex items-center justify-center">
            <svg className="h-36 w-36 -rotate-90" viewBox="0 0 128 128">
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="transparent"
                stroke="rgba(51, 65, 85, 0.55)"
                strokeWidth="10"
              />
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="transparent"
                stroke={theme.stroke}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-3xl font-bold font-mono ${theme.text}`}>
                {score}
              </span>
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                Risk / 100
              </span>
            </div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="sm:col-span-7 grid grid-cols-1 gap-2.5">
          <div className="flex items-center justify-between rounded-xl bg-slate-950/55 border border-slate-700/50 px-4 py-2.5">
            <span className="text-xs text-slate-400">Remaining Buffer</span>
            <span
              className={`text-sm font-semibold font-mono ${
                (risk?.remainingBufferMins ?? 0) <= 15
                  ? 'text-rose-400'
                  : 'text-slate-100'
              }`}
            >
              {risk?.remainingBufferMins ?? 0} mins
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-950/55 border border-slate-700/50 px-4 py-2.5">
            <span className="text-xs text-slate-400">
              Effective Train 1 Delay (Fog)
            </span>
            <span className="text-sm font-semibold font-mono text-amber-300">
              {risk?.effectiveTrain1Delay ?? 0} mins
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-950/55 border border-slate-700/50 px-4 py-2.5">
            <span className="text-xs text-slate-400">Net Delay</span>
            <span className="text-sm font-semibold font-mono text-slate-100">
              {risk?.netDelay ?? 0} mins
            </span>
          </div>
        </div>
      </div>

      {/* Recommendation */}
      <div className="rounded-xl bg-slate-950/60 border border-slate-700/50 p-3.5 text-sm text-slate-200 leading-relaxed">
        {risk?.recommendation}
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => openExternalLink(getRailOneUrl())}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/60 px-3.5 py-2.5 text-xs font-semibold text-slate-100 transition cursor-pointer"
        >
          <Train className="h-3.5 w-3.5 text-sky-400" />
          RailOne
          <ExternalLink className="h-3 w-3 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() =>
            openExternalLink(
              getIrctcBookingUrl(journey?.train2?.from, journey?.train2?.to)
            )
          }
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 px-3.5 py-2.5 text-xs font-semibold text-sky-200 transition cursor-pointer"
        >
          IRCTC Backup
          <ExternalLink className="h-3 w-3 text-sky-300" />
        </button>

        <button
          type="button"
          onClick={() => openExternalLink(getTdrFilingUrl(journey?.pnr))}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition cursor-pointer ${
            isCritical
              ? 'bg-rose-500 hover:bg-rose-400 border-rose-400 text-white shadow-lg shadow-rose-500/30 animate-pulse'
              : 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-600/60 text-slate-200'
          }`}
        >
          <FileWarning className="h-3.5 w-3.5" />
          File TDR
          <ExternalLink className="h-3 w-3 opacity-80" />
        </button>
      </div>
    </section>
  );
}
