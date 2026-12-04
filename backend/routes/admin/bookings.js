import { Router } from 'express';
import { Booking, AdminActivity, TrekPackage } from '../../db.js';
import { requireAdmin } from '../../auth.js';
import { sendAdminBookingAlert, sendBookingStatusEmail, sendRefundNotificationEmail } from '../../notifications.js';
import { createEsewaPaymentLink } from '../../esewa.js';
import { createKhaltiPaymentLink, isKhaltiConfigured } from '../../khalti.js';
import logger from '../../logger.js';
import { notifyWaitlistForDeparture } from '../../waitlist.js';
import { createStripePaymentLink, refundStripePayment } from '../../stripe.js';
import { readStoredFile } from '../../mediaStorage.js';

const router = Router();

router.patch('/:id/permits', requireAdmin, async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking request was not found.' });
    const { permit_type, status, reference = '', note = '' } = req.body || {};
    const allowedTypes = ['TIMS', 'national_park', 'conservation_area', 'restricted_area', 'other'];
    const allowedStatuses = ['not_started', 'in_progress', 'submitted', 'approved', 'rejected'];
    if (!allowedTypes.includes(permit_type) || !allowedStatuses.includes(status)) return res.status(400).json({ message: 'Permit type or status is invalid.' });
    const existing = booking.permit_statuses.find((permit) => permit.permit_type === permit_type);
    const value = { permit_type, status, reference: String(reference).slice(0, 120), note: String(note).slice(0, 500), updated_at: new Date() };
    if (existing) Object.assign(existing, value); else booking.permit_statuses.push(value);
    await booking.save();
    await recordActivity(booking, 'booking.permit', `${permit_type}: ${status}`);
    return res.json({ permits: booking.permit_statuses });
  } catch (error) { return next(error); }
});

router.get('/:id/documents/:documentId', requireAdmin, async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id).select('private_documents');
    const document = booking?.private_documents.find((item) => item.document_id === req.params.documentId);
    if (!document) return res.status(404).json({ message: 'Document was not found.' });
    const contents = await readStoredFile(document.storage_name);
    return res.type(document.content_type).set({ 'Cache-Control': 'private, no-store', 'Content-Disposition': `attachment; filename="${document.document_id}.${document.content_type === 'application/pdf' ? 'pdf' : 'webp'}"`, 'X-Content-Type-Options': 'nosniff' }).send(contents);
  } catch (error) { return next(error); }
});

async function recordActivity(booking, action, details = '') {
  try {
    await AdminActivity.create({
      action,
      booking_reference: booking?.booking_reference || '',
      booking_id: booking?.id || '',
      details,
    });
  } catch (error) {
    logger.error({ err: error }, 'Could not save admin booking activity');
  }
}

async function notifyAdmin(booking, preference, event) {
  const { Admin } = await import('../../db.js');
  const admin = await Admin.findOne().select('email notification_preferences');
  if (!admin?.notification_preferences?.[preference]) return { status: 'disabled' };
  const result = await sendAdminBookingAlert(booking, { event, recipient: admin.email });
  await recordActivity(booking, `notification.${event}`, `Admin email: ${result.status}`);
  return result;
}

// GET /api/admin/bookings — with pagination, search, filter
router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const status = req.query.status;
    const search = String(req.query.search || '').trim();
    const dateFrom = req.query.date_from;
    const dateTo = req.query.date_to;

    const filter = {};

    // Status filter
    if (['pending', 'confirmed', 'cancelled'].includes(status)) {
      filter.status = status;
    }

    // Date range filter
    if (dateFrom || dateTo) {
      filter.created_at = {};
      if (dateFrom) filter.created_at.$gte = new Date(dateFrom);
      if (dateTo) filter.created_at.$lte = new Date(`${dateTo}T23:59:59.999Z`);
    }

    // Search filter — across name, email, phone, trek, reference
    if (search) {
      const searchRegex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { customer_name: searchRegex },
        { customer_email: searchRegex },
        { customer_phone: searchRegex },
        { trek_name: searchRegex },
        { booking_reference: searchRegex },
      ];
    }

    const [bookings, total] = await Promise.all([
      Booking.find(filter).sort({ created_at: -1 }).skip(skip).limit(limit),
      Booking.countDocuments(filter),
    ]);

    return res.json({
      bookings: bookings.map((b) => b.toJSON()),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/admin/bookings/:id
router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['pending', 'confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Unsupported booking status.' });
    }
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking request was not found.' });

    const changed = booking.status !== status;
    const previousStatus = booking.status;
    booking.status = status;
    await booking.save();
    if (changed) await recordActivity(booking, 'booking.status', `Status changed from ${previousStatus} to ${status}`);
    if (changed && status === 'cancelled') {
      const trek = await TrekPackage.findOne({ name: booking.trek_name }).select('_id');
      if (trek) await notifyWaitlistForDeparture(trek._id, booking.start_date);
    }

    let notification = { status: 'unchanged', payment_status: booking.payment_status };
    if (changed && ['confirmed', 'cancelled'].includes(status)) {
      if (status === 'cancelled') {
        try { await notifyAdmin(booking, 'cancellation', 'cancelled'); } catch (e) {
          req.log.error({ err: e }, 'Cancellation admin alert failed');
        }
      }
      let payment = { status: 'not_needed' };
      let paymentOptions = [];
      if (status === 'confirmed') {
        try {
          if (booking.paid_amount > 0) {
            // Partial payment — offer remaining via eSewa
            const esewa = await createEsewaPaymentLink(booking);
            if (esewa.status === 'ready') paymentOptions.push({ label: 'Pay remaining balance via eSewa', amount: esewa.amount, url: esewa.url });
            // Also offer Khalti if configured
            if (isKhaltiConfigured()) {
              const khalti = await createKhaltiPaymentLink(booking);
              if (khalti.status === 'ready') paymentOptions.push({ label: 'Pay remaining balance via Khalti', amount: khalti.amount, url: khalti.url });
            }
            payment = paymentOptions[0] ?? { status: 'failed' };
          } else {
            // First payment — offer deposit and full via eSewa
            const esewaDeposit = await createEsewaPaymentLink(booking, { paymentMethod: 'deposit', keepExistingPending: true });
            const esewaFull = await createEsewaPaymentLink(booking, { paymentMethod: 'full', keepExistingPending: true });
            if (esewaDeposit.status === 'ready') paymentOptions.push({ label: 'Pay 20% deposit via eSewa', amount: esewaDeposit.amount, url: esewaDeposit.url });
            if (esewaFull.status === 'ready') paymentOptions.push({ label: 'Pay in full via eSewa', amount: esewaFull.amount, url: esewaFull.url });
            // Khalti deposit option
            if (isKhaltiConfigured()) {
              const khaltiDeposit = await createKhaltiPaymentLink(booking, { paymentMethod: 'deposit' });
              const khaltiFull = await createKhaltiPaymentLink(booking, { paymentMethod: 'full' });
              if (khaltiDeposit.status === 'ready') paymentOptions.push({ label: 'Pay 20% deposit via Khalti', amount: khaltiDeposit.amount, url: khaltiDeposit.url });
              if (khaltiFull.status === 'ready') paymentOptions.push({ label: 'Pay in full via Khalti', amount: khaltiFull.amount, url: khaltiFull.url });
            }
            payment = paymentOptions.length ? { status: 'ready', url: paymentOptions[0].url, amount: paymentOptions[0].amount } : { status: 'failed' };
          }
        } catch (e) {
          req.log.error({ err: e }, 'Could not create payment links');
          payment = { status: 'failed' };
        }
      }
      try {
        const email = await sendBookingStatusEmail(booking, { paymentUrl: payment.url, paymentAmount: payment.amount, paymentOptions });
        notification = { status: email.status, payment_status: payment.status, payment_amount: payment.amount, payment_url: payment.url, payment_options: paymentOptions };
        await recordActivity(booking, 'notification.booking_status', `Customer email: ${email.status}`);
      } catch (e) {
        req.log.error({ err: e }, 'Booking status email failed');
        notification = { status: 'failed', payment_status: payment.status, payment_amount: payment.amount, payment_url: payment.url, payment_options: paymentOptions };
        await recordActivity(booking, 'notification.booking_status', 'Customer email: failed');
      }
    }
    return res.json({ ...booking.toJSON(), notification });
  } catch (error) {
    return next(error);
  }
});

// POST /api/admin/bookings/:id/payment-link
router.post('/:id/payment-link', requireAdmin, async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking request was not found.' });
    if (booking.status !== 'confirmed') return res.status(409).json({ message: 'Confirm the booking before sending a payment link.' });
    if (booking.payment_status === 'paid') return res.status(409).json({ message: 'This booking is already fully paid.' });

    const paymentMethod = req.body?.payment_method === 'full' ? 'full' : 'deposit';
    const provider = ['khalti', 'stripe'].includes(req.body?.provider) ? req.body.provider : 'esewa';
    const currency = ['USD', 'EUR'].includes(String(req.body?.currency || '').toUpperCase()) ? String(req.body.currency).toUpperCase() : 'USD';

    let payment;
    if (provider === 'stripe') {
      payment = await createStripePaymentLink(booking, { paymentMethod, currency });
      if (payment.status === 'not_configured') return res.status(503).json({ message: 'Stripe is unavailable or the selected exchange rate has not been configured.' });
    } else if (provider === 'khalti') {
      if (!isKhaltiConfigured()) return res.status(503).json({ message: 'Khalti is not configured. Set KHALTI_SECRET_KEY in backend/.env.' });
      payment = await createKhaltiPaymentLink(booking, { paymentMethod });
    } else {
      const { isEsewaConfigured } = await import('../../esewa.js');
      if (!isEsewaConfigured()) return res.status(503).json({ message: 'eSewa is not configured. Set its merchant values in backend/.env.' });
      payment = await createEsewaPaymentLink(booking, { paymentMethod });
    }

    if (payment.status !== 'ready') return res.status(503).json({ message: `${provider === 'khalti' ? 'Khalti' : 'eSewa'} payment link could not be created.` });

    let email;
    try {
      const paymentLabel = booking.paid_amount > 0
        ? `Pay remaining balance via ${provider === 'khalti' ? 'Khalti' : 'eSewa'}`
        : paymentMethod === 'full'
          ? `Pay in full via ${provider === 'khalti' ? 'Khalti' : 'eSewa'}`
          : `Pay 20% deposit via ${provider === 'khalti' ? 'Khalti' : 'eSewa'}`;
      const stripeLabel = provider === 'stripe' ? `Pay ${paymentMethod === 'full' ? 'in full' : '20% deposit'} via card (${payment.currency})` : paymentLabel;
      email = await sendBookingStatusEmail(booking, { paymentOptions: [{ label: stripeLabel, amount: payment.amount, display_amount: payment.currency_amount ? `${payment.currency} ${payment.currency_amount}` : '', url: payment.url }] });
    } catch (e) {
      req.log.error({ err: e }, 'Payment link email failed');
      email = { status: 'failed' };
    }
    await recordActivity(booking, 'payment.link', `Payment link (${provider}) email: ${email.status}`);
    return res.json({ ...booking.toJSON(), notification: { status: email.status, payment_status: payment.status, payment_amount: payment.amount, payment_url: payment.url } });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/refund', requireAdmin, async (req, res, next) => {
  try {
    const amount = Number(req.body?.amount);
    const provider = req.body?.provider === 'stripe' ? 'stripe' : 'manual';
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    if (!Number.isSafeInteger(amount) || amount < 1) return res.status(400).json({ message: 'Refund amount must be a positive whole NPR amount.' });
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking request was not found.' });
    if (amount > booking.paid_amount) return res.status(409).json({ message: 'Refund amount cannot exceed the recorded amount paid.' });
    let providerRefund = null;
    if (provider === 'stripe') providerRefund = await refundStripePayment(booking, amount);
    const refund = { amount, currency: 'NPR', provider, provider_refund_id: providerRefund?.id || '', reason, status: providerRefund ? 'submitted' : 'recorded', created_at: new Date(), admin_id: String(req.admin.sub) };
    booking.refund_records.push(refund);
    booking.paid_amount -= amount;
    booking.payment_status = booking.paid_amount >= booking.grand_total ? 'paid' : booking.paid_amount > 0 ? 'partially_paid' : 'unpaid';
    await booking.save();
    await recordActivity(booking, 'booking.refund', `${provider} refund recorded: NPR ${amount}${reason ? `; ${reason}` : ''}`);
    let email = { status: 'not_configured' };
    try { email = await sendRefundNotificationEmail(booking, refund); } catch (error) { req.log.error({ err: error, bookingId: booking.id }, 'Refund notification failed'); email = { status: 'failed' }; }
    return res.status(201).json({ ...booking.toJSON(), refund_notification: email.status });
  } catch (error) { return next(error); }
});

export default router;
