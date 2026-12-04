import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: [
    'req.headers.authorization', 'req.headers.cookie', 'authorization', 'cookie',
    'password', 'password_hash', 'totp_secret_encrypted', 'refresh_tokens',
    'token', 'secret', 'captcha_token', 'totp_code', 'access_token', 'refresh_token',
    '*.authorization', '*.cookie', '*.password', '*.token', '*.secret',
    'err.config.headers.Authorization', 'err.config.headers.authorization',
  ],
});

export default logger;
