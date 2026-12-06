import { apiRequest } from './api';

const SESSION_KEY = 'apex-admin-session';

function saveSession(session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export async function signInAdmin(email, password, totpCode = '') {
  const session = await apiRequest('/auth/login', {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify({ email, password, totp_code: totpCode }),
  });
  if (session.challenge_required) return session;
  saveSession({ ...session, expires_at: Date.now() + session.expires_in * 1000 });
  return session.user;
}

export async function refreshAdminSession() {
  const session = await apiRequest('/auth/refresh', { method: 'POST', credentials: 'include' });
  saveSession({ ...session, expires_at: Date.now() + session.expires_in * 1000 });
  return session;
}

export async function getAdminSession() {
  const session = readSession();
  if (!session?.access_token || Date.now() >= session.expires_at) {
    try { return await refreshAdminSession(); } catch { sessionStorage.removeItem(SESSION_KEY); return null; }
  }
  try {
    await apiRequest('/auth/me', { token: session.access_token });
    return session;
  } catch (error) {
    if (error.status === 401) {
      try { return await refreshAdminSession(); } catch { /* Clear a revoked or expired session below. */ }
    }
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export async function signOutAdmin() {
  try { await apiRequest('/auth/logout', { method: 'POST', credentials: 'include' }); } catch { /* Always clear the local session. */ }
  sessionStorage.removeItem(SESSION_KEY);
}
