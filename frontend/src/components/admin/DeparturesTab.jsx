import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, RefreshCw, Users } from 'lucide-react';
import { fetchAdminPackages } from '../../services/adminPackages';
import { fetchAdminDepartures, saveAdminDeparture, setAdminDepartureOpen } from '../../services/adminDepartures';

const localDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export default function DeparturesTab() {
  const [packages, setPackages] = useState([]);
  const [departures, setDepartures] = useState([]);
  const [form, setForm] = useState({ trek_id: '', start_date: '', capacity: '12' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [packageRows, departureRows] = await Promise.all([fetchAdminPackages(), fetchAdminDepartures()]);
      setPackages(packageRows.filter((item) => item.status === 'active'));
      setDepartures(departureRows);
      setForm((old) => ({ ...old, trek_id: old.trek_id || packageRows.find((item) => item.status === 'active')?.id || '' }));
    } catch (requestError) {
      setError(requestError.message || 'Could not load trek departures.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const grouped = useMemo(() => departures.reduce((map, item) => {
    const month = item.start_date.slice(0, 7);
    map.set(month, [...(map.get(month) || []), item]);
    return map;
  }, new Map()), [departures]);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const updated = await saveAdminDeparture({ ...form, capacity: Number(form.capacity) });
      const updatedId = updated._id || updated.id;
      setDepartures((current) => [...current.filter((item) => (item._id || item.id) !== updatedId && !(String(item.trek_id) === String(updated.trek_id) && item.start_date === updated.start_date)), updated].sort((a, b) => a.start_date.localeCompare(b.start_date)));
      setNotice(`${updated.trek_name} departure saved for ${updated.start_date}.`);
      setForm((old) => ({ ...old, start_date: '' }));
    } catch (requestError) { setError(requestError.message || 'Could not save departure.'); }
    finally { setSaving(false); }
  };

  const toggle = async (departure) => {
    setError(''); setNotice('');
    try {
      const updated = await setAdminDepartureOpen(departure._id || departure.id, !departure.is_open);
      setDepartures((current) => current.map((item) => (item._id || item.id) === (updated._id || updated.id) ? updated : item));
    } catch (requestError) { setError(requestError.message || 'Could not update availability.'); }
  };

  return <section className="p-4 sm:p-6">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">Trek departures</h2><p className="mt-1 text-sm text-slate-500">Set dates and seat limits. Closed or full dates cannot accept new bookings.</p></div><button onClick={refresh} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} />Refresh</button></div>
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    <form onSubmit={submit} className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[minmax(0,1fr)_180px_130px_auto] sm:items-end">
      <label className="text-xs font-semibold text-slate-600">Trek package<select required value={form.trek_id} onChange={(event) => setForm({ ...form, trek_id: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">Choose a trek</option>{packages.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Start date<input required type="date" min={localDate()} value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">Seat capacity<input required type="number" min="1" max="100" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" /></label>
      <button disabled={saving || !packages.length} className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Add departure'}</button>
    </form>
    {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading departures…</p> : !departures.length ? <div className="rounded-2xl border border-dashed border-slate-300 py-12 text-center"><CalendarDays className="mx-auto text-slate-400" /><p className="mt-3 text-sm text-slate-600">No departure dates set up yet.</p></div> : <div className="space-y-7">{[...grouped.entries()].map(([month, items]) => <section key={month}><h3 className="mb-3 font-semibold text-slate-800">{new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h3><div className="grid gap-3 lg:grid-cols-2">{items.map((item) => { const id = item._id || item.id; return <article key={id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4"><div><p className="font-semibold text-slate-900">{item.trek_name}</p><p className="mt-1 text-sm text-slate-500">{new Date(`${item.start_date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</p><p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600"><Users size={14} />{item.booked} booked · {item.available} available of {item.capacity}</p></div><div className="flex items-center gap-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.is_open && item.available > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{item.is_open && item.available > 0 ? 'Open' : item.available === 0 ? 'Full' : 'Closed'}</span><button onClick={() => toggle(item)} disabled={item.available === 0 && !item.is_open} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40">{item.is_open ? 'Close' : 'Reopen'}</button></div></article>; })}</div></section>)}</div>}
  </section>;
}
