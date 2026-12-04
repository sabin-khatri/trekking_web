import { Router } from 'express';
import { TrekPackage } from '../db.js';
import rateLimit from 'express-rate-limit';

const router = Router();
const assistantLimiter = rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: true, legacyHeaders: false });
router.post('/', assistantLimiter, async (req, res, next) => {
  try {
    const question = String(req.body?.question || '').trim().slice(0, 800);
    if (question.length < 3) return res.status(400).json({ message: 'Ask a question with at least 3 characters.' });
    if (!process.env.OPENAI_API_KEY) return res.status(503).json({ message: 'The AI assistant is currently unavailable. Contact our trekking team for help.' });
    const records = await TrekPackage.find({ status: 'active' }).select('name region duration difficulty max_altitude price description itinerary').limit(40).lean();
    const treks = records.map(({ name, region, duration, difficulty, max_altitude, price, description, itinerary }) => ({ name, region, duration, difficulty, max_altitude, price, description: String(description || '').slice(0, 500), itinerary: (itinerary || []).slice(0, 30).map(({ day, title, description: details, altitude_m }) => ({ day, title, description: String(details || '').slice(0, 180), altitude_m })) }));
    const response = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', temperature: 0.2, max_tokens: 400, messages: [{ role: 'system', content: `You are the Apex Himalaya Treks AI assistant. Use only these trek records to answer package questions: ${JSON.stringify(treks)}. If details are absent, say so and suggest contacting a human at ${process.env.ADMIN_NOTIFICATION_EMAIL || 'our trekking team'}. Do not give medical advice or invent availability/prices. Clearly advise that bookings require team confirmation.` }, { role: 'user', content: question }] }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(502).json({ message: 'The AI assistant could not answer right now. Please contact our trekking team.' });
    return res.json({ answer: String(data.choices?.[0]?.message?.content || '').slice(0, 4000) });
  } catch (error) { return next(error); }
});
export default router;
