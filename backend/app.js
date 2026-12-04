import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import logger from './logger.js';
import swaggerUi from 'swagger-ui-express';
import * as Sentry from '@sentry/node';
import path from 'node:path';
import { openApiSpec } from './openapi.js';
import { errorHandler } from './middleware/errorHandler.js';
import { sanitizeInputs } from './middleware/sanitize.js';
import { generalLimiter } from './middleware/rateLimiter.js';
import { auditAdminChanges } from './middleware/auditAdminChanges.js';
import authRoutes from './routes/auth.js';
import packageRoutes from './routes/packages.js';
import bookingRoutes from './routes/bookings.js';
import customerRoutes from './routes/customers.js';
import newsletterRoutes from './routes/newsletter.js';
import contactRoutes from './routes/contact.js';
import reviewRoutes from './routes/reviews.js';
import paymentRoutes from './routes/payments.js';
import adminBookingRoutes from './routes/admin/bookings.js';
import adminPackageRoutes from './routes/admin/packages.js';
import adminSettingsRoutes from './routes/admin/settings.js';
import adminSystemRoutes from './routes/admin/system.js';
import adminNewsletterRoutes from './routes/admin/newsletter.js';
import adminDepartureRoutes from './routes/admin/departures.js';
import departureRoutes from './routes/departures.js';
import galleryRoutes from './routes/gallery.js';
import commercialRoutes from './routes/commercial.js';
import adminCommerceRoutes from './routes/admin/commerce.js';
import blogRoutes from './routes/blog.js';
import safetyRoutes from './routes/safety.js';
import adminContentRoutes from './routes/admin/content.js';
import assistantRoutes from './routes/assistant.js';
import analyticsRoutes from './routes/analytics.js';
import operationsRoutes from './routes/admin/operations.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be configured.');

const allowedOrigins = process.env.CLIENT_ORIGIN?.split(',').map((origin) => origin.trim()).filter(Boolean);

export function createApp() {
  const app = express();
  if (process.env.SENTRY_DSN) Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
    sendDefaultPii: false,
    beforeSend(event) {
      if (event.request) {
        if (event.request.url) event.request.url = String(event.request.url).split('?')[0].replace(/(\/checkout\/)[^/]+/g, '$1[redacted]');
        if (event.request.headers) {
          delete event.request.headers.authorization;
          delete event.request.headers.cookie;
        }
        delete event.request.data;
      }
      return event;
    },
  });
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(pinoHttp({
    logger,
    serializers: {
      req(req) {
        const url = String(req.url || '').split('?')[0].replace(/(\/checkout\/)[^/]+/g, '$1[redacted]');
        return { id: req.id, method: req.method, url, remoteAddress: req.remoteAddress };
      },
    },
  }));
  app.use(cors({ origin: allowedOrigins?.length ? allowedOrigins : false, credentials: true }));
  app.use(express.json({ limit: '20kb', verify: (req, _res, buffer) => { req.rawBody = Buffer.from(buffer); } }));
  app.use((req, _res, next) => { req.body ||= {}; next(); });
  app.use(sanitizeInputs);
  app.use(generalLimiter);
  app.use(auditAdminChanges);
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api-docs.json', (_req, res) => res.json(openApiSpec));
  app.use('/media/reviews', express.static(path.resolve(process.env.PUBLIC_MEDIA_DIR || './uploads'), { fallthrough: false, maxAge: '7d', immutable: true, dotfiles: 'deny' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/packages', packageRoutes);
  app.use('/api/departures', departureRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/customer', customerRoutes);
  app.use('/api/newsletter', newsletterRoutes);
  app.use('/api/contact', contactRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/gallery', galleryRoutes);
  app.use('/api/blog', blogRoutes);
  app.use('/api/safety', safetyRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api', commercialRoutes);
  app.use('/api/admin/bookings', adminBookingRoutes);
  app.use('/api/admin/packages', adminPackageRoutes);
  app.use('/api/admin/settings', adminSettingsRoutes);
  app.use('/api/admin', adminSystemRoutes);
  app.use('/api/admin/newsletter', adminNewsletterRoutes);
  app.use('/api/admin/departures', adminDepartureRoutes);
  app.use('/api/admin/commerce', adminCommerceRoutes);
  app.use('/api/admin/content', adminContentRoutes);
  app.use('/api/admin', operationsRoutes);
  app.use((_req, res) => res.status(404).json({ message: 'The requested API route was not found.' }));
  if (process.env.SENTRY_DSN) Sentry.setupExpressErrorHandler(app);
  app.use(errorHandler);
  return app;
}
