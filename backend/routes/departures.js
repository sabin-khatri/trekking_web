import { Router } from 'express';
import { Booking, TrekDeparture, TrekPackage } from '../db.js';

const router = Router();
router.get('/', async (req, res, next) => {
  try {
    const key = String(req.query.trek || '').trim();
    if (!key || key.length > 160) return res.status(400).json({ message: 'Choose a valid trek package.' });
    const trek = await TrekPackage.findOne({ $or: [{ slug: key.toLowerCase() }, { name: key }], status: 'active' }).select('_id name');
    if (!trek) return res.status(404).json({ message: 'Trek package was not found.' });
    const departures = await TrekDeparture.find({ trek_id: trek._id }).sort({ start_date: 1 }).lean();
    const reservations = await Booking.aggregate([
      { $match: { trek_name: trek.name, status: { $ne: 'cancelled' }, start_date: { $in: departures.map((item) => item.start_date) } } },
      { $group: { _id: '$start_date', seats: { $sum: '$travelers' } } },
    ]);
    const bookedByDate = new Map(reservations.map((row) => [row._id, row.seats]));
    return res.json({
      configured: departures.length > 0,
      dates: departures.filter((item) => item.start_date >= new Date().toISOString().slice(0, 10))
        .map((item) => ({ start_date: item.start_date, available: item.is_open ? Math.max(0, item.capacity - (bookedByDate.get(item.start_date) || 0)) : 0, is_open: item.is_open })),
    });
  } catch (error) { return next(error); }
});
export default router;
