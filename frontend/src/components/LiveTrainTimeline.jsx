import { RefreshCw, TrainFront, MapPin } from 'lucide-react';

export default function LiveTrainTimeline({
  train,
  startDay,
  onStartDayChange,
  onRefresh,
  loading,
}) {
  if (!train) {
    return null;
  }

  const stops = Array.isArray(train.stops) ? train.stops : [];

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">
              {train.trainNumber} — {train.trainName}
            </h3>
            {train.source === 'rapidapi-live' && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                {train.fromCache ? 'CACHED • LIVE' : 'LIVE'}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {train.originStation && train.destinationStation
              ? `${train.originStation} → ${train.destinationStation}`
              : `${stops.length} stopping stations`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={startDay}
            onChange={(e) => onStartDayChange(Number(e.target.value))}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
          >
            <option value={0}>Today</option>
            <option value={1}>Yesterday</option>
            <option value={2}>2 Days Ago</option>
            <option value={3}>3 Days Ago</option>
            <option value={4}>4 Days Ago</option>
          </select>

          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Journey Summary Strip */}
      <div className="grid grid-cols-2 gap-3 border-b border-slate-200 bg-white px-5 py-3 sm:grid-cols-4">
        <div>
          <p className="text-[10px] font-semibold uppercase text-slate-500">Started From</p>
          <p className="truncate text-xs font-bold text-slate-900">{train.originStation || '--'}</p>
          <p className="text-[11px] text-slate-500">{train.originTime || '--:--'}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase text-slate-500">Destination</p>
          <p className="truncate text-xs font-bold text-slate-900">{train.destinationStation || '--'}</p>
          <p className="text-[11px] text-slate-500">{train.destinationTime || '--:--'}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase text-slate-500">Est. Duration</p>
          <p className="text-xs font-bold text-blue-700">{train.estimatedDuration || '--'}</p>
          <p className="text-[11px] text-slate-500">
            {train.totalDistanceKm ? `${train.totalDistanceKm} km total` : '--'}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase text-slate-500">Current Delay</p>
          <p
            className={`text-xs font-bold ${
              train.delayMinutes > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {train.delayMinutes > 0 ? `+${train.delayMinutes} mins` : 'On time'}
          </p>
          <p className="text-[11px] text-slate-500">Day {startDay + 1}</p>
        </div>
      </div>

      {/* Column Headers */}
      <div className="grid grid-cols-12 items-center border-b border-slate-200 bg-slate-100/70 px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
        <span className="col-span-3">Arrival</span>
        <span className="col-span-6 text-center">Day {startDay + 1} Route</span>
        <span className="col-span-3 text-right">Departure</span>
      </div>

      {/* 3-Column Vertical Route Timeline */}
      {stops.length === 0 ? (
        <div className="p-6 text-center text-sm text-slate-500">
          No live stops returned for this train and departure day.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {stops.map((stop, idx) => {
            const isCurrent = stop.state === 'current';
            const isPassed = stop.state === 'passed';
            const isDelayed = Number(stop.delay) > 0;
            const timeColor = isDelayed ? 'text-rose-600' : 'text-emerald-600';

            return (
              <div
                key={`${stop.code}-${idx}`}
                className={`grid grid-cols-12 items-center px-5 py-4 ${
                  isCurrent ? 'bg-blue-50/70' : 'bg-white'
                }`}
              >
                {/* Arrival */}
                <div className="col-span-3 text-left">
                  <p className="text-xs font-semibold text-slate-800">
                    {idx === 0 ? 'Start' : stop.time || '--:--'}
                  </p>
                  <p className={`text-[11px] font-semibold ${timeColor}`}>
                    {idx === 0 ? '---' : isDelayed ? `+${stop.delay}m` : stop.time || '--:--'}
                  </p>
                </div>

                {/* Vertical Track + Train Icon + Station Info */}
                <div className="relative col-span-6 flex items-center gap-3 pl-6">
                  <span
                    className={`absolute bottom-0 left-2.5 top-0 w-1 ${
                      isPassed || isCurrent ? 'bg-blue-500' : 'bg-slate-200'
                    }`}
                  />

                  <span
                    className={`relative z-10 flex shrink-0 items-center justify-center rounded-full border-2 border-white shadow-sm ${
                      isCurrent
                        ? '-ml-2.5 h-7 w-7 bg-blue-600 text-white ring-4 ring-blue-100'
                        : isPassed
                        ? '-ml-0.5 h-3.5 w-3.5 bg-blue-500'
                        : '-ml-0.5 h-3.5 w-3.5 bg-slate-300'
                    }`}
                  >
                    {isCurrent && <TrainFront className="h-3.5 w-3.5" />}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-slate-900">{stop.name}</p>
                      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                        {stop.code}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{stop.km ?? 0} km</span>
                      {stop.platform && (
                        <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                          PF {stop.platform}
                        </span>
                      )}
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          <MapPin className="h-2.5 w-2.5" />
                          Train Here
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Departure */}
                <div className="col-span-3 text-right">
                  <p className="text-xs font-semibold text-slate-800">
                    {idx === stops.length - 1 ? 'End' : stop.time || '--:--'}
                  </p>
                  <p className={`text-[11px] font-semibold ${timeColor}`}>
                    {idx === stops.length - 1
                      ? '---'
                      : isDelayed
                      ? `+${stop.delay}m`
                      : stop.time || '--:--'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Live Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs">
        <span className="font-semibold text-emerald-700">
          {train.currentStation
            ? `Currently at ${train.currentStation}`
            : 'Live status synced'}
          {train.delayMinutes > 0 ? ` • Delayed by ${train.delayMinutes} min` : ' • On time'}
        </span>
        <span className="text-slate-500">
          {train.updatedAt ? `Updated ${new Date(train.updatedAt).toLocaleTimeString()}` : ''}
        </span>
      </div>
    </div>
  );
}