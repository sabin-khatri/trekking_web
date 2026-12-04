import { AdminNotification } from './db.js';

export async function createAdminNotification(type, title, message = '', entityId = '') {
  return AdminNotification.create({ type, title: String(title).slice(0, 180), message: String(message).slice(0, 500), entity_id: String(entityId).slice(0, 120) });
}
