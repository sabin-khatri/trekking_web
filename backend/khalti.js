// Khalti Payment Integration
// Docs: https://docs.khalti.com/khalti-epayment/
import { createHash, randomBytes } from 'node:crypto';
import { Booking } from './db.js';
import logger from './logger.js';

const SANDBOX_INITIATE_URL = 'https://dev.khalti.com/api/v2/epayment/initiate/';
const LIVE_INITIATE_URL = 'https://khalti.com/api/v2/epayment/initiate/';
const SANDBOX_LOOKUP_URL = 'https://dev.khalti.com/api/v2/epayment/lookup/';
const LIVE_LOOKUP_URL = 'https://khalti.com/api/v2/epayment/lookup/';
const TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000;

const isLive = () => process.env.KHALTI_ENV === 'production';
const secretKey = () => process.env.KHALTI_SECRET_KEY;
const initiateUrl = () => isLive() ? LIVE_INITIATE_URL : SANDBOX_INITIATE_URL;
const lookupUrl = () => isLive() ? LIVE_LOOKUP_URL : SANDBOX_LOOKUP_URL;

export const isKhaltiConfigured = () => Boolean(secretKey() && process.env.API_PUBLIC_URL);

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export async function createKhaltiPaymentLink(booking, { paymentMethod = booking.payment_method || 'deposit' } = {}) {
  if (!isKhaltiConfigured()) return { status: 'not_configured' };

  const amount = booking.paid_amount > 0
    ? booking.grand_total - booking.paid_amount
    : paymentMethod === 'deposit' ? booking.deposit_amount : booking.grand_total;

  if (!Number.isInteger(amount) || amount < 10) return { status: 'invalid_amount' };

  // Khalti uses paisa (1 Rs = 100 paisa)
  const amountPaisa = amount * 100;

  const token = randomBytes(32).toString('base64url');
  const purchaseOrderId = `${Date.now()}-${randomBytes(5).toString('hex')}`;
  const apiPublicUrl = process.env.API_PUBLIC_URL?.replace(/\/$/, '');
  const returnUrl = `${apiPublicUrl}/api/payments/khalti/verify?token=${encodeURIComponent(token)}`;

  // Cancel pending attempts
  booking.payment_attempts.forEach((attempt) => {
    if (attempt.status === 'pending') attempt.status = 'failed';
  });
  booking.payment_attempts.push({
    provider: 'khalti',
    transaction_uuid: purchaseOrderId,
    token_hash: hashToken(token),
    amount,
    payment_method: paymentMethod,
    status: 'pending',
  });
  booking.payment_status = 'pending';
  await booking.save();

  // Initiate Khalti payment
  const response = await fetch(initiateUrl(), {
    method: 'POST',
    headers: {
      'Authorization': `Key ${secretKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      return_url: returnUrl,
      website_url: process.env.CLIENT_PUBLIC_URL || process.env.CLIENT_ORIGIN?.split(',')[0]?.trim() || 'http://localhost:5173',
      amount: amountPaisa,
      purchase_order_id: purchaseOrderId,
      purchase_order_name: booking.trek_name,
      customer_info: {
        name: booking.customer_name,
        email: booking.customer_email,
        phone: booking.customer_phone,
      },
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const error = await response.text();
    logger.error({ err: error }, 'Khalti payment initiation failed');
    return { status: 'failed' };
  }

  const data = await response.json();
  if (!data.payment_url) return { status: 'failed' };

  return {
    status: 'ready',
    url: data.payment_url,
    pidx: data.pidx,
    amount,
  };
}

export async function verifyKhaltiPayment(token, pidx) {
  if (!isKhaltiConfigured()) return { status: 'not_configured' };

  const tokenHash = hashToken(token);
  const booking = await Booking.findOne({ 'payment_attempts.token_hash': tokenHash });
  const attempt = booking?.payment_attempts.find((a) => a.token_hash === tokenHash);

  if (!booking || booking.status !== 'confirmed' || !attempt || attempt.status !== 'pending'
    || Date.now() - attempt.created_at.getTime() > TOKEN_LIFETIME_MS) {
    return { status: 'not_found' };
  }

  if (attempt.status === 'complete') {
    return { status: 'paid', bookingId: booking.id, bookingReference: booking.booking_reference, already_processed: true };
  }

  // Lookup with Khalti to verify
  const response = await fetch(lookupUrl(), {
    method: 'POST',
    headers: {
      'Authorization': `Key ${secretKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pidx }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) return { status: 'verification_pending' };
  const result = await response.json();

  // Khalti statuses: Completed, Pending, Initiated, Refunded, Expired, User canceled
  if (result.status !== 'Completed') return { status: 'verification_pending' };

  // Amount from Khalti is in paisa
  const paidPaisa = Number(result.total_amount);
  const expectedPaisa = attempt.amount * 100;
  if (paidPaisa !== expectedPaisa) return { status: 'invalid' };

  const referenceId = String(result.transaction_id || pidx || '');
  const paidAmount = Number(booking.paid_amount || 0) + attempt.amount;

  const update = await Booking.updateOne({
    _id: booking._id,
    payment_attempts: { $elemMatch: { token_hash: tokenHash, status: 'pending' } },
  }, {
    $set: {
      'payment_attempts.$[selected].status': 'complete',
      'payment_attempts.$[selected].reference_id': referenceId,
      'payment_attempts.$[selected].completed_at': new Date(),
      'payment_attempts.$[other].status': 'failed',
      payment_status: paidAmount >= booking.grand_total ? 'paid' : 'partially_paid',
      payment_reference_id: referenceId,
      payment_method: attempt.payment_method || 'deposit',
    },
    $inc: { paid_amount: attempt.amount },
  }, {
    arrayFilters: [
      { 'selected.token_hash': tokenHash, 'selected.status': 'pending' },
      { 'other.status': 'pending', 'other.token_hash': { $ne: tokenHash } },
    ],
  });

  if (!update.modifiedCount) {
    const latest = await Booking.findById(booking._id).lean();
    const latestAttempt = latest?.payment_attempts?.find((a) => a.token_hash === tokenHash);
    if (latestAttempt?.status === 'complete') {
      return { status: 'paid', bookingId: booking.id, bookingReference: booking.booking_reference, already_processed: true };
    }
    return { status: 'invalid' };
  }

  return {
    status: 'paid',
    bookingId: booking.id,
    bookingReference: booking.booking_reference,
    amount: attempt.amount,
    referenceId,
  };
}

export function khaltiPaymentResultUrl(status, bookingReference) {
  const fallbackOrigin = process.env.CLIENT_ORIGIN?.split(',')[0]?.trim() || 'http://localhost:5173';
  const url = new URL(process.env.PAYMENT_RESULT_URL || `${fallbackOrigin}/payment-result`);
  url.searchParams.set('status', status);
  url.searchParams.set('provider', 'khalti');
  if (bookingReference) url.searchParams.set('ref', bookingReference);
  return url.toString();
}
