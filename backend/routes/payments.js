import { Router } from 'express';
import {
  createEsewaPaymentLink,
  markEsewaFailure,
  paymentResultUrl,
  renderEsewaCheckout,
  verifyEsewaSuccess,
} from '../esewa.js';
import {
  createKhaltiPaymentLink,
  verifyKhaltiPayment,
  khaltiPaymentResultUrl,
  isKhaltiConfigured,
} from '../khalti.js';
import { Booking } from '../db.js';
import { sendAdminBookingAlert, sendPaymentConfirmationEmail } from '../notifications.js';
import logger from '../logger.js';
import { getStripe, reconcileStripeSession } from '../stripe.js';
import { createAdminNotification } from '../adminNotifications.js';

const router = Router();

async function notifyPaymentReceived(booking, { amount, provider, referenceId }) {
  const { Admin, AdminActivity } = await import('../db.js');

  // Reload booking to get updated paid_amount
  const refreshed = await Booking.findById(booking._id);
  await createAdminNotification('payment_received', 'Payment received', `${provider} payment recorded for ${refreshed?.booking_reference || 'booking'}.`, refreshed?.id || '').catch((error) => logger.error({ err: error }, 'Payment notification record failed'));

  // 1. Notify admin
  const admin = await Admin.findOne().select('email notification_preferences');
  if (admin?.notification_preferences?.paymentReceived) {
    const result = await sendAdminBookingAlert(refreshed, { event: 'payment_received', recipient: admin.email });
    try {
      await AdminActivity.create({
        action: 'notification.payment_received',
        booking_reference: refreshed?.booking_reference || '',
        booking_id: refreshed?.id || '',
        details: `Admin email: ${result.status}`,
      });
    } catch { /* non-critical */ }
  }

  // 2. Send payment confirmation to customer (NEW)
  try {
    await sendPaymentConfirmationEmail(refreshed, { amount, provider, referenceId });
  } catch (e) {
    logger.error({ err: e }, 'Payment confirmation customer email failed');
  }
}

// ── eSewa Routes ──────────────────────────────────────────────────────────────

// GET /api/payments/esewa/checkout/:token
router.get('/esewa/checkout/:token', async (req, res, next) => {
  try {
    const checkout = await renderEsewaCheckout(req.params.token);
    return res.status(checkout.status).type('html').set('Cache-Control', 'no-store').send(checkout.html);
  } catch (error) {
    return next(error);
  }
});

// GET /api/payments/esewa/success
router.get('/esewa/success', async (req, res, next) => {
  try {
    const result = await verifyEsewaSuccess(req.query.data);
    if (result.status === 'paid' && !result.already_processed) {
      const booking = await Booking.findById(result.bookingId);
      if (booking) {
        const lastAttempt = booking.payment_attempts.findLast((a) => a.status === 'complete');
        try {
          await notifyPaymentReceived(booking, {
            amount: lastAttempt?.amount,
            provider: 'eSewa',
            referenceId: lastAttempt?.reference_id || '',
          });
        } catch (e) {
          logger.error({ err: e, bookingId: booking.id }, 'Payment received notifications failed');
        }
      }
    }
    const status = result.status === 'paid' ? 'success'
      : result.status === 'verification_pending' ? 'pending' : 'failed';
    return res.redirect(303, paymentResultUrl(status, result.bookingReference));
  } catch (error) {
    return next(error);
  }
});

// GET /api/payments/esewa/failure
router.get('/esewa/failure', async (req, res, next) => {
  try {
    const bookingReference = await markEsewaFailure(req.query.transaction_uuid);
    return res.redirect(303, paymentResultUrl('failed', bookingReference));
  } catch (error) {
    return next(error);
  }
});

// ── Khalti Routes ─────────────────────────────────────────────────────────────

// GET /api/payments/khalti/status — check if Khalti is configured
router.get('/khalti/status', (_req, res) => {
  res.json({ configured: isKhaltiConfigured() });
});

// GET /api/payments/khalti/verify — Khalti redirects here after payment
router.get('/khalti/verify', async (req, res, next) => {
  try {
    const { token, pidx, status } = req.query;

    // Khalti sends status=Completed or status=User canceled etc.
    if (!token || !pidx || status === 'User canceled') {
      // Find booking reference from token if possible
      const { createHash } = await import('node:crypto');
      const tokenHash = createHash('sha256').update(String(token || '')).digest('hex');
      const booking = await Booking.findOne({ 'payment_attempts.token_hash': tokenHash });
      return res.redirect(303, khaltiPaymentResultUrl('failed', booking?.booking_reference));
    }

    const result = await verifyKhaltiPayment(String(token), String(pidx));

    if (result.status === 'paid' && !result.already_processed) {
      const booking = await Booking.findById(result.bookingId);
      if (booking) {
        try {
          await notifyPaymentReceived(booking, {
            amount: result.amount,
            provider: 'Khalti',
            referenceId: result.referenceId || '',
          });
        } catch (e) {
          logger.error({ err: e, bookingId: booking.id }, 'Khalti payment notifications failed');
        }
      }
    }

    const redirectStatus = result.status === 'paid' ? 'success'
      : result.status === 'verification_pending' ? 'pending' : 'failed';
    return res.redirect(303, khaltiPaymentResultUrl(redirectStatus, result.bookingReference));
  } catch (error) {
    return next(error);
  }
});

router.get('/stripe/success', async (req, res, next) => {
  try {
    const result = await reconcileStripeSession(String(req.query.session_id || ''));
    if (result.status === 'paid' && !result.already_processed) {
      const attempt = result.booking.payment_attempts.findLast((item) => item.provider === 'stripe' && item.status === 'complete');
      await sendPaymentConfirmationEmail(result.booking, { amount: result.amount, provider: 'Stripe', referenceId: attempt?.stripe_payment_intent || '' });
    }
    const status = result.status === 'paid' ? 'success' : result.status === 'pending' ? 'pending' : 'failed';
    return res.redirect(303, paymentResultUrl(status, result.booking?.booking_reference));
  } catch (error) { return next(error); }
});

router.get('/stripe/cancel', async (req, res, next) => {
  try {
    const booking = await Booking.findOne({ 'payment_attempts.transaction_uuid': String(req.query.transaction_uuid || '') });
    if (booking) {
      const attempt = booking.payment_attempts.find((item) => item.transaction_uuid === String(req.query.transaction_uuid));
      if (attempt?.status === 'pending') { attempt.status = 'failed'; booking.payment_status = booking.paid_amount ? 'partially_paid' : 'failed'; await booking.save(); }
    }
    return res.redirect(303, paymentResultUrl('failed', booking?.booking_reference));
  } catch (error) { return next(error); }
});

router.post('/stripe/webhook', async (req, res) => {
  const stripe = getStripe();
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).json({ message: 'Stripe webhooks are not configured.' });
  let event;
  try { event = stripe.webhooks.constructEvent(req.rawBody, req.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET); }
  catch { return res.status(400).json({ message: 'Invalid Stripe webhook signature.' }); }
  if (event.type === 'checkout.session.completed') {
    try {
      const result = await reconcileStripeSession(event.data.object.id);
      if (result.status === 'paid' && !result.already_processed) {
        const attempt = result.booking.payment_attempts.findLast((item) => item.provider === 'stripe' && item.status === 'complete');
        await sendPaymentConfirmationEmail(result.booking, { amount: result.amount, provider: 'Stripe', referenceId: attempt?.stripe_payment_intent || '' });
      }
    } catch (error) { logger.error({ err: error }, 'Stripe webhook reconciliation failed'); return res.status(500).json({ message: 'Payment reconciliation failed.' }); }
  }
  return res.json({ received: true });
});

export { createEsewaPaymentLink, createKhaltiPaymentLink };
export default router;
