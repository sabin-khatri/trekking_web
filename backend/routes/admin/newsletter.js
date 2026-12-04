import { Router } from 'express';
import { NewsletterCampaign, NewsletterSubscriber } from '../../db.js';
import { requireAdmin } from '../../auth.js';

const router = Router();

router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const search = String(req.query.search || '').trim().slice(0, 320);
    const filter = { status: 'subscribed', ...(search ? { email: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } } : {}) };
    const [subscribers, total] = await Promise.all([
      NewsletterSubscriber.find(filter).sort({ subscribed_at: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      NewsletterSubscriber.countDocuments(filter),
    ]);
    return res.json({ subscribers, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const subscriber = await NewsletterSubscriber.findByIdAndDelete(req.params.id);
    if (!subscriber) return res.status(404).json({ message: 'Newsletter subscriber was not found.' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

router.get('/campaigns', requireAdmin, async (_req, res, next) => {
  try { return res.json(await NewsletterCampaign.find().sort({ created_at: -1 }).limit(100).lean()); }
  catch (error) { return next(error); }
});

router.post('/campaigns', requireAdmin, async (req, res, next) => {
  try {
    const subject = String(req.body?.subject || '').trim(); const body_text = String(req.body?.body_text || '').trim(); const preview = String(req.body?.preview || '').trim(); const segment = req.body?.segment || 'all'; const link_url = String(req.body?.link_url || '').trim();
    if (subject.length < 3 || subject.length > 180 || body_text.length < 10 || body_text.length > 12000 || preview.length > 300 || !['all', 'recent_30_days'].includes(segment)) return res.status(400).json({ message: 'Campaign subject, content, preview, or segment is invalid.' });
    if (link_url) { let url; try { url = new URL(link_url); } catch { return res.status(400).json({ message: 'Campaign link must be a valid HTTPS or HTTP URL.' }); } if (!['https:', 'http:'].includes(url.protocol)) return res.status(400).json({ message: 'Campaign link must use HTTP or HTTPS.' }); }
    const filter = { status: 'subscribed', ...(segment === 'recent_30_days' ? { subscribed_at: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } : {}) };
    const recipients = await NewsletterSubscriber.find(filter).select('email unsubscribe_token').limit(2000).lean();
    if (!recipients.length) return res.status(409).json({ message: 'There are no subscribed recipients in this segment.' });
    const campaign = await NewsletterCampaign.create({ subject, body_text, preview, segment, link_url, status: 'sending', recipient_count: recipients.length, created_by: req.admin.sub });
    const { sendNewsletterCampaignEmail } = await import('../../notifications.js'); let sent = 0; let failed = 0;
    for (let index = 0; index < recipients.length; index += 20) {
      const results = await Promise.all(recipients.slice(index, index + 20).map((recipient) => sendNewsletterCampaignEmail(campaign, recipient).catch(() => ({ status: 'failed' }))));
      sent += results.filter((result) => result.status === 'sent').length; failed += results.length - results.filter((result) => result.status === 'sent').length;
      campaign.sent_count = sent; campaign.failed_count = failed; await campaign.save();
    }
    campaign.status = failed === recipients.length ? 'failed' : 'sent'; campaign.sent_at = new Date(); await campaign.save();
    return res.status(201).json(campaign);
  } catch (error) { return next(error); }
});

export default router;
