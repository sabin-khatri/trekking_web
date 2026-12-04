import Stripe from 'stripe';
import { randomBytes } from 'node:crypto';
import { AppSetting, Booking } from './db.js';

let stripeClient;
export function getStripe() {
  if (!String(process.env.STRIPE_SECRET_KEY || '').startsWith('sk_test_')) return null;
  stripeClient ||= new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripeClient;
}

export async function createStripePaymentLink(booking, { paymentMethod = 'deposit', currency = 'USD' } = {}) {
  const stripe = getStripe();
  const normalizedCurrency = String(currency).toUpperCase();
  if (!stripe || !['USD', 'EUR'].includes(normalizedCurrency) || !process.env.API_PUBLIC_URL) return { status: 'not_configured' };
  const settings = await AppSetting.findOne({ key: 'commerce' }).lean();
  const rate = Number(settings?.exchange_rates?.[normalizedCurrency]);
  if (!Number.isFinite(rate) || rate <= 0) return { status: 'rate_unavailable' };
  const amountNpr = booking.paid_amount > 0 ? booking.grand_total - booking.paid_amount : paymentMethod === 'full' ? booking.grand_total : booking.deposit_amount;
  const currencyAmount = Math.round((amountNpr / rate) * 100) / 100;
  const amountMinor = Math.round(currencyAmount * 100);
  if (!Number.isInteger(amountNpr) || amountNpr < 10 || amountMinor < 50) return { status: 'invalid_amount' };

  booking.payment_attempts.forEach((attempt) => { if (attempt.status === 'pending') attempt.status = 'failed'; });
  const transactionUuid = `stripe-${Date.now()}-${randomBytes(5).toString('hex')}`;
  booking.payment_attempts.push({ provider: 'stripe', transaction_uuid: transactionUuid, token_hash: randomBytes(32).toString('hex'), amount: amountNpr, currency: normalizedCurrency, currency_amount: amountMinor, payment_method: paymentMethod, status: 'pending' });
  booking.payment_status = 'pending';
  await booking.save();
  const apiUrl = process.env.API_PUBLIC_URL.replace(/\/$/, '');
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      success_url: `${apiUrl}/api/payments/stripe/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${apiUrl}/api/payments/stripe/cancel?transaction_uuid=${encodeURIComponent(transactionUuid)}`,
      customer_email: booking.customer_email,
      client_reference_id: String(booking._id),
      metadata: { transaction_uuid: transactionUuid, booking_reference: booking.booking_reference },
      line_items: [{ quantity: 1, price_data: { currency: normalizedCurrency.toLowerCase(), unit_amount: amountMinor, product_data: { name: `${booking.trek_name} booking`, description: `Booking ${booking.booking_reference}` } } }],
    }, { idempotencyKey: transactionUuid });
    const attempt = booking.payment_attempts.find((item) => item.transaction_uuid === transactionUuid);
    attempt.stripe_session_id = session.id;
    await booking.save();
    return { status: 'ready', url: session.url, amount: amountNpr, currency: normalizedCurrency, currency_amount: amountMinor / 100 };
  } catch (error) {
    const attempt = booking.payment_attempts.find((item) => item.transaction_uuid === transactionUuid);
    if (attempt) attempt.status = 'failed';
    booking.payment_status = booking.paid_amount > 0 ? 'partially_paid' : 'failed';
    await booking.save();
    throw error;
  }
}

export async function reconcileStripeSession(sessionId) {
  const stripe = getStripe();
  if (!stripe) return { status: 'not_configured' };
  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent'] });
  if (session.payment_status !== 'paid' || !session.metadata?.transaction_uuid) return { status: 'pending' };
  const booking = await Booking.findById(session.client_reference_id);
  const attempt = booking?.payment_attempts.find((item) => item.transaction_uuid === session.metadata.transaction_uuid);
  if (!booking || !attempt || attempt.provider !== 'stripe' || attempt.stripe_session_id !== session.id
    || session.mode !== 'payment' || session.metadata.booking_reference !== booking.booking_reference
    || attempt.currency.toLowerCase() !== session.currency || attempt.currency_amount !== session.amount_total) return { status: 'invalid' };
  if (attempt.status === 'complete') return { status: 'paid', booking, amount: attempt.amount, already_processed: true };
  if (booking.status !== 'confirmed' || attempt.amount > booking.grand_total - booking.paid_amount) return { status: 'invalid' };
  const intentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  const result = await Booking.updateOne({ _id: booking._id, status: 'confirmed', paid_amount: { $lte: booking.grand_total - attempt.amount }, payment_attempts: { $elemMatch: { transaction_uuid: attempt.transaction_uuid, status: 'pending' } } }, {
    $set: { 'payment_attempts.$[selected].status': 'complete', 'payment_attempts.$[selected].completed_at': new Date(), 'payment_attempts.$[selected].stripe_payment_intent': intentId || '', 'payment_attempts.$[other].status': 'failed', payment_status: booking.paid_amount + attempt.amount >= booking.grand_total ? 'paid' : 'partially_paid', payment_reference_id: intentId || session.id },
    $inc: { paid_amount: attempt.amount },
  }, { arrayFilters: [{ 'selected.transaction_uuid': attempt.transaction_uuid, 'selected.status': 'pending' }, { 'other.status': 'pending', 'other.transaction_uuid': { $ne: attempt.transaction_uuid } }] });
  if (!result.modifiedCount) {
    const latest = await Booking.findById(booking._id);
    const latestAttempt = latest?.payment_attempts.find((item) => item.transaction_uuid === attempt.transaction_uuid);
    if (latestAttempt?.status === 'complete') return { status: 'paid', booking: latest, amount: attempt.amount, already_processed: true };
    return { status: 'invalid' };
  }
  const refreshed = await Booking.findById(booking._id);
  return { status: 'paid', booking: refreshed, amount: attempt.amount };
}

export async function refundStripePayment(booking, amountNpr) {
  const stripe = getStripe();
  if (!stripe) throw new Error('Stripe is not configured.');
  const attempt = [...booking.payment_attempts].reverse().find((item) => item.provider === 'stripe' && item.status === 'complete' && item.stripe_payment_intent);
  if (!attempt) throw new Error('No refundable Stripe payment was found for this booking.');
  if (amountNpr > attempt.amount) throw new Error('This refund is larger than the latest Stripe payment. Split the refund or record it manually after provider settlement.');
  const amountMinor = Math.round((amountNpr / attempt.amount) * attempt.currency_amount);
  if (amountMinor < 1) throw new Error('Refund is below the provider minimum.');
  const refund = await stripe.refunds.create({ payment_intent: attempt.stripe_payment_intent, amount: amountMinor }, { idempotencyKey: `refund-${booking.id}-${randomBytes(12).toString('hex')}` });
  return { id: refund.id, amount_minor: refund.amount, currency: refund.currency.toUpperCase() };
}
