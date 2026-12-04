import { Router } from 'express';
import { AppSetting, CustomTrekRequest, PromoCode, TrekAddon, TrekPackage, TrekDeparture, WaitlistEntry } from '../db.js';
import { bookingLimiter } from '../middleware/rateLimiter.js';
import { cleanString } from '../middleware/sanitize.js';
import { requireTurnstile } from '../middleware/turnstile.js';

const router = Router();
const validEmail = (value) => typeof value === 'string' && value.length <= 320 && /^\S+@\S+\.\S+$/.test(value);
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;

router.get('/addons', async (req, res, next) => {
  try {
    const trek = req.query.trek ? await TrekPackage.findOne({ $or: [{ slug: String(req.query.trek).toLowerCase() }, { name: String(req.query.trek) }], status: 'active' }).select('_id') : null;
    if (req.query.trek && !trek) return res.status(404).json({ message: 'Trek package was not found.' });
    const addons = await TrekAddon.find({ active: true, ...(trek ? { $or: [{ trek_ids: { $size: 0 } }, { trek_ids: trek._id }] } : {}) }).sort({ name: 1 }).lean();
    return res.json(addons);
  } catch (error) { return next(error); }
});

router.get('/currency', async (_req, res, next) => {
  try {
    const settings = await AppSetting.findOne({ key: 'commerce' }).lean();
    return res.json({ base_currency: 'NPR', exchange_rates: settings?.exchange_rates || { USD: 0, EUR: 0 }, seasonal_discount_percent: settings?.seasonal_discount_percent || 0, seasonal_months: settings?.seasonal_months || [] });
  } catch (error) { return next(error); }
});

router.post('/promos/validate', bookingLimiter, async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const trek = await TrekPackage.findOne({ $or: [{ slug: String(req.body?.trek || '').toLowerCase() }, { name: String(req.body?.trek || '') }], status: 'active' }).select('_id price');
    if (!trek || !/^[A-Z0-9_-]{3,40}$/.test(code)) return res.status(400).json({ message: 'Enter a valid promo code and trek.' });
    const now = new Date();
    const promo = await PromoCode.findOne({ code, active: true, $and: [{ $or: [{ starts_at: null }, { starts_at: { $lte: now } }] }, { $or: [{ expires_at: null }, { expires_at: { $gt: now } }] }, { $or: [{ usage_limit: null }, { $expr: { $lt: ['$used_count', '$usage_limit'] } }] }], $or: [{ trek_ids: { $size: 0 } }, { trek_ids: trek._id }] }).lean();
    if (!promo) return res.status(404).json({ message: 'This promo code is invalid, expired, or not available for this trek.' });
    return res.json({ code: promo.code, type: promo.type, value: promo.value, valid: true });
  } catch (error) { return next(error); }
});

router.post('/waitlist', bookingLimiter, requireTurnstile, async (req, res, next) => {
  try {
    const trek = await TrekPackage.findOne({ $or: [{ slug: String(req.body?.trek || '').toLowerCase() }, { name: String(req.body?.trek || '') }], status: 'active' });
    const startDate = String(req.body?.start_date || '');
    const travelers = Number(req.body?.travelers);
    const name = cleanString(req.body?.customer_name, 160);
    const email = String(req.body?.customer_email || '').trim().toLowerCase();
    if (!trek || !validDate(startDate) || startDate < new Date().toISOString().slice(0, 10) || !Number.isInteger(travelers) || travelers < 1 || travelers > Math.min(20, trek.maxGroupSize) || name.length < 2 || !validEmail(email)) {
      return res.status(400).json({ message: 'Provide a valid trek, date, group size, name, and email.' });
    }
    const departure = await TrekDeparture.findOne({ trek_id: trek._id, start_date: startDate });
    if (!departure) return res.status(404).json({ message: 'That departure is not configured.' });
    const entry = await WaitlistEntry.findOneAndUpdate({ trek_id: trek._id, start_date: startDate, customer_email: email }, { $setOnInsert: { trek_id: trek._id, trek_name: trek.name, start_date: startDate, customer_name: name, customer_email: email, travelers, status: 'waiting' } }, { upsert: true, new: true, runValidators: true });
    return res.status(201).json({ success: true, status: entry.status, message: 'You are on the waitlist. We will email you if seats open.' });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'This email is already on the waitlist for that date.' }); return next(error); }
});

router.post('/custom-trek', bookingLimiter, requireTurnstile, async (req, res, next) => {
  try {
    const data = req.body || {};
    const days = Number(data.days); const budget = Number(data.budget); const travelers = Number(data.travelers); const month = Number(data.month);
    const region = cleanString(data.region, 120); const name = cleanString(data.customer_name, 160); const email = String(data.customer_email || '').trim().toLowerCase();
    if (!region || !name || name.length < 2 || !validEmail(email) || !Number.isInteger(days) || days < 1 || days > 60 || !Number.isInteger(budget) || budget < 1 || !Number.isInteger(travelers) || travelers < 1 || travelers > 20 || !Number.isInteger(month) || month < 1 || month > 12 || !['Easy', 'Moderate', 'Strenuous'].includes(data.difficulty)) {
      return res.status(400).json({ message: 'Please check the region, duration, difficulty, budget, group size, month, and contact details.' });
    }
    const request = await CustomTrekRequest.create({ region, days, difficulty: data.difficulty, budget, travelers, month, customer_name: name, customer_email: email, notes: cleanString(data.notes, 2000) });
    return res.status(201).json({ success: true, id: request.id, message: 'Your custom trek request has been sent. Our team will respond by email.' });
  } catch (error) { return next(error); }
});

export default router;
