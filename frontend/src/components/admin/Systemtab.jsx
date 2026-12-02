import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, LoaderCircle, RefreshCw, ServerCog } from 'lucide-react';
import { fetchAdminReadiness } from '../../services/adminSettings';

const labels = {
  database: 'MongoDB database',
  admin: 'Admin account',
  email: 'Email notifications (SMTP)',
  payment: 'eSewa payment setup',
  deployment: 'Production URLs',
  security: 'Production JWT secret',
};

export default function SystemTab() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchAdminReadiness());
    } catch (requestError) {
      setError(requestError.message || 'Could not load system readiness.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <section className="space-y-6 p-4 sm:p-6" aria-labelledby="system-readiness-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="system-readiness-title" className="text-lg font-semibold text-slate-900">System readiness</h2>
          <p className="mt-1 text-sm text-slate-500">Check setup before accepting live bookings or payments.</p>
        </div>
        <button type="button" onClick={refresh} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          {loading ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={15} />} Refresh status
        </button>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
      {loading && !data && <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" />Checking configuration…</div>}

      {data && <>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(data.checks).map(([key, check]) => {
            const Icon = check.ready ? CheckCircle2 : CircleAlert;
            return <article key={key} className={`rounded-2xl border p-4 ${check.ready ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50/60'}`}>
              <div className="flex items-center gap-2"><Icon size={17} className={check.ready ? 'text-emerald-700' : 'text-amber-700'} /><h3 className="text-sm font-semibold text-slate-900">{labels[key]}</h3></div>
              <p className="mt-2 text-xs leading-5 text-slate-600">{check.detail}</p>
              <p className={`mt-2 text-xs font-bold uppercase tracking-wide ${check.ready ? 'text-emerald-800' : 'text-amber-800'}`}>{check.ready ? 'Ready' : 'Needs setup'}</p>
            </article>;
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700"><ServerCog size={19} /></span><div><p className="text-xs text-slate-500">Saved booking requests</p><p className="text-xl font-bold text-slate-900">{data.counts.bookings}</p></div></div>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><CheckCircle2 size={19} /></span><div><p className="text-xs text-slate-500">Newsletter subscribers</p><p className="text-xl font-bold text-slate-900">{data.counts.newsletterSubscribers}</p></div></div>
        </div>
        <p className="text-xs text-slate-400">Last checked: {new Date(data.checkedAt).toLocaleString()}</p>
      </>}
    </section>
  );
}
