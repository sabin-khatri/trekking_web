import jwt from 'jsonwebtoken';
import { Admin } from './db.js';

export async function requireAdmin(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Admin sign-in required.' });

  let session;
  try {
    session = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Admin session expired. Please sign in again.' });
  }
  if (session.role !== 'admin') return res.status(403).json({ message: 'Admin access required.' });

  try {
    const admin = await Admin.findById(session.sub).select('_id email role token_version');
    if (!admin || (session.token_version || 0) !== (admin.token_version || 0)) {
      return res.status(401).json({ message: 'Admin session expired. Please sign in again.' });
    }
    const role = admin.role || 'super_admin';
    if (!adminRoleAllows(role, req.originalUrl, req.method)) return res.status(403).json({ message: 'This admin role does not have permission for this action.' });
    req.admin = { ...session, email: admin.email, role };
    req.adminRecord = admin;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function adminRoleAllows(role, originalUrl, method) {
  if (role === 'super_admin') return true;
  const path = String(originalUrl || '').split('?')[0];
  if (path === '/api/auth/me' && method === 'GET') return true;
  if (path === '/api/auth/logout' && method === 'POST') return true;
  if (role === 'booking_manager') {
    if (path.startsWith('/api/admin/bookings')) return !(method === 'POST' && /\/refund$/.test(path));
    if (path.startsWith('/api/admin/departures')) return true;
    if (path.startsWith('/api/admin/notifications')) return true;
    if (path.startsWith('/api/admin/guide-porters')) return true;
    if (path.startsWith('/api/admin/analytics')) return method === 'GET';
    return false;
  }
  if (role === 'content_editor') {
    if (path.startsWith('/api/admin/packages') || path.startsWith('/api/admin/content') || path.startsWith('/api/admin/reviews')) return true;
    if (path === '/api/reviews/admin' || /^\/api\/reviews\/admin\/[a-f\d]{24}$/.test(path)) return true;
    if (path.startsWith('/api/admin/newsletter/campaigns')) return true;
    return false;
  }
  return false;
}
