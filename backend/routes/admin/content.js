import { Router } from 'express';
import mongoose from 'mongoose';
import { renderSafeMarkdown, slugifyContent } from '../../contentUtils.js';
import { BlogPost, RegionSafety, TrailNotice, TrekPackage } from '../../db.js';
import { requireAdmin } from '../../auth.js';
import { cleanString } from '../../middleware/sanitize.js';

const router = Router(); router.use(requireAdmin);

router.get('/blog', async (_req, res, next) => { try { return res.json(await BlogPost.find().sort({ updated_at: -1 }).limit(300).lean()); } catch (error) { return next(error); } });
router.post('/blog', async (req, res, next) => {
  try {
    const title = cleanString(req.body?.title, 180); const markdown = String(req.body?.body_markdown || ''); const slug = slugifyContent(req.body?.slug || title);
    const related = req.body?.related_trek_ids || [];
    if (title.length < 3 || markdown.length < 10 || markdown.length > 50000 || !slug || !Array.isArray(related) || related.length > 20 || related.some((id) => !mongoose.isValidObjectId(id))) return res.status(400).json({ message: 'Article fields or related trek selections are invalid.' });
    if (related.length && await TrekPackage.countDocuments({ _id: { $in: related } }) !== new Set(related.map(String)).size) return res.status(400).json({ message: 'One or more related treks were not found.' });
    const status = req.body.status === 'published' ? 'published' : 'draft';
    const post = await BlogPost.create({ title, slug, excerpt: cleanString(req.body.excerpt, 500), body_markdown: markdown, body_html: renderSafeMarkdown(markdown), cover_image_url: String(req.body.cover_image_url || '').slice(0, 2000), tags: Array.isArray(req.body.tags) ? req.body.tags.slice(0, 12).map((tag) => cleanString(tag, 40)).filter(Boolean) : [], seo_title: cleanString(req.body.seo_title, 180), seo_description: cleanString(req.body.seo_description, 320), related_trek_ids: related, status, published_at: status === 'published' ? new Date() : null, author_admin_id: req.admin.sub });
    return res.status(201).json(post);
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'An article already uses this slug.' }); return next(error); }
});
router.patch('/blog/:id', async (req, res, next) => {
  try {
    const post = await BlogPost.findById(req.params.id); if (!post) return res.status(404).json({ message: 'Article was not found.' });
    if (Object.hasOwn(req.body, 'title')) post.title = cleanString(req.body.title, 180);
    if (Object.hasOwn(req.body, 'slug')) post.slug = slugifyContent(req.body.slug);
    if (Object.hasOwn(req.body, 'excerpt')) post.excerpt = cleanString(req.body.excerpt, 500);
    if (Object.hasOwn(req.body, 'body_markdown')) { const markdown = String(req.body.body_markdown); if (markdown.length < 10 || markdown.length > 50000) return res.status(400).json({ message: 'Article body must be between 10 and 50,000 characters.' }); post.body_markdown = markdown; post.body_html = renderSafeMarkdown(markdown); }
    for (const key of ['cover_image_url', 'seo_title', 'seo_description']) if (Object.hasOwn(req.body, key)) post[key] = String(req.body[key] || '').slice(0, key === 'seo_description' ? 320 : 2000);
    if (Object.hasOwn(req.body, 'tags')) post.tags = Array.isArray(req.body.tags) ? req.body.tags.slice(0, 12).map((tag) => cleanString(tag, 40)).filter(Boolean) : [];
    if (Object.hasOwn(req.body, 'related_trek_ids')) { const ids = req.body.related_trek_ids; if (!Array.isArray(ids) || ids.length > 20 || ids.some((id) => !mongoose.isValidObjectId(id)) || (ids.length && await TrekPackage.countDocuments({ _id: { $in: ids } }) !== new Set(ids.map(String)).size)) return res.status(400).json({ message: 'Related trek selections are invalid.' }); post.related_trek_ids = ids; }
    if (Object.hasOwn(req.body, 'status')) { if (!['draft', 'published'].includes(req.body.status)) return res.status(400).json({ message: 'Article status is invalid.' }); post.status = req.body.status; post.published_at = post.status === 'published' ? (post.published_at || new Date()) : null; }
    await post.save(); return res.json(post);
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'An article already uses this slug.' }); return next(error); }
});
router.delete('/blog/:id', async (req, res, next) => { try { const post = await BlogPost.findByIdAndDelete(req.params.id); if (!post) return res.status(404).json({ message: 'Article was not found.' }); return res.status(204).end(); } catch (error) { return next(error); } });

router.get('/safety/regions', async (_req, res, next) => { try { return res.json(await RegionSafety.find().sort({ region: 1 }).lean()); } catch (error) { return next(error); } });
router.put('/safety/regions', async (req, res, next) => {
  try {
    const region = cleanString(req.body?.region, 120); const contacts = Array.isArray(req.body?.emergency_contacts) ? req.body.emergency_contacts.slice(0, 20) : []; const hospitals = Array.isArray(req.body?.hospitals) ? req.body.hospitals.slice(0, 30) : [];
    const trimRows = (rows) => rows.map((row) => ({ name: cleanString(row.name, 120), phone: cleanString(row.phone, 40), address: cleanString(row.address, 240), details: cleanString(row.details, 500) }));
    if (region.length < 2 || contacts.some((item) => !item.name) || hospitals.some((item) => !item.name)) return res.status(400).json({ message: 'Region safety details are invalid.' });
    const safety = await RegionSafety.findOneAndUpdate({ region }, { $set: { ams_guide: cleanString(req.body.ams_guide, 12000), emergency_contacts: trimRows(contacts), hospitals: trimRows(hospitals), rescue_details: cleanString(req.body.rescue_details, 5000), updated_by: req.admin.sub } }, { new: true, upsert: true, runValidators: true });
    return res.json(safety);
  } catch (error) { return next(error); }
});
router.get('/safety/notices', async (_req, res, next) => { try { return res.json(await TrailNotice.find().sort({ starts_at: -1 }).limit(300).lean()); } catch (error) { return next(error); } });
router.post('/safety/notices', async (req, res, next) => {
  try {
    const region = cleanString(req.body?.region, 120); const title = cleanString(req.body?.title, 160); const message = cleanString(req.body?.message, 2000); const severity = req.body?.severity;
    if (region.length < 2 || title.length < 3 || message.length < 5 || !['info', 'watch', 'warning', 'closure'].includes(severity)) return res.status(400).json({ message: 'Trail notice details are invalid.' });
    const notice = await TrailNotice.create({ region, title, message, severity, active: req.body.active !== false, starts_at: req.body.starts_at ? new Date(req.body.starts_at) : new Date(), ends_at: req.body.ends_at ? new Date(req.body.ends_at) : null, created_by: req.admin.sub });
    return res.status(201).json(notice);
  } catch (error) { return next(error); }
});
router.patch('/safety/notices/:id', async (req, res, next) => { try { const notice = await TrailNotice.findById(req.params.id); if (!notice) return res.status(404).json({ message: 'Notice was not found.' }); for (const field of ['region', 'title', 'message', 'severity', 'active']) if (Object.hasOwn(req.body, field)) notice[field] = field === 'region' || field === 'title' || field === 'message' ? cleanString(req.body[field], field === 'message' ? 2000 : field === 'title' ? 160 : 120) : req.body[field]; for (const field of ['starts_at', 'ends_at']) if (Object.hasOwn(req.body, field)) notice[field] = req.body[field] ? new Date(req.body[field]) : null; await notice.save(); return res.json(notice); } catch (error) { return next(error); } });
router.delete('/safety/notices/:id', async (req, res, next) => { try { const notice = await TrailNotice.findByIdAndUpdate(req.params.id, { $set: { active: false } }); if (!notice) return res.status(404).json({ message: 'Notice was not found.' }); return res.status(204).end(); } catch (error) { return next(error); } });

export default router;
