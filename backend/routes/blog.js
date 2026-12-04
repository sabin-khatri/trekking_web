import { Router } from 'express';
import { BlogPost } from '../db.js';

const router = Router();
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 9));
    const filter = { status: 'published', published_at: { $lte: new Date() } };
    if (req.query.tag) filter.tags = String(req.query.tag).slice(0, 40);
    const [posts, total] = await Promise.all([BlogPost.find(filter).select('title slug excerpt cover_image_url tags seo_title seo_description published_at related_trek_ids').sort({ published_at: -1 }).skip((page - 1) * limit).limit(limit).lean(), BlogPost.countDocuments(filter)]);
    return res.json({ posts, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) { return next(error); }
});
router.get('/:slug', async (req, res, next) => {
  try {
    const post = await BlogPost.findOne({ slug: String(req.params.slug).toLowerCase(), status: 'published', published_at: { $lte: new Date() } }).select('title slug excerpt body_html cover_image_url tags seo_title seo_description published_at related_trek_ids').populate('related_trek_ids', 'name slug image_url region duration price').lean();
    if (!post) return res.status(404).json({ message: 'Article was not found.' });
    return res.json(post);
  } catch (error) { return next(error); }
});
export default router;
