import { Router } from 'express';
import mongoose from 'mongoose';
import { AdminNotification, AnalyticsEvent, Booking, GuidePorter, TrekDeparture } from '../../db.js';
import { requireAdmin } from '../../auth.js';

const router = Router();
router.get('/notifications', requireAdmin, async (_req, res, next) => {
  try { const [items, unread] = await Promise.all([AdminNotification.find().sort({ created_at: -1 }).limit(100).lean(), AdminNotification.countDocuments({ read_at: null })]); return res.json({ notifications: items, unread }); }
  catch (error) { return next(error); }
});
router.patch('/notifications/:id/read', requireAdmin, async (req, res, next) => {
  try { const item = await AdminNotification.findByIdAndUpdate(req.params.id, { $set: { read_at: new Date() } }, { new: true }); if (!item) return res.status(404).json({ message: 'Notification was not found.' }); return res.json(item); }
  catch (error) { return next(error); }
});
router.post('/notifications/read-all', requireAdmin, async (_req, res, next) => {
  try { await AdminNotification.updateMany({ read_at: null }, { $set: { read_at: new Date() } }); return res.json({ success: true }); }
  catch (error) { return next(error); }
});
router.get('/analytics', requireAdmin, async (req, res, next) => {
  try {
    const to = new Date(); const from = new Date(to); from.setDate(from.getDate() - 365);
    const [payments, bookingsByTrek, countries, departureRows, eventTotals, sources, statuses] = await Promise.all([
      Booking.aggregate([{ $unwind: '$payment_attempts' }, { $match: { 'payment_attempts.status': 'complete', 'payment_attempts.completed_at': { $gte: from, $lte: to } } }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$payment_attempts.completed_at' } }, revenue: { $sum: '$payment_attempts.amount' }, payments: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Booking.aggregate([{ $match: { created_at: { $gte: from, $lte: to } } }, { $group: { _id: '$trek_name', bookings: { $sum: 1 }, travelers: { $sum: '$travelers' } } }, { $sort: { bookings: -1 } }, { $limit: 10 }]),
      Booking.aggregate([{ $match: { created_at: { $gte: from, $lte: to } } }, { $group: { _id: { $ifNull: ['$customer_country', 'Unknown'] }, bookings: { $sum: 1 } } }, { $sort: { bookings: -1 } }, { $limit: 10 }]),
      TrekDeparture.find().select('trek_name start_date capacity is_open').lean(),
      AnalyticsEvent.aggregate([{ $match: { created_at: { $gte: from, $lte: to } } }, { $group: { _id: '$event', count: { $sum: 1 } } }]),
      AnalyticsEvent.aggregate([{ $match: { created_at: { $gte: from, $lte: to } } }, { $group: { _id: '$source', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 10 }]),
      Booking.aggregate([{ $match: { created_at: { $gte: from, $lte: to } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);
    const seats = await Booking.aggregate([{ $match: { status: { $ne: 'cancelled' }, start_date: { $in: departureRows.map((row) => row.start_date) }, trek_name: { $in: departureRows.map((row) => row.trek_name) } } }, { $group: { _id: { trek_name: '$trek_name', start_date: '$start_date' }, seats: { $sum: '$travelers' } } }]);
    const seatMap = new Map(seats.map((item) => [`${item._id.trek_name}|${item._id.start_date}`, item.seats]));
    const eventMap = Object.fromEntries(eventTotals.map((item) => [item._id, item.count]));
    const statusMap = Object.fromEntries(statuses.map((item) => [item._id, item.count]));
    return res.json({ revenue_by_month: payments, bookings_by_trek: bookingsByTrek, top_countries: countries, booking_sources: sources, conversion_funnel: { trek_views: eventMap.trek_view || 0, booking_requests: eventMap.booking_request || 0, confirmed: statusMap.confirmed || 0, paid: await Booking.countDocuments({ payment_status: 'paid', created_at: { $gte: from, $lte: to } }) }, seat_occupancy: departureRows.map((row) => ({ ...row, booked: seatMap.get(`${row.trek_name}|${row.start_date}`) || 0, occupancy_percent: Math.round(((seatMap.get(`${row.trek_name}|${row.start_date}`) || 0) / row.capacity) * 100) })) });
  } catch (error) { return next(error); }
});

router.get('/guide-porters', requireAdmin, async (_req, res, next) => { try { return res.json(await GuidePorter.find().sort({ active: -1, name: 1 }).lean()); } catch (error) { return next(error); } });
router.post('/guide-porters', requireAdmin, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim(); const type = req.body?.type; const languages = Array.isArray(req.body?.languages) ? req.body.languages.slice(0, 20).map((v) => String(v).trim().slice(0, 40)).filter(Boolean) : []; const certifications = Array.isArray(req.body?.certifications) ? req.body.certifications.slice(0, 30).map((v) => String(v).trim().slice(0, 120)).filter(Boolean) : [];
    if (name.length < 2 || !['guide', 'porter'].includes(type)) return res.status(400).json({ message: 'Enter a name and choose guide or porter.' });
    const availability = Array.isArray(req.body?.availability) ? req.body.availability.slice(0, 30) : [];
    if (availability.some((range) => !range?.start_date || !range?.end_date || Number.isNaN(Date.parse(range.start_date)) || Number.isNaN(Date.parse(range.end_date)) || new Date(range.start_date) > new Date(range.end_date))) return res.status(400).json({ message: 'Availability dates are invalid.' });
    const staff = await GuidePorter.create({ name, type, phone: String(req.body.phone || '').slice(0, 40), email: String(req.body.email || '').slice(0, 320), languages, certifications, availability });
    return res.status(201).json(staff);
  } catch (error) { return next(error); }
});
router.patch('/guide-porters/:id', requireAdmin, async (req, res, next) => {
  try {
    const staff = await GuidePorter.findById(req.params.id); if (!staff) return res.status(404).json({ message: 'Guide or porter was not found.' });
    for (const field of ['name', 'type', 'phone', 'email', 'active']) if (Object.hasOwn(req.body, field)) staff[field] = typeof req.body[field] === 'string' ? req.body[field].slice(0, field === 'name' ? 120 : field === 'email' ? 320 : 40) : req.body[field];
    for (const field of ['languages', 'certifications', 'availability']) if (Object.hasOwn(req.body, field) && Array.isArray(req.body[field])) staff[field] = req.body[field].slice(0, 30);
    await staff.save(); return res.json(staff);
  } catch (error) { return next(error); }
});
router.post('/guide-porters/:id/payments', requireAdmin, async (req, res, next) => {
  try {
    const amount = Number(req.body?.amount); if (!Number.isSafeInteger(amount) || amount < 1) return res.status(400).json({ message: 'Payment must be a positive whole NPR amount.' });
    const staff = await GuidePorter.findById(req.params.id); if (!staff) return res.status(404).json({ message: 'Guide or porter was not found.' });
    staff.payment_records.push({ amount, currency: 'NPR', note: String(req.body?.note || '').slice(0, 300), paid_at: new Date() }); await staff.save(); return res.status(201).json(staff.payment_records.at(-1));
  } catch (error) { return next(error); }
});
router.post('/departures/:id/staff', requireAdmin, async (req, res, next) => {
  try {
    const departure = await TrekDeparture.findById(req.params.id); if (!departure) return res.status(404).json({ message: 'Departure was not found.' });
    const ids = req.body?.staff_ids; if (!Array.isArray(ids) || ids.length > 20 || ids.some((id) => !mongoose.isValidObjectId(id))) return res.status(400).json({ message: 'Choose up to 20 valid staff members.' });
    const staff = await GuidePorter.find({ _id: { $in: ids }, active: true }); if (staff.length !== new Set(ids.map(String)).size) return res.status(400).json({ message: 'One or more staff records are inactive or missing.' });
    departure.staff_assignments = ids; await departure.save(); return res.json({ staff_assignments: departure.staff_assignments });
  } catch (error) { return next(error); }
});

export default router;
