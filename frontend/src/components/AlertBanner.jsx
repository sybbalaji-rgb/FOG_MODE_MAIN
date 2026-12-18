import { MessageSquareText, Smartphone, Eye } from 'lucide-react';

const DEFAULT_RISK = {
  level: 'MODERATE',
  riskScore: 62,
  remainingBufferMins: 29,
};

const DEFAULT_JOURNEY = {
  pnr: '4528193047',
  phone: '+91 9876543210',
  train1: { number: '12309', from: 'PNBE', to: 'NDLS' },
  train2: { number: '12005', from: 'NDLS', to: 'CDG' },
};

function buildAlertMessage(risk, journey) {
  const level = risk?.level || 'LOW';
  const pnr = journey?.pnr || '4528193047';
  const t1 = journey?.train1?.number || 'Train 1';
  const t2 = journey?.train2?.number || 'Train 2';
  const hub = journey?.train1?.to || journey?.train2?.from || 'Junction';
  const buffer = risk?.remainingBufferMins ?? 0;
  const score = risk?.riskScore ?? 0;

  if (level === 'CRITICAL') {
    return `[FOG MODE CRITICAL] PNR ${pnr}: ${t1} delayed; ${hub} transfer buffer down to ${buffer}m (Risk ${score}/100). Book IRCTC backup for ${t2} or file TDR before departure.`;
  }

  if (level === 'MODERATE') {
    return `[FOG MODE ALERT] PNR ${pnr}: Fog slowing ${t1}. Remaining buffer at ${hub} is ${buffer}m (Risk ${score}/100). Monitor ${t2} platform & backup options on RailOne.`;
  }

  return `[FOG MODE SAFE] PNR ${pnr}: Connection ${t1} -> ${t2} at ${hub} looks healthy with ${buffer}m buffer (Risk ${score}/100). Have a safe journey!`;
}

const ACCENT_BY_LEVEL = {
  LOW: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  MODERATE: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  CRITICAL: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
};

export default function AlertBanner({
  risk = DEFAULT_RISK,
  journey = DEFAULT_JOURNEY,
  phone,
}) {
  const level = ACCENT_BY_LEVEL[risk?.level] ? risk.level : 'LOW';
  const recipient = phone || journey?.phone || '+91 9876543210';
  const message = buildAlertMessage(risk, journey);

  const timestamp = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <section className="rounded-2xl bg-slate-900/70 backdrop-blur-xl border border-slate-700/60 p-4 sm:p-5 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-lg border ${ACCENT_BY_LEVEL[level]}`}
          >
            <MessageSquareText className="h-4 w-4" />
          </div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            AWS SNS / SMS Alert Dispatch
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-400 font-mono">
            <Smartphone className="h-3.5 w-3.5 text-slate-500" />
            {recipient}
          </span>
          <span className="text-slate-600">&bull;</span>
          <span className="text-slate-400 font-mono">{timestamp}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 border border-slate-600/60 px-2 py-0.5 text-[11px] font-medium text-slate-300">
            <Eye className="h-3 w-3 text-sky-400" />
            Preview Mode
          </span>
        </div>
      </div>

      <div className="rounded-xl bg-slate-950/75 border border-slate-700/50 px-4 py-3 text-xs sm:text-sm text-slate-200 leading-relaxed font-mono">
        {message}
      </div>
    </section>
  );
}
