import React from 'react';
export default function StatCard({ title, value, icon: Icon, detail, tone = 'emerald' }) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    amber: 'bg-amber-50 text-amber-700 ring-amber-100',
    blue: 'bg-sky-50 text-sky-700 ring-sky-100',
    violet: 'bg-violet-50 text-violet-700 ring-violet-100',
  };
  return (
    <div className="group flex min-w-0 items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:p-5">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold uppercase tracking-wide text-slate-500 sm:text-sm">{title}</p>
        <h3 className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{value}</h3>
        {detail && <p className="mt-1.5 line-clamp-1 text-xs text-slate-500">{detail}</p>}
      </div>
      <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1 transition-transform duration-300 group-hover:scale-105 sm:h-12 sm:w-12 ${tones[tone] || tones.emerald}`}>
        <Icon size={21} />
      </div>
    </div>
  );
}
