export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
      {/* Subtle top status indicator */}
      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="h-4 w-40 rounded-md bg-slate-200/80 animate-pulse" />
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
          <svg
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin text-emerald-600"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-85"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>
          <span>Načítám vaši BONUSLY peněženku…</span>
        </div>
      </div>

      {/* Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-slate-200">
        <div className="space-y-2.5">
          <div className="h-8 w-56 rounded-lg bg-slate-200 animate-pulse" />
          <div className="h-4 w-72 rounded-md bg-slate-200/70 animate-pulse" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-36 rounded-xl bg-emerald-200/70 animate-pulse" />
          <div className="h-9 w-28 rounded-xl bg-slate-200/80 animate-pulse" />
          <div className="h-9 w-24 rounded-xl bg-slate-200/70 animate-pulse" />
        </div>
      </div>

      {/* 3 KPI Cards skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-32 rounded bg-slate-200 animate-pulse" />
              <div className="h-7 w-7 rounded-lg bg-slate-100 animate-pulse" />
            </div>
            <div className="h-9 w-36 rounded-lg bg-slate-200 animate-pulse" />
            <div className="h-3 w-full rounded bg-slate-100 animate-pulse" />
          </div>
        ))}
      </div>

      {/* Referral Card skeleton */}
      <div className="mb-10 rounded-2xl bg-navy p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="h-5 w-48 rounded-full bg-white/10 animate-pulse" />
            <div className="h-7 w-72 max-w-full rounded-lg bg-white/15 animate-pulse" />
            <div className="h-4 w-96 max-w-full rounded bg-white/10 animate-pulse" />
          </div>
          <div className="h-24 w-full lg:w-80 rounded-xl bg-white/10 animate-pulse" />
        </div>
      </div>

      {/* Main Grid: Cashout Form + History Table skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="h-5 w-40 rounded bg-slate-200 animate-pulse" />
          <div className="h-10 w-full rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-10 w-full rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-11 w-full rounded-xl bg-emerald-200/70 animate-pulse" />
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="h-5 w-48 rounded bg-slate-200 animate-pulse" />
            <div className="h-4 w-24 rounded bg-slate-100 animate-pulse" />
          </div>
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-44 rounded bg-slate-200 animate-pulse" />
                  <div className="h-3 w-28 rounded bg-slate-100 animate-pulse" />
                </div>
                <div className="h-4 w-16 rounded bg-emerald-100 animate-pulse" />
                <div className="h-6 w-20 rounded-full bg-slate-100 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
