import { RefreshCw } from 'lucide-react';

export default function OverviewTab({ bookings, upcomingBookings, refreshing, onRefresh, onOpenBookings, onSelectBooking }) {
  const pendingCount = bookings.filter((booking) => booking.status === 'pending').length;
  const outstanding = bookings
    .filter((booking) => booking.status !== 'cancelled')
    .reduce((total, booking) => total + Math.max(0, booking.amountValue - booking.paidValue), 0);

  return (
    <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.2fr_0.8fr]">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-xl font-semibold text-slate-900">Booking overview</h2><p className="mt-1 text-sm text-slate-500">Quick actions for the work that needs attention.</p></div>
          <button onClick={onRefresh} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"><RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />Refresh</button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button onClick={() => onOpenBookings('pending')} className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left transition hover:border-amber-400"><span className="text-xs font-bold uppercase tracking-wider text-amber-800">Needs review</span><strong className="mt-2 block text-3xl text-slate-900">{pendingCount}</strong><span className="mt-1 block text-sm text-slate-600">Open pending bookings →</span></button>
          <button onClick={() => onOpenBookings('payment:due')} className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-left transition hover:border-blue-400"><span className="text-xs font-bold uppercase tracking-wider text-blue-800">Payment due</span><strong className="mt-2 block text-2xl text-slate-900">Rs. {outstanding.toLocaleString()}</strong><span className="mt-1 block text-sm text-slate-600">Review outstanding payments →</span></button>
        </div>
        <h3 className="mt-7 text-sm font-semibold text-slate-800">Upcoming confirmed trips</h3>
        {upcomingBookings.length ? <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-100">{upcomingBookings.map((booking) => <button key={booking.id} onClick={() => onSelectBooking(booking)} className="flex w-full flex-wrap items-center justify-between gap-2 p-4 text-left hover:bg-slate-50"><span><strong className="block text-sm text-slate-900">{booking.trek}</strong><span className="text-xs text-slate-500">{booking.name} · {booking.reference || booking.id.slice(-8).toUpperCase()}</span></span><span className="text-sm font-semibold text-emerald-800">{booking.date}</span></button>)}</div> : <p className="mt-3 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">No upcoming confirmed trips yet.</p>}
      </section>
      <aside className="rounded-2xl bg-slate-50 p-5"><h3 className="font-semibold text-slate-900">Booking status</h3><p className="mt-1 text-sm text-slate-500">Select a status to open matching bookings.</p><div className="mt-4 space-y-2">{[['pending', 'Pending'], ['confirmed', 'Confirmed'], ['cancelled', 'Cancelled']].map(([status, label]) => <button key={status} onClick={() => onOpenBookings(status)} className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-sm hover:ring-1 hover:ring-emerald-300"><span className="text-slate-700">{label}</span><span className="font-bold text-slate-900">{bookings.filter((booking) => booking.status === status).length}</span></button>)}</div><button onClick={() => onOpenBookings('all')} className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900">View all bookings</button></aside>
    </div>
  );
}
