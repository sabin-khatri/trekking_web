import { getAdminSession } from './adminAuth';
import { apiRequest } from './api';

async function request(path, options = {}) { const session = await getAdminSession(); if (!session) throw new Error('Admin session expired. Please sign in again.'); return apiRequest(path, { ...options, token: session.access_token }); }
export const fetchAdminAnalytics = () => request('/admin/analytics');
export const fetchAdminNotifications = () => request('/admin/notifications');
export const markAdminNotificationRead = (id) => request(`/admin/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
export const markAllAdminNotificationsRead = () => request('/admin/notifications/read-all', { method: 'POST' });
export const fetchGuidePorters = () => request('/admin/guide-porters');
export const createGuidePorter = (data) => request('/admin/guide-porters', { method: 'POST', body: JSON.stringify(data) });
export const recordStaffPayment = (id, amount, note) => request(`/admin/guide-porters/${encodeURIComponent(id)}/payments`, { method: 'POST', body: JSON.stringify({ amount, note }) });
export const assignDepartureStaff = (id, staff_ids) => request(`/admin/departures/${encodeURIComponent(id)}/staff`, { method: 'POST', body: JSON.stringify({ staff_ids }) });
export const fetchAdminUsers = () => request('/admin/users');
export const createAdminUser = (data) => request('/admin/users', { method: 'POST', body: JSON.stringify(data) });
export const updateAdminUserRole = (id, role) => request(`/admin/users/${encodeURIComponent(id)}/role`, { method: 'PATCH', body: JSON.stringify({ role }) });
