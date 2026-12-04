import { Router } from 'express';
import { RegionSafety, TrailNotice } from '../db.js';

const router = Router();
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
router.get('/notices', async (req, res, next) => {
  try {
    const region = String(req.query.region || '').trim(); const now = new Date();
    const notices = await TrailNotice.find({ active: true, ...(region ? { region: new RegExp(`^${escapeRegex(region)}$`, 'i') } : {}), starts_at: { $lte: now }, $or: [{ ends_at: null }, { ends_at: { $gt: now } }] }).select('-created_by -__v').sort({ severity: -1, starts_at: -1 }).lean();
    return res.json(notices);
  } catch (error) { return next(error); }
});
router.get('/regions', async (_req, res, next) => {
  try { return res.json(await RegionSafety.find().select('-updated_by -__v').sort({ region: 1 }).lean()); }
  catch (error) { return next(error); }
});
export default router;
