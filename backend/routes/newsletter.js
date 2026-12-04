import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { NewsletterCampaign, NewsletterSubscriber } from '../db.js';
import { newsletterLimiter } from '../middleware/rateLimiter.js';
import { requireTurnstile } from '../middleware/turnstile.js';

const router = Router();

router.post('/subscribe', newsletterLimiter, requireTurnstile, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    await NewsletterSubscriber.updateOne({ email }, { $set: { status: 'subscribed' }, $setOnInsert: { email, unsubscribe_token: randomBytes(32).toString('base64url') } }, { upsert: true });
    return res.status(200).json({ message: 'You are subscribed to trek updates.' });
  } catch (error) {
    return next(error);
  }
});

async function unsubscribe(req, res, next) {
  try {
    const token = String(req.params.token || '').slice(0, 100);
    const subscriber = await NewsletterSubscriber.findOneAndUpdate({ unsubscribe_token: token, status: 'subscribed' }, { $set: { status: 'unsubscribed' } });
    if (!subscriber) return res.status(404).type('text').send('This unsubscribe link is invalid or has already been used.');
    return res.status(200).type('text').send('You have been unsubscribed from Apex Himalaya trek updates.');
  } catch (error) { return next(error); }
}
router.get('/unsubscribe/:token', unsubscribe);
router.post('/unsubscribe/:token', unsubscribe);

router.get('/track/open/:campaignId', async (req, res) => {
  const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/cWQAAAAASUVORK5CYII=', 'base64');
  try {
    const token = String(req.query.token || '').slice(0, 100);
    const subscriber = await NewsletterSubscriber.findOne({ unsubscribe_token: token, status: 'subscribed' }).select('_id');
    if (subscriber) await NewsletterCampaign.updateOne({ _id: req.params.campaignId }, { $inc: { opened_count: 1 } });
  } catch { /* Tracking is best-effort and must not break email rendering. */ }
  return res.type('image/png').set({ 'Cache-Control': 'no-store', 'Content-Length': pixel.length }).send(pixel);
});

router.get('/track/click/:campaignId', async (req, res) => {
  try {
    const token = String(req.query.token || '').slice(0, 100); const target = new URL(String(req.query.url || ''));
    if (!['http:', 'https:'].includes(target.protocol)) return res.status(400).type('text').send('Invalid campaign link.');
    const subscriber = await NewsletterSubscriber.findOne({ unsubscribe_token: token, status: 'subscribed' }).select('_id');
    if (subscriber) await NewsletterCampaign.updateOne({ _id: req.params.campaignId }, { $inc: { clicked_count: 1 } });
    return res.redirect(302, target.toString());
  } catch { return res.status(400).type('text').send('Invalid campaign link.'); }
});

export default router;
