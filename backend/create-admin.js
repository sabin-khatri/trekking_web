import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Admin, connectDatabase } from './db.js';
import logger from './logger.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 12) {
  throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters.');
}

try {
  await connectDatabase();
  const passwordHash = await bcrypt.hash(password, 12);
  const existingAdmin = await Admin.findOne({ email });
  if (existingAdmin) {
    existingAdmin.password_hash = passwordHash;
    existingAdmin.totp_enabled = false;
    existingAdmin.totp_secret_encrypted = '';
    existingAdmin.totp_pending_secret_encrypted = '';
    existingAdmin.refresh_tokens = [];
    existingAdmin.token_version = (existingAdmin.token_version || 0) + 1;
    await existingAdmin.save();
  } else {
    await Admin.create({ email, password_hash: passwordHash });
  }
  logger.info('Admin account ready');
} finally {
  await mongoose.disconnect();
}
