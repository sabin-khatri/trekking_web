import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AnalyticsEvent } from '../db.js';

const router = Router();
const eventLimit = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });
router.post('/events', eventLimit, async (req, res, next) => {
  try {
    const { event } = req.body || {}; const trek_slug = String(req.body?.trek_slug || '').trim().slice(0, 100).toLowerCase();
    if (!['trek_view', 'booking_request'].includes(event) || !/^[a-z0-9-]{0,100}$/.test(trek_slug)) return res.status(400).json({ message: 'Analytics event is invalid.' });
    const rawSource = String(req.body?.source || 'direct').trim().toLowerCase(); const source = /^[a-z0-9_-]{1,100}$/.test(rawSource) ? rawSource : 'direct';
    await AnalyticsEvent.create({ event, trek_slug, source }); return res.status(202).json({ accepted: true });
  } catch (error) { return next(error); }
});
export default router;
