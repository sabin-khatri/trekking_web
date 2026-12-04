import { Booking, TrekDeparture, WaitlistEntry } from './db.js';
import { sendWaitlistSeatOpenEmail } from './notifications.js';
import logger from './logger.js';
import { createAdminNotification } from './adminNotifications.js';

export async function notifyWaitlistForDeparture(trekId, startDate) {
  const departure = await TrekDeparture.findOne({ trek_id: trekId, start_date: startDate, is_open: true }).lean();
  if (!departure) return 0;
  const reservations = await Booking.aggregate([
    { $match: { trek_name: departure.trek_name, start_date: startDate, status: { $ne: 'cancelled' } } },
    { $group: { _id: null, seats: { $sum: '$travelers' } } },
  ]);
  let seats = Math.max(0, departure.capacity - (reservations[0]?.seats || 0));
  if (!seats) return 0;
  const waiting = await WaitlistEntry.find({ trek_id: trekId, start_date: startDate, status: 'waiting' }).sort({ created_at: 1 }).limit(100);
  let notified = 0;
  for (const entry of waiting) {
    if (entry.travelers > seats) continue;
    try {
      const result = await sendWaitlistSeatOpenEmail(entry);
      if (result.status !== 'sent') continue;
      entry.status = 'notified'; entry.notified_at = new Date(); await entry.save();
      seats -= entry.travelers; notified += 1;
    } catch (error) { logger.error({ err: error, waitlistId: entry.id }, 'Waitlist availability email failed'); }
  }
  if (notified) await createAdminNotification('waitlist_triggered', 'Waitlist notified', `${notified} waitlist member(s) were notified for ${departure.trek_name} on ${startDate}.`, String(trekId)).catch((error) => logger.error({ err: error }, 'Waitlist notification record failed'));
  return notified;
}
