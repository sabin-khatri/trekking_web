import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateSync } from 'otplib';
import {
  createRefreshToken, createTotpEnrollment, decryptTotpSecret, encryptTotpSecret,
  hashRefreshToken, verifyTotp,
} from '../security/adminSessions.js';
import { verifyTurnstile } from '../middleware/turnstile.js';

beforeEach(() => {
  process.env.ADMIN_TOTP_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
});

describe('admin security helpers', () => {
  it('encrypts TOTP secrets and rejects corrupted ciphertext', () => {
    const cipher = encryptTotpSecret('JBSWY3DPEHPK3PXP');
    expect(decryptTotpSecret(cipher)).toBe('JBSWY3DPEHPK3PXP');
    expect(() => decryptTotpSecret(`${cipher.slice(0, -2)}xx`)).toThrow();
  });

  it('creates and verifies authenticator challenges', () => {
    const enrollment = createTotpEnrollment('admin@example.com');
    const code = generateSync({ secret: enrollment.secret });
    expect(enrollment.uri).toContain('otpauth://totp/');
    expect(verifyTotp(enrollment.secret, code)).toBe(true);
    expect(verifyTotp(enrollment.secret, 'invalid')).toBe(false);
  });

  it('creates opaque refresh tokens and stores only stable hashes', () => {
    const token = createRefreshToken();
    expect(token.length).toBeGreaterThan(50);
    expect(hashRefreshToken(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashRefreshToken(token)).not.toBe(token);
  });
});

describe('Turnstile verification', () => {
  it('permits local development without provider configuration', async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    process.env.NODE_ENV = 'development';
    await expect(verifyTurnstile('')).resolves.toBe(true);
  });

  it('requires a token in production when configured', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'server-secret';
    process.env.NODE_ENV = 'production';
    await expect(verifyTurnstile('')).resolves.toBe(false);
  });

  it('posts token verification server-side and honors the provider result', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'server-secret';
    process.env.TURNSTILE_ALLOWED_HOSTNAMES = 'example.com';
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, hostname: 'example.com' }) });
    await expect(verifyTurnstile('challenge-token', { remoteIp: '127.0.0.1', hostname: 'example.com', fetchImpl })).resolves.toBe(true);
    expect(fetchImpl).toHaveBeenCalledOnce();
    const body = fetchImpl.mock.calls[0][1].body;
    expect(body.get('secret')).toBe('server-secret');
    expect(body.get('response')).toBe('challenge-token');
    delete process.env.TURNSTILE_ALLOWED_HOSTNAMES;
  });
});
