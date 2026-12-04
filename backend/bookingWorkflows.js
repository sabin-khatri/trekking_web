import { Booking, TrekPackage } from './db.js';
import { sendAbandonedBookingEmail, sendBalanceReminderEmail, sendDepartureReminderEmail, sendPostTrekReviewEmail } from './notifications.js';
import logger from './logger.js';

const DAY = 86400000;
const dateOnly = (date) => date.toISOString().slice(0, 10);
const differenceDays = (left, right) => Math.round((Date.parse(`${left}T00:00:00Z`) - Date.parse(`${right}T00:00:00Z`)) / DAY);
const fallbackSlug = (value) => String(value).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

async function sendOnce(booking, key, send) {
  const claimed = await Booking.updateOne({ _id: booking._id, reminders_sent: { $ne: key } }, { $addToSet: { reminders_sent: key } });
  if (!claimed.modifiedCount) return;
  try {
    const result = await send();
    if (result.status !== 'sent') await Booking.updateOne({ _id: booking._id }, { $pull: { reminders_sent: key } });
  } catch (error) {
    await Booking.updateOne({ _id: booking._id }, { $pull: { reminders_sent: key } });
    logger.error({ err: error, bookingId: booking.id, workflow: key }, 'Customer booking workflow email failed');
  }
}

export async function runBookingWorkflows(now = new Date()) {
  const today = dateOnly(now);
  const maxDate = dateOnly(new Date(now.getTime() + 31 * DAY));
  const upcoming = await Booking.find({ status: 'confirmed', start_date: { $gte: today, $lte: maxDate } }).limit(500);
  for (const booking of upcoming) {
    const days = differenceDays(booking.start_date, today);
    for (const reminderDay of [30, 7, 1]) if (days === reminderDay) {
      await sendOnce(booking, `departure:${reminderDay}:${booking.start_date}`, () => sendDepartureReminderEmail(booking, reminderDay));
    }
    if (booking.grand_total > booking.paid_amount) for (const reminderDay of [7, 1]) if (days === reminderDay) {
      await sendOnce(booking, `balance:${reminderDay}:${booking.start_date}`, () => sendBalanceReminderEmail(booking));
    }
  }

  const abandoned = await Booking.find({ status: 'pending', created_at: { $lte: new Date(now.getTime() - DAY) }, abandoned_followup_sent_at: null }).limit(100);
  for (const booking of abandoned) {
    const claimed = await Booking.updateOne({ _id: booking._id, status: 'pending', abandoned_followup_sent_at: null }, { $set: { abandoned_followup_sent_at: now } });
    if (!claimed.modifiedCount) continue;
    try { const result = await sendAbandonedBookingEmail(booking); if (result.status !== 'sent') await Booking.updateOne({ _id: booking._id, abandoned_followup_sent_at: now }, { $set: { abandoned_followup_sent_at: null } }); }
    catch (error) { await Booking.updateOne({ _id: booking._id, abandoned_followup_sent_at: now }, { $set: { abandoned_followup_sent_at: null } }); logger.error({ err: error, bookingId: booking.id }, 'Abandoned booking email failed'); }
  }

  const completed = await Booking.find({ status: 'confirmed', start_date: { $lt: today } }).limit(500);
  for (const booking of completed) {
    const trek = await TrekPackage.findOne({ name: booking.trek_name }).select('slug duration').lean();
    const match = String(trek?.duration || '').match(/\d+/); const durationDays = Math.max(1, Math.min(60, Number(match?.[0] || 1)));
    if (differenceDays(today, booking.start_date) < durationDays + 1) continue;
    const key = `post-trek-review:${booking.start_date}`;
    await sendOnce(booking, key, () => sendPostTrekReviewEmail(booking, trek?.slug || fallbackSlug(booking.trek_name)));
  }
}
