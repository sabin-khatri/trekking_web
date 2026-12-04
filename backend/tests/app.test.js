import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

let app;
beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-that-is-long-enough-and-not-production';
  process.env.NODE_ENV = 'test';
  const module = await import('../app.js');
  app = module.createApp();
});

describe('Express app security foundation', () => {
  it('keeps the health endpoint available and adds security headers', async () => {
    const response = await request(app).get('/api/health').expect(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('returns the standard not-found behavior for an unknown API route', async () => {
    await request(app).get('/api/not-a-route').expect(404);
  });
});
