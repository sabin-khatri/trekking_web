import { Router } from 'express';
import { AnalyticsEvent, AppSetting, Booking, PromoCode, TrekAddon, TrekDeparture, TrekPackage } from '../db.js';
import { sendAdminBookingAlert, sendBookingReceivedEmail } from '../notifications.js';
import { calculateQuote } from '../pricing.js';
import { bookingLimiter } from '../middleware/rateLimiter.js';
import { cleanString } from '../middleware/sanitize.js';
import { attachOptionalCustomer } from '../customerAuth.js';
import { requireTurnstile } from '../middleware/turnstile.js';
import logger from '../logger.js';
import { createAdminNotification } from '../adminNotifications.js';

const router = Router();

async function recordAdminActivity(booking, action, details = '') {
  const { AdminActivity } = await import('../db.js');
  try {
    await AdminActivity.create({
      action,
      booking_reference: booking?.booking_reference || '',
      booking_id: booking?.id || '',
      details,
    });
  } catch (error) {
    logger.error({ err: error }, 'Could not save booking activity');
  }
}

async function notifyAdmin(booking, preference, event) {
  const { Admin } = await import('../db.js');
  const admin = await Admin.findOne().select('email notification_preferences');
  if (!admin?.notification_preferences?.[preference]) return { status: 'disabled' };
  const result = await sendAdminBookingAlert(booking, { event, recipient: admin.email });
  await recordAdminActivity(booking, `notification.${event}`, `Admin email: ${result.status}`);
  return result;
}

// POST /api/bookings
router.post('/', bookingLimiter, requireTurnstile, attachOptionalCustomer, async (req, res, next) => {
  try {
    const {
      trek_name, start_date, travelers, addons = [], customer_name,
      customer_email, customer_phone, message = '', promo_code = '', terms_accepted,
    } = req.body;

    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(start_date || '')
      && !Number.isNaN(Date.parse(`${start_date}T00:00:00.000Z`))
      && new Date(`${start_date}T00:00:00.000Z`).toISOString().slice(0, 10) === start_date;

    if (terms_accepted !== true) return res.status(400).json({ message: 'Please accept the booking terms and cancellation policy.' });
    if (!trek_name || !start_date || !customer_name || !customer_email || !customer_phone
      || !validDate || !/^\S+@\S+\.\S+$/.test(customer_email)
      || !Number.isInteger(Number(travelers)) || !Array.isArray(addons)) {
      return res.status(400).json({ message: 'Please provide valid booking details.' });
    }
    if (req.customer && String(customer_email).trim().toLowerCase() !== req.customer.email) {
      return res.status(403).json({ message: 'A signed-in customer must book using their account email.' });
    }

    const trekPackage = await TrekPackage.findOne({ name: cleanString(trek_name, 160), status: 'active' });
    if (!trekPackage) return res.status(400).json({ message: 'Selected trek is unavailable.' });
    if (Number(travelers) > trekPackage.maxGroupSize) {
      return res.status(400).json({ message: `This trek accepts up to ${trekPackage.maxGroupSize} travelers per booking.` });
    }

    const departure = await TrekDeparture.findOne({ trek_id: trekPackage._id, start_date });
    const scheduledDeparturesExist = await TrekDeparture.exists({ trek_id: trekPackage._id });
    if (!departure && scheduledDeparturesExist) {
      return res.status(409).json({ message: 'This trek date is not available. Please choose one of the scheduled dates.' });
    }
    if (departure) {
      if (!departure.is_open) return res.status(409).json({ message: 'This trek date is currently closed for bookings. Please choose another date.' });
      const reservations = await Booking.aggregate([
        { $match: { trek_name: trekPackage.name, start_date, status: { $ne: 'cancelled' } } },
        { $group: { _id: null, seats: { $sum: '$travelers' } } },
      ]);
      const bookedSeats = reservations[0]?.seats || 0;
      if (bookedSeats + Number(travelers) > departure.capacity) {
        return res.status(409).json({ message: `Only ${Math.max(0, departure.capacity - bookedSeats)} seat(s) remain for this trek date.` });
      }
    }

    let pricing; let promoRecord = null;
    try {
      if (addons.length > 12 || addons.some((key) => typeof key !== 'string')) throw new Error('Selected add-ons are invalid.');
      const addonCatalog = await TrekAddon.find({ key: { $in: addons }, active: true, $or: [{ trek_ids: { $size: 0 } }, { trek_ids: trekPackage._id }] }).lean();
      if (addons.length !== addonCatalog.length) throw new Error('One or more selected add-ons are unavailable for this trek.');
      if (promo_code) {
        const now = new Date(); const code = String(promo_code).trim().toUpperCase();
        promoRecord = await PromoCode.findOne({ code, active: true, $and: [{ $or: [{ starts_at: null }, { starts_at: { $lte: now } }] }, { $or: [{ expires_at: null }, { expires_at: { $gt: now } }] }, { $or: [{ usage_limit: null }, { $expr: { $lt: ['$used_count', '$usage_limit'] } }] }], $or: [{ trek_ids: { $size: 0 } }, { trek_ids: trekPackage._id }] });
        if (!promoRecord) throw new Error('This promo code is invalid, expired, or not available for this trek.');
      }
      const settings = await AppSetting.findOne({ key: 'commerce' }).lean();
      pricing = calculateQuote({ trekPrice: trekPackage.price, travelers, addons, addonCatalog, startDate: start_date, promo: promoRecord, seasonalMonths: settings?.seasonal_months || [], seasonalDiscountPercent: settings?.seasonal_discount_percent || 0 });
    } catch (pricingError) {
      return res.status(400).json({ message: pricingError.message });
    }

    if (promoRecord?.usage_limit != null) {
      const claimed = await PromoCode.findOneAndUpdate({ _id: promoRecord._id, active: true, used_count: { $lt: promoRecord.usage_limit } }, { $inc: { used_count: 1 } }, { new: true });
      if (!claimed) return res.status(409).json({ message: 'This promo code has reached its usage limit. Remove it and retry.' });
    } else if (promoRecord) await PromoCode.updateOne({ _id: promoRecord._id, active: true }, { $inc: { used_count: 1 } });

    let booking;
    try { booking = await Booking.create({
      trek_name: cleanString(trek_name, 160),
      start_date,
      travelers: Number(travelers),
      addons,
      customer_name: cleanString(customer_name, 160),
      customer_email: String(customer_email).trim().toLowerCase(),
      customer_phone: cleanString(customer_phone, 40),
      customer_country: cleanString(req.body?.customer_country || 'Unknown', 80) || 'Unknown',
      customer_id: req.customer?.id || null,
      message: cleanString(message, 3000),
      currency: 'NPR',
      ...pricing,
    }); } catch (error) {
      if (promoRecord) await PromoCode.updateOne({ _id: promoRecord._id, used_count: { $gt: 0 } }, { $inc: { used_count: -1 } });
      throw error;
    }

    await recordAdminActivity(booking, 'booking.created', `New booking from ${booking.customer_name}`);
    await AnalyticsEvent.create({ event: 'booking_request', trek_slug: trekPackage.slug || '', source: String(req.body?.source || 'direct').slice(0, 100) }).catch(() => {});
    await createAdminNotification('new_booking', 'New booking request', `${booking.customer_name} requested ${booking.trek_name} for ${booking.start_date}.`, booking.id).catch((error) => logger.error({ err: error }, 'Booking notification record failed'));
    if (departure) {
      const updatedSeats = await Booking.aggregate([{ $match: { trek_name: booking.trek_name, start_date: booking.start_date, status: { $ne: 'cancelled' } } }, { $group: { _id: null, seats: { $sum: '$travelers' } } }]);
      const remaining = departure.capacity - (updatedSeats[0]?.seats || 0);
      if (remaining <= 3) await createAdminNotification('low_seats', 'Low departure availability', `${booking.trek_name} on ${booking.start_date} has ${Math.max(0, remaining)} seat(s) remaining.`, String(departure._id)).catch(() => {});
    }
    try {
      await notifyAdmin(booking, 'newBooking', 'new_booking');
    } catch (error) {
      req.log.error({ err: error }, 'New booking admin alert failed');
    }

    // NEW: Send acknowledgement email to customer immediately
    let customerEmail = { status: 'not_configured' };
    try {
      customerEmail = await sendBookingReceivedEmail(booking);
    } catch (error) {
      req.log.error({ err: error }, 'Booking received customer email failed');
      customerEmail = { status: 'failed' };
    }

    return res.status(201).json({
      success: true,
      id: booking.id,
      booking_reference: booking.booking_reference,
      notification: { email: customerEmail.status },
      ...pricing,
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/bookings/track
router.post('/track', async (req, res, next) => {
  try {
    const reference = String(req.body.booking_reference || '').trim().toUpperCase();
    const email = String(req.body.customer_email || '').trim().toLowerCase();
    if (!/^[A-F0-9]{18}$/.test(reference) || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: 'Enter a valid booking reference and the email used for booking.' });
    }

    const booking = await Booking.findOne({ booking_reference: reference, customer_email: email });
    if (!booking) return res.status(404).json({ message: 'Booking not found. Check the reference and booking email.' });

    return res.json({
      booking_reference: booking.booking_reference,
      trek_name: booking.trek_name,
      start_date: booking.start_date,
      travelers: booking.travelers,
      status: booking.status,
      payment_method: booking.payment_method,
      payment_status: booking.payment_status,
      grand_total: booking.grand_total,
      paid_amount: booking.paid_amount,
      created_at: booking.created_at,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
