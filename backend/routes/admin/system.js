import { Router } from 'express';
import { Admin, AdminActivity, Booking, NewsletterSubscriber } from '../../db.js';
import { requireAdmin } from '../../auth.js';
import bcrypt from 'bcryptjs';

const router = Router();

router.get('/users', requireAdmin, async (_req, res, next) => {
  try { return res.json(await Admin.find().select('full_name email role totp_enabled created_at').sort({ email: 1 }).lean()); }
  catch (error) { return next(error); }
});

router.post('/users', requireAdmin, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase(); const name = String(req.body?.name || '').trim(); const password = String(req.body?.password || ''); const role = req.body?.role;
    if (!/^\S+@\S+\.\S+$/.test(email) || name.length < 2 || name.length > 120 || password.length < 12 || password.length > 128 || !['super_admin', 'booking_manager', 'content_editor'].includes(role)) return res.status(400).json({ message: 'Enter a valid email, name, 12-128 character password, and role.' });
    const admin = await Admin.create({ email, full_name: name, password_hash: await bcrypt.hash(password, 12), role });
    return res.status(201).json({ id: admin.id, name: admin.full_name, email: admin.email, role: admin.role });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'An admin account already uses this email.' }); return next(error); }
});

router.patch('/users/:id/role', requireAdmin, async (req, res, next) => {
  try {
    const role = req.body?.role;
    if (!['super_admin', 'booking_manager', 'content_editor'].includes(role)) return res.status(400).json({ message: 'Choose a valid admin role.' });
    const admin = await Admin.findById(req.params.id);
    if (!admin) return res.status(404).json({ message: 'Admin account was not found.' });
    if (admin.id === req.admin.sub) return res.status(409).json({ message: 'You cannot change your own role.' });
    if (admin.role === 'super_admin' && role !== 'super_admin' && await Admin.countDocuments({ role: 'super_admin' }) <= 1) return res.status(409).json({ message: 'At least one super admin must remain.' });
    admin.role = role; admin.token_version += 1; admin.refresh_tokens = []; await admin.save();
    return res.json({ id: admin.id, name: admin.full_name, email: admin.email, role: admin.role });
  } catch (error) { return next(error); }
});

const hasConfiguredValue = (key) => {
  const value = String(process.env[key] || '').trim();
  return Boolean(value) && !/replace-with|change-me|your-|example\.com/i.test(value);
};

const hasValidTotpKey = () => Buffer.from(process.env.ADMIN_TOTP_ENCRYPTION_KEY || '', 'base64').length === 32;

// GET /api/admin/readiness
router.get('/readiness', requireAdmin, async (_req, res, next) => {
  try {
    const isProduction = process.env.NODE_ENV === 'production';
    const apiUrl = process.env.API_PUBLIC_URL || '';
    const frontendUrl = process.env.PAYMENT_RESULT_URL || '';

    const [bookingCount, subscriberCount] = await Promise.all([
      Booking.countDocuments(),
      NewsletterSubscriber.countDocuments(),
    ]);

    const checks = {
      database: { ready: true, detail: 'MongoDB is connected.' },
      admin: { ready: Boolean(await Admin.exists()), detail: 'Admin account is available.' },
      email: {
        ready: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'].every(hasConfiguredValue),
        detail: 'SMTP values are present; delivery still needs an inbox check.',
      },
      payment: {
        ready: ['ESEWA_PRODUCT_CODE', 'ESEWA_SECRET_KEY'].every(hasConfiguredValue) && Boolean(apiUrl && frontendUrl),
        detail: 'eSewa credentials and callback URLs are present.',
      },
      deployment: {
        ready: !isProduction || (apiUrl.startsWith('https://') && frontendUrl.startsWith('https://') && Boolean(process.env.CLIENT_ORIGIN)),
        detail: isProduction ? 'Production URLs must use HTTPS and CLIENT_ORIGIN must be set.' : 'Local development configuration.',
      },
      security: {
        ready: hasConfiguredValue('JWT_SECRET') && process.env.JWT_SECRET.length >= 32
          && hasValidTotpKey()
          && (process.env.NODE_ENV !== 'production' || (hasConfiguredValue('TURNSTILE_SECRET_KEY') && hasConfiguredValue('TURNSTILE_ALLOWED_HOSTNAMES') && !/localhost|127\.0\.0\.1/i.test(process.env.TURNSTILE_ALLOWED_HOSTNAMES))),
        detail: 'Use a unique JWT secret, a base64 32-byte TOTP encryption key, and production Turnstile credentials with allowed hostnames.',
      },
    };

    return res.json({
      checks,
      counts: { bookings: bookingCount, newsletterSubscribers: subscriberCount },
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/admin/activity
router.get('/activity', requireAdmin, async (_req, res, next) => {
  try {
    const activity = await AdminActivity.find().sort({ created_at: -1 }).limit(100).lean();
    return res.json(activity);
  } catch (error) {
    return next(error);
  }
});

export default router;
