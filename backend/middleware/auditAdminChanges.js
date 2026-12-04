import { AdminActivity } from '../db.js';

const allowedFields = new Set([
  'status', 'name', 'email', 'notifications', 'price', 'description', 'image_url', 'featured',
  'region', 'duration', 'difficulty', 'maxGroupSize', 'capacity', 'is_open', 'trek_name', 'paymentMethod', 'provider',
]);

function safeChanges(body) {
  return Object.fromEntries(Object.entries(body || {}).filter(([key]) => allowedFields.has(key)).map(([key, value]) => {
    if (typeof value === 'string') return [key, value.replace(/[<>"'`]/g, '').slice(0, 500)];
    if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return [key, value];
    if (key === 'notifications' && value && typeof value === 'object' && !Array.isArray(value)) {
      return [key, Object.fromEntries(Object.entries(value).filter(([, item]) => typeof item === 'boolean'))];
    }
    return [key, '[omitted]'];
  }));
}

export function auditAdminChanges(req, res, next) {
  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return next();
  res.once('finish', () => {
    if (!req.admin || res.statusCode < 200 || res.statusCode >= 400) return;
    const changes = safeChanges(req.body);
    const path = req.path.split('/').filter(Boolean);
    const record = {
      action: `admin.${method.toLowerCase()}`,
      actor_admin_id: req.admin.sub,
      actor_email: req.admin.email || '',
      entity_type: path[1] === 'admin' ? path[2] || 'admin' : path[1] || 'admin',
      entity_id: path.find((part) => /^[a-f\d]{24}$/i.test(part)) || '',
      changes,
      details: `${method} ${req.path}`.slice(0, 500),
    };
    AdminActivity.create(record).catch((error) => req.log?.error({ err: error }, 'Could not save admin audit event'));
  });
  return next();
}
