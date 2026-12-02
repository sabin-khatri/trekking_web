import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchAdminActivity } from '../../services/adminBookings';

export default function HistoryTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setItems(await fetchAdminActivity()); }
    catch (requestError) { setError(requestError.message || 'Could not load activity history.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadHistory(); }, [loadHistory]);

  return (
    <section className="p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold text-slate-900">Activity history</h2><p className="mt-1 text-sm text-slate-500">Recent booking notifications and attributed admin changes.</p></div><button onClick={loadHistory} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} />Refresh</button></div>
      {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button onClick={loadHistory} className="ml-2 font-semibold underline">Try again</button></div>}
      {loading && <p className="py-12 text-center text-sm text-slate-500" role="status">Loading activity...</p>}
      {!loading && !error && items.length === 0 && <p className="mt-5 rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">No activity recorded yet.</p>}
      {!loading && !error && items.length > 0 && <div className="mt-5 divide-y divide-slate-100 rounded-2xl border border-slate-100">{items.map((item) => <article key={item._id} className="flex flex-wrap items-start justify-between gap-3 p-4"><div><p className="font-semibold text-slate-800">{String(item.action || 'Activity').replaceAll('.', ' ').replaceAll('_', ' ')}</p><p className="mt-1 text-sm text-slate-500">{item.details || '—'}</p>{item.actor_email && <p className="mt-1 text-xs text-slate-500">Changed by {item.actor_email}</p>}{item.entity_id && <p className="mt-1 font-mono text-xs text-slate-500">{item.entity_type || 'Record'} {item.entity_id}</p>}{Object.keys(item.changes || {}).length > 0 && <p className="mt-1 break-words text-xs text-slate-500">Changes: {Object.entries(item.changes).map(([field, value]) => `${field} = ${JSON.stringify(value)}`).join('; ')}</p>}{item.booking_reference && <p className="mt-1 font-mono text-xs text-slate-500">Booking {item.booking_reference}</p>}</div><time className="text-xs text-slate-500">{item.created_at ? new Date(item.created_at).toLocaleString() : '—'}</time></article>)}</div>}
    </section>
  );
}
