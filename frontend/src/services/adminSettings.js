import { getAdminSession } from './adminAuth';
import { apiRequest } from './api';

async function settingsRequest(path, options = {}) {
  const session = await getAdminSession();
  if (!session) throw new Error('Admin session expired. Please sign in again.');
  return apiRequest(path, { ...options, token: session.access_token });
}

export const fetchAdminSettings = () => settingsRequest('/admin/settings');
export const fetchAdminReadiness = () => settingsRequest('/admin/readiness');

export const saveAdminProfile = (profile) => settingsRequest('/admin/settings/profile', {
  method: 'PATCH',
  body: JSON.stringify(profile),
});

export const changeAdminPassword = (currentPassword, newPassword) => settingsRequest('/admin/settings/password', {
  method: 'PATCH',
  body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
});

export const startAdminTotp = (password) => settingsRequest('/auth/2fa/setup', {
  method: 'POST', body: JSON.stringify({ password }),
});

export const enableAdminTotp = (code) => settingsRequest('/auth/2fa/enable', {
  method: 'POST', body: JSON.stringify({ code }),
});

export const disableAdminTotp = (password, code) => settingsRequest('/auth/2fa/disable', {
  method: 'POST', body: JSON.stringify({ password, code }),
});
