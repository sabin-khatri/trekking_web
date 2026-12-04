import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { generateSecret, generateURI, verifySync } from 'otplib';
import jwt from 'jsonwebtoken';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const accessLifetimeSeconds = 10 * 60;
const refreshLifetimeMs = 30 * 24 * 60 * 60 * 1000;

function encryptionKey() {
  const key = Buffer.from(process.env.ADMIN_TOTP_ENCRYPTION_KEY || '', 'base64');
  if (key.length !== 32) throw new Error('ADMIN_TOTP_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  return key;
}

export function encryptTotpSecret(secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64url')).join('.');
}

export function decryptTotpSecret(encrypted) {
  const [iv, tag, ciphertext] = String(encrypted).split('.').map((part) => Buffer.from(part, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

export function createTotpEnrollment(email) {
  const secret = generateSecret();
  return { secret, uri: generateURI({ issuer: 'Apex Himalaya Treks', label: email, secret }) };
}

export function verifyTotp(secret, token) {
  if (!/^\d{6}$/.test(String(token || ''))) return false;
  try { return verifySync({ secret, token: String(token) }).valid; } catch { return false; }
}

export function createRefreshToken() {
  return randomBytes(48).toString('base64url');
}

export function hashRefreshToken(token) {
  return hash(token);
}

export function refreshExpiresAt() {
  return new Date(Date.now() + refreshLifetimeMs);
}

export function createAccessToken(admin) {
  return jwt.sign(
    { sub: admin.id, email: admin.email, role: 'admin', token_version: admin.token_version || 0 },
    process.env.JWT_SECRET,
    { expiresIn: accessLifetimeSeconds },
  );
}

export { accessLifetimeSeconds, refreshLifetimeMs };
