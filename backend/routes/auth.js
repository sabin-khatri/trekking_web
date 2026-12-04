import { Router } from 'express';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { Admin, AdminActivity } from '../db.js';
import { requireAdmin } from '../auth.js';
import { loginLimiter, refreshLimiter } from '../middleware/rateLimiter.js';
import {
  accessLifetimeSeconds, createAccessToken, createRefreshToken, createTotpEnrollment,
  decryptTotpSecret, encryptTotpSecret, hashRefreshToken, refreshExpiresAt, verifyTotp,
} from '../security/adminSessions.js';

const router = Router();
const REFRESH_COOKIE = 'apex_admin_refresh';
const readRefreshCookie = (req) => {
  const cookie = String(req.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${REFRESH_COOKIE}=`));
  return cookie ? decodeURIComponent(cookie.slice(REFRESH_COOKIE.length + 1)) : '';
};
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/api/auth',
  maxAge: 30 * 24 * 60 * 60 * 1000,
});
const clearRefreshCookie = (res) => res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
function isTrustedOrigin(req) {
  const origin = req.get('origin');
  if (!origin) return process.env.NODE_ENV !== 'production';
  return (process.env.CLIENT_ORIGIN || '').split(',').map((value) => value.trim()).includes(origin);
}

async function audit(req, action, details = {}) {
  try {
    await AdminActivity.create({
      action,
      actor_admin_id: req.admin?.sub || null,
      actor_email: req.admin?.email || '',
      entity_type: 'admin',
      entity_id: req.admin?.sub || '',
      changes: details,
      details: action,
    });
  } catch (error) { req.log?.error({ err: error }, 'Could not save admin security audit event'); }
}

function issueSession(res, admin) {
  const refreshToken = createRefreshToken();
  admin.refresh_tokens = (admin.refresh_tokens || []).filter((session) => new Date(session.expires_at) > new Date());
  admin.refresh_tokens.push({ token_hash: hashRefreshToken(refreshToken), expires_at: refreshExpiresAt() });
  return admin.save().then(() => {
    res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions());
    return {
      access_token: createAccessToken(admin),
      expires_in: accessLifetimeSeconds,
      user: { id: admin.id, name: admin.full_name, email: admin.email, role: admin.role || 'super_admin' },
    };
  });
}

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    const admin = await Admin.findOne({ email });
    if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    }
    if (admin.totp_enabled) {
      if (!req.body.totp_code) return res.json({ challenge_required: true });
      let valid = false;
      try { valid = verifyTotp(decryptTotpSecret(admin.totp_secret_encrypted), req.body.totp_code); } catch { /* Treat unreadable encrypted data as an invalid code. */ }
      if (!valid) return res.status(401).json({ message: 'The authentication code is invalid.' });
    }
    return res.json(await issueSession(res, admin));
  } catch (error) { return next(error); }
});

router.post('/refresh', refreshLimiter, async (req, res, next) => {
  if (!isTrustedOrigin(req)) return res.status(403).json({ message: 'Request origin is not allowed.' });
  const token = readRefreshCookie(req);
  if (!token) return res.status(401).json({ message: 'Admin session expired. Please sign in again.' });
  try {
    const admin = await Admin.findOneAndUpdate(
      { refresh_tokens: { $elemMatch: { token_hash: hashRefreshToken(token), expires_at: { $gt: new Date() } } } },
      { $pull: { refresh_tokens: { token_hash: hashRefreshToken(token) } } },
      { new: true },
    );
    if (!admin) {
      clearRefreshCookie(res);
      return res.status(401).json({ message: 'Admin session expired. Please sign in again.' });
    }
    const response = await issueSession(res, admin);
    await audit({ admin: { sub: admin.id, email: admin.email }, log: req.log }, 'admin.session.refreshed');
    return res.json(response);
  } catch (error) { return next(error); }
});

router.post('/logout', async (req, res, next) => {
  if (!isTrustedOrigin(req)) return res.status(403).json({ message: 'Request origin is not allowed.' });
  try {
    const token = readRefreshCookie(req);
    if (token) await Admin.updateOne({ 'refresh_tokens.token_hash': hashRefreshToken(token) }, { $set: { refresh_tokens: [] }, $inc: { token_version: 1 } });
    clearRefreshCookie(res);
    return res.status(204).end();
  } catch (error) { return next(error); }
});

router.post('/2fa/setup', requireAdmin, async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.admin.sub);
    if (!admin || !(await bcrypt.compare(String(req.body.password || ''), admin.password_hash))) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }
    if (admin.totp_enabled) return res.status(409).json({ message: 'Two-factor authentication is already enabled.' });
    const enrollment = createTotpEnrollment(admin.email);
    admin.totp_pending_secret_encrypted = encryptTotpSecret(enrollment.secret);
    await admin.save();
    await audit(req, 'admin.2fa.setup_started');
    res.set('Cache-Control', 'no-store');
    return res.json({ secret: enrollment.secret, qr_code: await QRCode.toDataURL(enrollment.uri) });
  } catch (error) { return next(error); }
});

router.post('/2fa/enable', requireAdmin, async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.admin.sub);
    if (!admin?.totp_pending_secret_encrypted) return res.status(409).json({ message: 'Start two-factor setup first.' });
    const secret = decryptTotpSecret(admin.totp_pending_secret_encrypted);
    if (!verifyTotp(secret, req.body.code)) return res.status(400).json({ message: 'The authentication code is invalid.' });
    admin.totp_secret_encrypted = admin.totp_pending_secret_encrypted;
    admin.totp_pending_secret_encrypted = '';
    admin.totp_enabled = true;
    admin.token_version += 1;
    admin.refresh_tokens = [];
    await admin.save();
    await audit(req, 'admin.2fa.enabled');
    clearRefreshCookie(res);
    return res.json({ enabled: true, signed_out: true });
  } catch (error) { return next(error); }
});

router.post('/2fa/disable', requireAdmin, async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.admin.sub);
    if (!admin || !(await bcrypt.compare(String(req.body.password || ''), admin.password_hash))) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }
    let valid = false;
    try { valid = admin.totp_enabled && verifyTotp(decryptTotpSecret(admin.totp_secret_encrypted), req.body.code); } catch { /* Treat unreadable encrypted data as an invalid code. */ }
    if (!valid) return res.status(401).json({ message: 'The authentication code is invalid.' });
    admin.totp_enabled = false;
    admin.totp_secret_encrypted = '';
    admin.totp_pending_secret_encrypted = '';
    admin.token_version += 1;
    admin.refresh_tokens = [];
    await admin.save();
    await audit(req, 'admin.2fa.disabled');
    clearRefreshCookie(res);
    return res.json({ enabled: false, signed_out: true });
  } catch (error) { return next(error); }
});

router.get('/me', requireAdmin, async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.admin.sub).select('full_name email totp_enabled');
    if (!admin) return res.status(401).json({ message: 'Admin account was not found.' });
    return res.json({ id: admin.id, name: admin.full_name, email: admin.email, role: admin.role || 'super_admin', two_factor_enabled: admin.totp_enabled });
  } catch (error) { return next(error); }
});

export default router;
