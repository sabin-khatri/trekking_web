import { describe, expect, it } from 'vitest';
import { adminRoleAllows } from '../auth.js';

describe('admin role permissions', () => {
  it('lets super admins access all admin routes', () => {
    expect(adminRoleAllows('super_admin', '/api/admin/settings', 'PATCH')).toBe(true);
  });
  it('limits booking managers to booking operations and blocks refunds', () => {
    expect(adminRoleAllows('booking_manager', '/api/admin/bookings?page=1', 'GET')).toBe(true);
    expect(adminRoleAllows('booking_manager', '/api/admin/bookings/123/refund', 'POST')).toBe(false);
    expect(adminRoleAllows('booking_manager', '/api/admin/settings', 'GET')).toBe(false);
  });
  it('limits content editors to content routes and campaigns', () => {
    expect(adminRoleAllows('content_editor', '/api/admin/content/blog', 'POST')).toBe(true);
    expect(adminRoleAllows('content_editor', '/api/admin/newsletter/campaigns', 'POST')).toBe(true);
    expect(adminRoleAllows('content_editor', '/api/admin/bookings', 'GET')).toBe(false);
  });
  it('allows non-super admins to read their session and log out', () => {
    expect(adminRoleAllows('booking_manager', '/api/auth/me', 'GET')).toBe(true);
    expect(adminRoleAllows('content_editor', '/api/auth/logout', 'POST')).toBe(true);
  });
});
