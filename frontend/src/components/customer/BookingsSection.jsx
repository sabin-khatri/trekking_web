import { CalendarDays, CreditCard, Search } from 'lucide-react';
import { Link } from 'react-router-dom';

const preparationTasks = [
  ['passport', 'Check passport and travel documents', 90], ['insurance', 'Arrange trekking and evacuation insurance', 60],
  ['fitness', 'Begin fitness preparation', 45], ['arrival', 'Confirm flights and arrival plans', 30],
  ['gear', 'Review clothing and equipment', 21], ['medical', 'Review vaccinations and personal medication', 14],
  ['permits', 'Confirm permits and required documents', 7], ['final-pack', 'Pack, weigh bags, and confirm meeting details', 2],
];

export default function BookingsSection({ bookings, visibleBookings, query, onQueryChange, filter, onFilterChange, onPreparation }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-semibold text-slate-900">My bookings</h2><p className="mt-1 text-sm text-slate-500">Manage your booking and trip preparation.</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-900">{bookings.length}</span></div>
      {bookings.length > 0 && <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]"><label className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search trek or reference" aria-label="Search bookings" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm" /></label><select value={filter} onChange={(event) => onFilterChange(event.target.value)} aria-label="Filter bookings by status" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="all">All statuses</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option></select></div>}
      {bookings.length === 0 ? <div className="mt-6 rounded-2xl bg-slate-50 p-8 text-center"><p className="text-sm text-slate-600">No account bookings yet.</p><Link to="/packages" className="mt-4 inline-flex rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white">Explore treks</Link><p className="mt-3 text-xs text-slate-500">Verified guest bookings with your email will appear here.</p></div>
        : visibleBookings.length === 0 ? <p className="mt-5 rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500">No bookings match this search or status.</p>
          : <div className="mt-5 divide-y divide-slate-100">{visibleBookings.map((booking) => {
            const completed = booking.prep_completed_tasks || [];
            const progress = Math.round(completed.length / preparationTasks.length * 100);
            const start = new Date(`${booking.start_date}T00:00:00`);
            return <article key={booking._id} className="py-5 first:pt-2">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-slate-900">{booking.trek_name}</h3><p className="mt-1 font-mono text-xs text-slate-500">Ref: {booking.booking_reference}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${booking.status === 'confirmed' ? 'bg-emerald-100 text-emerald-900' : booking.status === 'cancelled' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'}`}>{booking.status}</span></div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><CalendarDays size={14} />{booking.start_date} · {booking.travelers} traveler{booking.travelers === 1 ? '' : 's'}</span><span className="inline-flex items-center gap-1"><CreditCard size={14} />Rs. {Number(booking.grand_total).toLocaleString()} · {String(booking.payment_status || 'unpaid').replaceAll('_', ' ')}</span></div>
              <Link to={`/booking-status?ref=${encodeURIComponent(booking.booking_reference)}`} className="mt-3 inline-flex text-xs font-semibold text-emerald-800 underline underline-offset-2">Track this booking</Link>
              <div className="mt-5 rounded-2xl bg-slate-50 p-4"><div className="flex justify-between text-sm font-semibold text-slate-800"><span>Trip preparation</span><span>{progress}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-emerald-700 transition-all" style={{ width: `${progress}%` }} /></div><div className="mt-3 grid gap-2 sm:grid-cols-2">{preparationTasks.map(([id, label, days]) => { const due = new Date(start); due.setDate(due.getDate() - days); return <label key={id} className="flex cursor-pointer items-start gap-2 rounded-lg bg-white p-2.5 text-xs text-slate-700"><input type="checkbox" checked={completed.includes(id)} onChange={(event) => onPreparation(booking._id, id, event.target.checked)} className="mt-0.5 accent-emerald-800" /><span className={completed.includes(id) ? 'line-through opacity-60' : ''}>{label}<span className="block text-[11px] text-slate-500">Target: {Number.isNaN(due.getTime()) ? booking.start_date : due.toLocaleDateString()}</span></span></label>; })}</div></div>
            </article>;
          })}</div>}
    </section>
  );
}
