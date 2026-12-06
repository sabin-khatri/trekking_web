import { apiRequest } from './api';

const SESSION_KEY = 'apex-customer-session';

function readSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); }
  catch { sessionStorage.removeItem(SESSION_KEY); return null; }
}

function saveSession(session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, expires_at: Date.now() + session.expires_in * 1000 }));
}

export function registerCustomer(name, email, password, captchaToken = '') {
  return apiRequest('/customer/register', { method: 'POST', body: JSON.stringify({ name, email, password, captcha_token: captchaToken }) });
}

export async function verifyCustomerEmail(token) {
  const session = await apiRequest('/customer/verify-email', { method: 'POST', body: JSON.stringify({ token }) });
  saveSession(session);
  return session.user;
}

export function resendCustomerVerification(email) {
  return apiRequest('/customer/resend-verification', { method: 'POST', body: JSON.stringify({ email }) });
}

export function requestCustomerPasswordReset(email) {
  return apiRequest('/customer/password-reset/request', { method: 'POST', body: JSON.stringify({ email }) });
}

export function completeCustomerPasswordReset(token, password) {
  return apiRequest('/customer/password-reset/complete', { method: 'POST', body: JSON.stringify({ token, password }) });
}

export async function signInCustomer(email, password) {
  const session = await apiRequest('/customer/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  saveSession(session);
  return session.user;
}

export async function getCustomerSession() {
  const session = readSession();
  if (!session?.access_token || Date.now() >= session.expires_at) { sessionStorage.removeItem(SESSION_KEY); return null; }
  try { await apiRequest('/customer/me', { token: session.access_token }); return session; }
  catch { sessionStorage.removeItem(SESSION_KEY); return null; }
}

export function signOutCustomer() { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem('apex-offline-trip-cache'); localStorage.removeItem('apex-offline-safety-cache'); }

async function authorizedRequest(path, options = {}) {
  const session = await getCustomerSession();
  if (!session) throw new Error('Please sign in again to continue.');
  return apiRequest(path, { ...options, token: session.access_token });
}

export function fetchCustomerBookings() { return authorizedRequest('/customer/bookings'); }
export function fetchCustomerTrip(bookingId) { return authorizedRequest(`/customer/bookings/${encodeURIComponent(bookingId)}/trip`); }
export async function uploadCustomerDocument(bookingId, label, file) {
  const token = await getCustomerToken(); if (!token) throw new Error('Please sign in again to upload documents.');
  const body = new FormData(); body.append('label', label); body.append('document', file);
  const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/customer/bookings/${encodeURIComponent(bookingId)}/documents`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
  const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.message || 'Document upload failed.'); return result;
}

export function updateCustomerPassword(currentPassword, newPassword) {
  return authorizedRequest('/customer/password', { method: 'PATCH', body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }) });
}

export function updateCustomerProfile(name, phone) {
  return authorizedRequest('/customer/profile', { method: 'PATCH', body: JSON.stringify({ name, phone }) });
}

export function updateCustomerPreparation(bookingId, taskId, completed) {
  return authorizedRequest(`/customer/bookings/${encodeURIComponent(bookingId)}/preparation`, { method: 'PATCH', body: JSON.stringify({ taskId, completed }) });
}

export async function getCustomerProfile() {
  const session = await getCustomerSession();
  if (!session) return null;
  return apiRequest('/customer/me', { token: session.access_token });
}

export async function getCustomerToken() { return (await getCustomerSession())?.access_token || ''; }

export async function downloadCustomerInvoice(bookingId) {
  const token = await getCustomerToken();
  if (!token) throw new Error('Please sign in again to download your receipt.');
  const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/customer/bookings/${encodeURIComponent(bookingId)}/invoice`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.message || 'The receipt could not be downloaded.'); }
  const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `apex-receipt-${bookingId}.pdf`; link.click(); URL.revokeObjectURL(url);
}
