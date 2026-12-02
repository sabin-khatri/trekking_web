import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Users, DollarSign, Calendar, MapPin, CheckCircle2,
  Clock, X, Mail, Phone, CreditCard, Mountain, Send, User as UserIcon
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import DetailRow from './Detailrow';

export default function BookingDetailModal({ booking, onClose, onStatusChange, onSendPaymentLink, onRecordRefund, onUpdatePermit, onDownloadDocument, statusAction = '', statusError = '', statusNotice = '', paymentUrl = '', onCopyPaymentUrl }) {
  const [paymentChoice, setPaymentChoice] = useState('deposit');
  const [provider, setProvider] = useState('esewa');
  const [currency, setCurrency] = useState('USD');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundProvider, setRefundProvider] = useState('manual');
  const [refundReason, setRefundReason] = useState('');
  const [permitType, setPermitType] = useState('TIMS'); const [permitStatus, setPermitStatus] = useState('not_started'); const [permitNote, setPermitNote] = useState('');
  if (!booking) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.97 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="bg-slate-950 px-6 py-6 sm:px-8 sm:py-7 relative overflow-hidden rounded-t-2xl">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900/40 via-slate-950 to-slate-950"></div>
            <button
              onClick={onClose}
              className="absolute top-5 right-5 sm:top-6 sm:right-6 text-slate-400 hover:text-white transition-colors z-10"
            >
              <X size={22} />
            </button>
            <div className="relative z-10 pr-8">
              <p className="text-emerald-300 text-xs font-semibold tracking-wider uppercase mb-2">Booking {booking.reference || booking.id.slice(-8).toUpperCase()}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">{booking.trek}</h2>
              <div className="mt-3">
                <StatusBadge status={booking.status} />
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-8 space-y-8">
            <section className="rounded-xl border border-slate-200 p-4"><h3 className="font-semibold text-slate-900">Permit tracking</h3><div className="mt-3 flex flex-wrap gap-2"><select value={permitType} onChange={(e) => setPermitType(e.target.value)} aria-label="Permit type" className="rounded-lg border border-slate-200 bg-white p-2 text-sm">{['TIMS','national_park','conservation_area','restricted_area','other'].map((type) => <option key={type} value={type}>{type.replaceAll('_',' ')}</option>)}</select><select value={permitStatus} onChange={(e) => setPermitStatus(e.target.value)} aria-label="Permit status" className="rounded-lg border border-slate-200 bg-white p-2 text-sm">{['not_started','in_progress','submitted','approved','rejected'].map((status) => <option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}</select><input maxLength={500} value={permitNote} onChange={(e) => setPermitNote(e.target.value)} placeholder="Internal/customer note" className="min-w-0 w-full sm:w-auto sm:min-w-36 flex-1 rounded-lg border border-slate-200 p-2 text-sm" /><button type="button" onClick={() => onUpdatePermit?.(booking, permitType, permitStatus, permitNote)} className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white">Save permit</button></div>{(booking.permits || []).map((permit, index) => <p key={`${permit.permit_type}-${index}`} className="mt-2 text-xs capitalize text-slate-600">{String(permit.permit_type).replaceAll('_',' ')}: {permit.status}{permit.note ? ` · ${permit.note}` : ''}</p>)}</section>
            {booking.documents?.length > 0 && <section className="rounded-xl border border-slate-200 p-4"><h3 className="font-semibold text-slate-900">Customer documents</h3>{booking.documents.map((doc) => <div key={doc.document_id} className="mt-2 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="capitalize break-all">{doc.label}: {doc.original_name}</span><button type="button" onClick={() => onDownloadDocument?.(booking, doc.document_id)} className="font-semibold text-emerald-800 underline shrink-0">Download securely</button></div>)}</section>}

            {/* Customer info */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Customer</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <DetailRow icon={UserIcon} label="Name" value={booking.name} />
                <DetailRow icon={Mail} label="Email" value={booking.email} />
                <DetailRow icon={Phone} label="Phone" value={booking.phone} />
                <DetailRow icon={Users} label="Travelers" value={`${booking.pax} ${booking.pax > 1 ? 'People' : 'Person'}`} />
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <a href={`tel:${booking.phone}`} className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"><Phone size={15} />Call customer</a>
                <a href={`mailto:${booking.email}`} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"><Mail size={15} />Email customer</a>
              </div>
            </div>

            {booking.paidValue > 0 && <form onSubmit={(event) => { event.preventDefault(); onRecordRefund(booking, Number(refundAmount), refundProvider, refundReason); }} className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <h3 className="font-semibold text-amber-950">Refund or partial refund</h3>
              <p className="mt-1 text-xs text-amber-900">Recorded paid amount: Rs. {Number(booking.paidValue).toLocaleString()}. Stripe refunds call Stripe; eSewa/Khalti refunds are recorded for manual provider processing.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="sr-only" htmlFor="refund-amount">Refund amount in NPR</label><input id="refund-amount" required type="number" min="1" max={booking.paidValue} value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} placeholder="Amount (NPR)" className="w-36 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm" />
                <label className="sr-only" htmlFor="refund-provider">Refund provider</label><select id="refund-provider" value={refundProvider} onChange={(event) => setRefundProvider(event.target.value)} className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm"><option value="manual">Record only / eSewa / Khalti</option>{booking.stripeRefundAvailable && <option value="stripe">Refund via Stripe</option>}</select>
                <label className="sr-only" htmlFor="refund-reason">Refund note</label><input id="refund-reason" maxLength="300" value={refundReason} onChange={(event) => setRefundReason(event.target.value)} placeholder="Reason or note" className="min-w-40 flex-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm" />
                <button disabled={Boolean(statusAction) || Number(refundAmount) > booking.paidValue} className="rounded-lg bg-amber-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{statusAction === 'refund' ? 'Processing…' : 'Record refund'}</button>
              </div>
            </form>}

            <div className="border-t border-slate-100"></div>

            {/* Trip info */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Trip Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <DetailRow icon={Calendar} label="Start Date" value={booking.date} />
                <DetailRow icon={Clock} label="Duration" value={booking.duration} />
                <DetailRow icon={MapPin} label="Start Point" value={booking.startPoint} />
                <DetailRow icon={Mountain} label="Difficulty" value={booking.difficulty} />
              </div>
            </div>

            <div className="border-t border-slate-100"></div>

            {/* Payment info */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Payment</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <DetailRow icon={DollarSign} label="Total Amount" value={booking.amount} />
                <DetailRow icon={CreditCard} label="Payment Method" value={booking.paymentMethod} />
                <DetailRow icon={CheckCircle2} label="Payment Status" value={booking.paymentStatus?.replaceAll('_', ' ')} />
                <DetailRow icon={CheckCircle2} label="Paid" value={booking.paid} />
                <DetailRow icon={Clock} label="Due" value={booking.due} />
              </div>
            </div>

            {booking.notes && (
              <>
                <div className="border-t border-slate-100"></div>
                <div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Notes</h3>
                  <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 rounded-xl p-4">{booking.notes}</p>
                </div>
              </>
            )}
          </div>

          {/* Footer actions */}
          <div className="px-6 sm:px-8 py-5 bg-slate-50 rounded-b-2xl flex flex-col-reverse sm:flex-row justify-end gap-3">
            {statusError && <p role="alert" className="sm:mr-auto rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{statusError}</p>}
            {statusNotice && <p role="status" className="sm:mr-auto rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{statusNotice}</p>}
            {paymentUrl && <button type="button" onClick={onCopyPaymentUrl} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-white">Copy payment link</button>}
            <button
              onClick={onClose}
              disabled={Boolean(statusAction)}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Close
            </button>
            {booking.status === 'pending' && (
              <button disabled={Boolean(statusAction)} onClick={() => onStatusChange(booking, 'confirmed')} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors disabled:opacity-60">
                {statusAction === 'confirmed' ? 'Confirming…' : 'Confirm Booking'}
              </button>
            )}
            {booking.status === 'confirmed' && booking.paymentStatus !== 'paid' && (
              <div className="flex flex-col gap-2 sm:flex-row">
                {booking.paidValue <= 0 && <select value={paymentChoice} onChange={(event) => setPaymentChoice(event.target.value)} aria-label="Payment amount" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"><option value="deposit">20% deposit</option><option value="full">Full payment</option></select>}
                <select value={provider} onChange={(event) => setProvider(event.target.value)} aria-label="Payment provider" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700">
                  <option value="esewa">eSewa</option>
                  <option value="khalti">Khalti</option>
                  <option value="stripe">Stripe card</option>
                </select>
                {provider === 'stripe' && <select value={currency} onChange={(event) => setCurrency(event.target.value)} aria-label="Stripe payment currency" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"><option value="USD">USD</option><option value="EUR">EUR</option></select>}
                <button disabled={Boolean(statusAction)} onClick={() => onSendPaymentLink(booking, paymentChoice, provider, currency)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60">
                  <Send size={15} />{statusAction === 'payment-link' ? 'Sending…' : booking.paidValue > 0 ? 'Send balance link' : `Send ${provider === 'stripe' ? 'Stripe' : provider === 'khalti' ? 'Khalti' : 'eSewa'} Payment Link`}
                </button>
              </div>
            )}
            {booking.status !== 'cancelled' && (
              <button disabled={Boolean(statusAction)} onClick={() => onStatusChange(booking, 'cancelled')} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 transition-colors disabled:opacity-60">
                {statusAction === 'cancelled' ? 'Cancelling…' : 'Cancel Booking'}
              </button>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
