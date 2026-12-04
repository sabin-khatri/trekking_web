import { Router } from 'express';
import { Booking, TrekDeparture, TrekPackage } from '../../db.js';
import { requireAdmin } from '../../auth.js';
import { notifyWaitlistForDeparture } from '../../waitlist.js';

const router = Router();
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '')
  && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`))
  && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;

async function withBookedSeats(departures) {
  const reservations = await Booking.aggregate([
    { $match: { status: { $ne: 'cancelled' }, start_date: { $in: departures.map((item) => item.start_date) }, trek_name: { $in: departures.map((item) => item.trek_name) } } },
    { $group: { _id: { trek_name: '$trek_name', start_date: '$start_date' }, seats: { $sum: '$travelers' } } },
  ]);
  const seatsByKey = new Map(reservations.map((item) => [`${item._id.trek_name}|${item._id.start_date}`, item.seats]));
  return departures.map((departure) => {
    const record = departure.toJSON ? departure.toJSON() : departure;
    const booked = seatsByKey.get(`${record.trek_name}|${record.start_date}`) || 0;
    return { ...record, booked, available: Math.max(0, record.capacity - booked) };
  });
}

router.get('/', requireAdmin, async (_req, res, next) => {
  try {
    const departures = await TrekDeparture.find().sort({ start_date: 1, trek_name: 1 });
    return res.json(await withBookedSeats(departures));
  } catch (error) { return next(error); }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const { trek_id, start_date } = req.body || {};
    const capacity = Number(req.body?.capacity);
    if (!trek_id || !validDate(start_date) || !Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
      return res.status(400).json({ message: 'Choose a trek, valid start date, and capacity from 1 to 100.' });
    }
    const trek = await TrekPackage.findOne({ _id: trek_id, status: 'active' }).select('_id name');
    if (!trek) return res.status(404).json({ message: 'Active trek package was not found.' });

    const current = await TrekDeparture.findOne({ trek_id: trek._id, start_date });
    const booked = await Booking.aggregate([
      { $match: { trek_name: trek.name, start_date, status: { $ne: 'cancelled' } } },
      { $group: { _id: null, seats: { $sum: '$travelers' } } },
    ]);
    if (capacity < (booked[0]?.seats || 0)) {
      return res.status(409).json({ message: `Capacity cannot be lower than the ${booked[0].seats} seats already booked.` });
    }
    const departure = current || new TrekDeparture({ trek_id: trek._id, start_date });
    departure.trek_name = trek.name;
    departure.capacity = capacity;
    await departure.save();
    if (departure.is_open) await notifyWaitlistForDeparture(departure.trek_id, departure.start_date);
    return res.json((await withBookedSeats([departure]))[0]);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'A departure already exists for this trek and date.' });
    return next(error);
  }
});

router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    if (typeof req.body?.is_open !== 'boolean') return res.status(400).json({ message: 'Availability status must be open or closed.' });
    const departure = await TrekDeparture.findByIdAndUpdate(req.params.id, { $set: { is_open: req.body.is_open } }, { new: true, runValidators: true });
    if (!departure) return res.status(404).json({ message: 'Departure was not found.' });
    if (departure.is_open) await notifyWaitlistForDeparture(departure.trek_id, departure.start_date);
    return res.json((await withBookedSeats([departure]))[0]);
  } catch (error) { return next(error); }
});

export default router;
