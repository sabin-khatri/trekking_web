import 'dotenv/config';
import { createApp } from './app.js';
import logger from './logger.js';
import { Admin, AdminActivity, Booking, connectDatabase, NewsletterSubscriber } from './db.js';
import { sendAdminBookingAlert, sendAdminWeeklyReport } from './notifications.js';
import { runBookingWorkflows } from './bookingWorkflows.js';

await connectDatabase();

const pendingReminderTimer = setInterval(async () => {
  const configured = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.ADMIN_EMAIL;
  if (!configured || ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'].some((key) => !process.env[key])) return;
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const pending = await Booking.find({ status: 'pending', created_at: { $lte: cutoff }, admin_reminder_sent_at: null }).limit(50);
  for (const booking of pending) {
    try {
      const result = await sendAdminBookingAlert(booking, { reminder: true });
      if (result.status === 'sent') {
        booking.admin_reminder_sent_at = new Date();
        await booking.save();
        await AdminActivity.create({ action: 'notification.pending_reminder', booking_reference: booking.booking_reference, booking_id: booking.id, details: 'Admin reminder email: sent' });
      }
    } catch (error) { logger.error({ err: error, bookingReference: booking.booking_reference }, 'Pending booking reminder failed'); }
  }
}, 15 * 60 * 1000);
pendingReminderTimer.unref();

function isoWeekKey(date) {
  const thursday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const firstDay = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((thursday - firstDay) / 86400000) + 1) / 7);
  return `${thursday.getUTCFullYear()}-${String(week).padStart(2, '0')}`;
}

async function sendWeeklyReports() {
  const now = new Date();
  if (now.getUTCDay() !== 1 || now.getUTCHours() !== 9) return;
  const weekKey = isoWeekKey(now);
  const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const startFilter = { created_at: { $gte: start, $lt: now } };
  const [bookings, pending, confirmed, cancelled, paid, subscribers] = await Promise.all([
    Booking.countDocuments(startFilter),
    Booking.countDocuments({ ...startFilter, status: 'pending' }),
    Booking.countDocuments({ ...startFilter, status: 'confirmed' }),
    Booking.countDocuments({ ...startFilter, status: 'cancelled' }),
    Booking.aggregate([{ $match: startFilter }, { $group: { _id: null, amount: { $sum: '$paid_amount' } } }]),
    NewsletterSubscriber.countDocuments({ subscribed_at: { $gte: start, $lt: now } }),
  ]);
  const admins = await Admin.find({ 'notification_preferences.weeklyReport': true }).select('_id email weekly_report_sent_week').lean();
  for (const admin of admins) {
    const claimed = await Admin.findOneAndUpdate(
      { _id: admin._id, 'notification_preferences.weeklyReport': true, weekly_report_sent_week: { $ne: weekKey } },
      { $set: { weekly_report_sent_week: weekKey } }, { new: true },
    );
    if (!claimed) continue;
    try {
      const result = await sendAdminWeeklyReport(admin, {
        periodStart: start.toISOString().slice(0, 10), periodEnd: now.toISOString().slice(0, 10),
        bookings, pending, confirmed, cancelled, revenue: paid[0]?.amount || 0, subscribers,
      });
      if (result.status !== 'sent') {
        await Admin.updateOne({ _id: admin._id, weekly_report_sent_week: weekKey }, { $set: { weekly_report_sent_week: '' } });
      } else await AdminActivity.create({ action: 'notification.weekly_report', details: `Weekly report sent for ${weekKey}` });
    } catch (error) {
      await Admin.updateOne({ _id: admin._id, weekly_report_sent_week: weekKey }, { $set: { weekly_report_sent_week: '' } });
      logger.error({ err: error, adminId: admin._id }, 'Weekly report failed');
    }
  }
}

const weeklyReportTimer = setInterval(() => sendWeeklyReports().catch((error) => logger.error({ err: error }, 'Weekly report job failed')), 5 * 60 * 1000);
weeklyReportTimer.unref();

const bookingWorkflowTimer = setInterval(() => runBookingWorkflows().catch((error) => logger.error({ err: error }, 'Booking workflow run failed')), 15 * 60 * 1000);
bookingWorkflowTimer.unref();

const app = createApp();
const port = Number(process.env.PORT || 3001);
app.listen(port, () => logger.info({ port }, 'API server listening'));
