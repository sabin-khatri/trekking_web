import { Router } from 'express';
import mongoose from 'mongoose';
import { AppSetting, CustomTrekRequest, PromoCode, TrekAddon, TrekPackage, WaitlistEntry } from '../../db.js';
import { requireAdmin } from '../../auth.js';
import { sendCustomQuoteEmail } from '../../notifications.js';
import logger from '../../logger.js';

const router = Router();
router.use(requireAdmin);

async function validTrekIds(ids) {
  return Array.isArray(ids) && ids.length <= 100 && ids.every((id) => mongoose.isValidObjectId(id))
    && (ids.length === 0 || await TrekPackage.countDocuments({ _id: { $in: ids } }) === new Set(ids.map(String)).size);
}

router.get('/promos', async (_req, res, next) => { try { return res.json(await PromoCode.find().sort({ created_at: -1 }).lean()); } catch (error) { return next(error); } });
router.post('/promos', async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase(); const type = req.body?.type; const value = Number(req.body?.value);
    const usageLimit = req.body?.usage_limit === '' || req.body?.usage_limit == null ? null : Number(req.body.usage_limit);
    const trekIds = req.body?.trek_ids || [];
    if (!/^[A-Z0-9_-]{3,40}$/.test(code) || !['percentage', 'fixed'].includes(type) || !Number.isInteger(value) || value < 1 || (type === 'percentage' && value > 100) || (usageLimit != null && (!Number.isInteger(usageLimit) || usageLimit < 1)) || !await validTrekIds(trekIds)) return res.status(400).json({ message: 'Promo code details are invalid.' });
    const doc = await PromoCode.create({ code, type, value, usage_limit: usageLimit, starts_at: req.body.starts_at ? new Date(req.body.starts_at) : null, expires_at: req.body.expires_at ? new Date(req.body.expires_at) : null, trek_ids: req.body.trek_ids || [], active: req.body.active !== false });
    return res.status(201).json(doc);
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'That promo code already exists.' }); return next(error); }
});
router.patch('/promos/:id', async (req, res, next) => {
  try {
    const doc = await PromoCode.findById(req.params.id); if (!doc) return res.status(404).json({ message: 'Promo code was not found.' });
    for (const key of ['type', 'active', 'trek_ids']) if (Object.hasOwn(req.body, key)) doc[key] = req.body[key];
    if (Object.hasOwn(req.body, 'code')) doc.code = String(req.body.code).trim().toUpperCase();
    for (const key of ['value', 'usage_limit']) if (Object.hasOwn(req.body, key)) doc[key] = req.body[key] === '' ? null : Number(req.body[key]);
    for (const key of ['starts_at', 'expires_at']) if (Object.hasOwn(req.body, key)) doc[key] = req.body[key] ? new Date(req.body[key]) : null;
    if (Object.hasOwn(req.body, 'trek_ids') && !await validTrekIds(req.body.trek_ids)) return res.status(400).json({ message: 'Trek restrictions are invalid.' });
    if (!['percentage', 'fixed'].includes(doc.type) || !Number.isInteger(doc.value) || doc.value < 1 || (doc.type === 'percentage' && doc.value > 100)) return res.status(400).json({ message: 'Promo code discount is invalid.' });
    await doc.save(); return res.json(doc);
  } catch (error) { return next(error); }
});
router.delete('/promos/:id', async (req, res, next) => { try { const doc = await PromoCode.findByIdAndUpdate(req.params.id, { $set: { active: false } }); if (!doc) return res.status(404).json({ message: 'Promo code was not found.' }); return res.status(204).end(); } catch (error) { return next(error); } });

router.get('/addons', async (_req, res, next) => { try { return res.json(await TrekAddon.find().sort({ name: 1 }).lean()); } catch (error) { return next(error); } });
router.post('/addons', async (req, res, next) => {
  try {
    const key = String(req.body?.key || '').trim().toLowerCase(); const name = String(req.body?.name || '').trim(); const price = Number(req.body?.price); const billing = req.body?.billing;
    const trekIds = req.body?.trek_ids || [];
    if (!/^[a-z0-9-]{2,40}$/.test(key) || name.length < 2 || name.length > 100 || !Number.isInteger(price) || price < 0 || !['flat', 'per_person'].includes(billing) || !await validTrekIds(trekIds)) return res.status(400).json({ message: 'Add-on details are invalid.' });
    const doc = await TrekAddon.create({ key, name, price, billing, description: String(req.body.description || '').slice(0, 500), trek_ids: req.body.trek_ids || [], active: req.body.active !== false });
    return res.status(201).json(doc);
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'That add-on key already exists.' }); return next(error); }
});
router.patch('/addons/:id', async (req, res, next) => {
  try { const doc = await TrekAddon.findById(req.params.id); if (!doc) return res.status(404).json({ message: 'Add-on was not found.' }); for (const key of ['name', 'description', 'billing', 'active']) if (Object.hasOwn(req.body, key)) doc[key] = req.body[key]; if (Object.hasOwn(req.body, 'trek_ids')) { if (!await validTrekIds(req.body.trek_ids)) return res.status(400).json({ message: 'Trek restrictions are invalid.' }); doc.trek_ids = req.body.trek_ids; } if (Object.hasOwn(req.body, 'price')) doc.price = Number(req.body.price); await doc.save(); return res.json(doc); } catch (error) { return next(error); }
});
router.delete('/addons/:id', async (req, res, next) => { try { const doc = await TrekAddon.findByIdAndUpdate(req.params.id, { $set: { active: false } }); if (!doc) return res.status(404).json({ message: 'Add-on was not found.' }); return res.status(204).end(); } catch (error) { return next(error); } });

router.get('/custom-trek-requests', async (req, res, next) => { try { return res.json(await CustomTrekRequest.find(req.query.status ? { status: req.query.status } : {}).sort({ created_at: -1 }).limit(200).lean()); } catch (error) { return next(error); } });
router.patch('/custom-trek-requests/:id/quote', async (req, res, next) => {
  try {
    const amount = Number(req.body?.amount); const itinerary = Array.isArray(req.body?.itinerary) ? req.body.itinerary.slice(0, 60).map((day) => ({ day: Number(day.day), title: String(day.title || '').slice(0, 120), description: String(day.description || '').slice(0, 500) })) : [];
    if (!Number.isSafeInteger(amount) || amount < 1 || !itinerary.length || itinerary.some((day) => !Number.isInteger(day.day) || day.day < 1 || !day.title)) return res.status(400).json({ message: 'Provide a valid quote amount and at least one itinerary day.' });
    const request = await CustomTrekRequest.findById(req.params.id); if (!request) return res.status(404).json({ message: 'Custom trek request was not found.' });
    if (itinerary.length > request.days || itinerary.some((day) => day.day > request.days) || new Set(itinerary.map((day) => day.day)).size !== itinerary.length) return res.status(400).json({ message: 'Itinerary day numbers must be unique and fit the requested trip length.' });
    request.status = 'quoted'; request.admin_quote = { amount, currency: 'NPR', itinerary, notes: String(req.body?.notes || '').slice(0, 2000), sent_at: new Date() }; await request.save();
    let email = { status: 'not_configured' }; try { email = await sendCustomQuoteEmail(request); } catch (error) { logger.error({ err: error, requestId: request.id }, 'Custom trek quote email failed'); email = { status: 'failed' }; }
    return res.json({ request, email: email.status });
  } catch (error) { return next(error); }
});

router.get('/waitlist', async (req, res, next) => { try { return res.json(await WaitlistEntry.find(req.query.status ? { status: req.query.status } : {}).sort({ created_at: 1 }).limit(300).lean()); } catch (error) { return next(error); } });
router.post('/currency', async (req, res, next) => {
  try {
    const USD = Number(req.body?.USD); const EUR = Number(req.body?.EUR);
    if (![USD, EUR].every((rate) => Number.isFinite(rate) && rate > 0 && rate < 100000)) return res.status(400).json({ message: 'Exchange rates must be positive NPR-per-currency values.' });
    const seasonalPercent = req.body?.seasonal_discount_percent == null ? 0 : Number(req.body.seasonal_discount_percent);
    const rawMonths = req.body?.seasonal_months || [];
    const seasonalMonths = Array.isArray(rawMonths) ? [...new Set(rawMonths.map(Number))] : String(rawMonths).split(',').map(Number).filter(Boolean);
    if (!Number.isFinite(seasonalPercent) || seasonalPercent < 0 || seasonalPercent > 50 || seasonalMonths.some((month) => !Number.isInteger(month) || month < 1 || month > 12)) return res.status(400).json({ message: 'Seasonal discount settings are invalid.' });
    const setting = await AppSetting.findOneAndUpdate({ key: 'commerce' }, { $set: { exchange_rates: { USD, EUR }, seasonal_discount_percent: seasonalPercent, seasonal_months: seasonalMonths } }, { upsert: true, new: true, runValidators: true });
    return res.json({ base_currency: 'NPR', exchange_rates: setting.exchange_rates, seasonal_discount_percent: setting.seasonal_discount_percent, seasonal_months: setting.seasonal_months });
  } catch (error) { return next(error); }
});

export default router;
