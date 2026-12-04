const endpoint = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verifyTurnstile(token, { remoteIp = '', hostname = '', fetchImpl = fetch } = {}) {
  const configuredSecret = String(process.env.TURNSTILE_SECRET_KEY || '').trim();
  const hasRealSecret = configuredSecret && !/replace-with|change-me|your-|example\.com/i.test(configuredSecret);
  if (!hasRealSecret) return process.env.NODE_ENV !== 'production';
  const secret = configuredSecret;
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set('remoteip', remoteIp);
  try {
    const response = await fetchImpl(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(5000) });
    if (!response.ok) return false;
    const result = await response.json();
    if (result.success !== true) return false;
    const configuredHosts = String(process.env.TURNSTILE_ALLOWED_HOSTNAMES || '').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean);
    const expectedHost = configuredHosts.length ? configuredHosts : [String(hostname).toLowerCase()];
    return !expectedHost[0] || expectedHost.includes(String(result.hostname || '').toLowerCase());
  } catch { return false; }
}

export function requireTurnstile(req, res, next) {
  verifyTurnstile(req.body?.captcha_token, { remoteIp: req.ip, hostname: req.hostname })
    .then((valid) => valid ? next() : res.status(400).json({ message: 'Please complete the security check and try again.', code: 'CAPTCHA_REQUIRED' }))
    .catch(next);
}
