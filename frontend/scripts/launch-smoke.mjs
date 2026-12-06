import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = async (path) => readFile(new URL(path, import.meta.url), 'utf8');
const [app, footer, legal, contact, contactRoute, booking, bookingRoute] = await Promise.all([
  source('../src/App.jsx'),
  source('../src/components/Footer.jsx'),
  source('../src/pages/Legal.jsx'),
  source('../src/pages/Contact.jsx'),
  source('../../backend/routes/contact.js'),
  source('../src/components/features/BookingModal.jsx'),
  source('../../backend/routes/bookings.js'),
]);

for (const route of ['/privacy', '/terms', '/cancellation-policy']) {
  assert.ok(app.includes(`path="${route}"`), `Missing route ${route}`);
  assert.ok(footer.includes(`to="${route}"`), `Missing footer link ${route}`);
}
for (const title of ['Privacy Policy', 'Terms of Service', 'Booking & cancellation policy']) {
  assert.ok(legal.includes(title), `Missing legal page content: ${title}`);
}
assert.ok(contact.includes('TurnstileWidget'), 'Contact form must render Turnstile');
assert.ok(contact.includes('captcha_token: captchaToken'), 'Contact form must submit its Turnstile token');
assert.ok(contactRoute.includes('contactLimiter, requireTurnstile'), 'Contact API must require Turnstile');
assert.ok(booking.includes('termsAccepted') && booking.includes('Terms of Service'), 'Booking form must require terms acceptance');
assert.ok(bookingRoute.includes('terms_accepted !== true'), 'Booking API must enforce terms acceptance');

console.log('Launch readiness smoke checks passed.');
