import { getAdminSession } from './adminAuth';
import { apiRequest } from './api';

async function request(path, options = {}) {
  const session = await getAdminSession();
  if (!session) throw new Error('Admin session expired. Please sign in again.');
  return apiRequest(path, { ...options, token: session.access_token });
}
export const fetchCommerce = async () => Promise.all([
  request('/admin/commerce/promos'), request('/admin/commerce/addons'), request('/admin/commerce/custom-trek-requests'), request('/admin/commerce/waitlist'), request('/currency'),
]);
export const createPromo = (data) => request('/admin/commerce/promos', { method: 'POST', body: JSON.stringify(data) });
export const updatePromo = (id, data) => request(`/admin/commerce/promos/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) });
export const createAddon = (data) => request('/admin/commerce/addons', { method: 'POST', body: JSON.stringify(data) });
export const updateAddon = (id, data) => request(`/admin/commerce/addons/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) });
export const sendCustomQuote = (id, data) => request(`/admin/commerce/custom-trek-requests/${encodeURIComponent(id)}/quote`, { method: 'PATCH', body: JSON.stringify(data) });
export const saveExchangeRates = (data) => request('/admin/commerce/currency', { method: 'POST', body: JSON.stringify(data) });
