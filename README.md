# Apex Himalaya Treks

Trekking packages frontend built with React, Vite, and Tailwind CSS, with an Express and MongoDB backend for bookings and admin sign-in.

## Requirements

- Node.js 20 or newer
- npm
- MongoDB Community Server running locally, or a MongoDB Atlas connection URI

## Run the backend

In a terminal:

```bash
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. For local MongoDB, the example URI connects to `mongodb://127.0.0.1:27017/apex_himalaya`.

Generate a unique JWT secret (at least 32 characters) and use an admin password with at least 12 characters. Keep `.env` files private and out of source control. After setting the values, initialize the admin and start the API as shown below.

Set `ADMIN_TOTP_ENCRYPTION_KEY` to a unique base64-encoded 32-byte key before enabling admin two-factor authentication. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Configure a Cloudflare Turnstile secret and allowed hostnames in `TURNSTILE_SECRET_KEY` and `TURNSTILE_ALLOWED_HOSTNAMES`; set the matching public site key as `VITE_TURNSTILE_SITE_KEY` in the frontend build environment. Local development skips provider verification when no Turnstile secret is set. Production form submissions require a valid Turnstile token. Optional backend and frontend Sentry reporting is enabled by setting `SENTRY_DSN` and `VITE_SENTRY_DSN` respectively.

To email customers when an admin confirms or cancels a booking, also set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` using credentials from your email provider. Without SMTP settings, the booking status still saves and the dashboard reports that no email was sent.

Customer signup now requires email verification. The same SMTP settings send verification and password reset links; set `CLIENT_PUBLIC_URL` to the public frontend origin in production so links point to the deployed website. Verification links expire after 24 hours and password reset links expire after 30 minutes. Once a customer verifies their address, unlinked guest bookings with the exact same email are attached to the account. Customers can update their name and phone and keep a trip preparation checklist for each account booking.

For eSewa sandbox checkout, register a merchant sandbox account and set `ESEWA_ENV=sandbox`, `ESEWA_PRODUCT_CODE`, and `ESEWA_SECRET_KEY`. For Khalti sandbox checkout, set `KHALTI_ENV=sandbox` and `KHALTI_SECRET_KEY`. `API_PUBLIC_URL` must point to the backend and `PAYMENT_RESULT_URL` to the frontend payment-result page. Booking requests do not collect payment. When an admin confirms availability, the backend emails secure payment links for a 20% deposit and full payment through configured providers; if a deposit is paid, the admin can send a link for the remaining balance. Payments are recorded only after the backend verifies the provider response. For production, use merchant-provided live credentials, set the provider environment to `production`, and use public HTTPS URLs.

### Phase 2 commerce setup

Booking quotes are calculated by the backend in NPR. Admin > **Revenue tools** manages add-ons, promo codes, seasonal discounts, and NPR-per-USD/EUR display rates. Group discounts begin at 4 travelers (5% for 4–5, 10% for 6+); early-bird (90+ days) and configured seasonal discounts stack on the trek subtotal. Promo codes can be percentage or fixed NPR, expire, have a use limit, and be restricted to trek package IDs through the admin API. The booking form sends selections only; the server validates and recalculates all prices.

Set `STRIPE_SECRET_KEY` to a Stripe **test-mode** secret key to enable the optional international card payment choice in Admin > Bookings. Set admin-managed USD/EUR exchange rates before creating a Stripe link. `STRIPE_WEBHOOK_SECRET` enables signed webhook reconciliation; configure Stripe to send `checkout.session.completed` events to `https://YOUR_API/api/payments/stripe/webhook`. The success redirect also verifies the Checkout Session directly. Stripe keys remain backend-only. eSewa and Khalti remain NPR payment options.

Admins can record full or partial refunds. Stripe refunds are submitted through Stripe when the selected paid transaction is available; eSewa/Khalti refunds are recorded for manual processing because this integration does not have provider refund APIs configured. Customers with recorded payments can download a private PDF receipt from their account, and payment confirmation emails attach the receipt.

The custom trek page submits a quote request; admins prepare an amount and day-by-day itinerary in Admin > **Revenue tools**, which is emailed to the customer when SMTP is configured. Full departures offer a waitlist. When capacity becomes available, the system emails the next waiting group that fits; seats are not reserved by the email. Scheduled workflows send departure reminders at 30, 7, and 1 day, balance reminders at 7 and 1 day, a pending-request follow-up, and a post-trek review request. These email jobs run from the API process and require SMTP settings.

## Local smoke check

After both servers are running, use this sequence to check the main workflows:

1. Open `/api/health` on the API and confirm it returns `{"status":"ok"}`.
2. Subscribe from the home page, then submit the same email again. The page should confirm the request without creating duplicate subscribers.
3. Submit a booking from a trek page, save its booking reference, and track it from the footer's **Track Booking** link using the same email.
4. Sign in to `/admin`, confirm the booking, and inspect its email/payment status. Test checkout with configured sandbox credentials before switching to production credentials.
5. In Admin > **System**, refresh readiness and check the database, admin, SMTP, payment provider and deployment items. It also shows saved booking and subscriber totals.

Email and payment delivery require real provider credentials; successful local form submission alone does not verify delivery. Keep provider credentials on the backend only.

Create or reset the admin account and start the API:

```bash
npm run db:create-admin
npm run dev
```

The API listens on `http://localhost:3001`; API documentation is available at `http://localhost:3001/api-docs`. The Vite development server proxies `/api` requests to it. For deployment, copy `frontend/.env.example` to `frontend/.env.production` and set `VITE_API_URL` to the backend public HTTPS origin. Configure the backend's `CLIENT_ORIGIN`, `CLIENT_PUBLIC_URL`, `API_PUBLIC_URL`, `PAYMENT_RESULT_URL`, and production merchant/email credentials in the hosting provider's secret settings. Set `NODE_ENV=production`; Admin > **System** reports whether production URLs and JWT requirements are met. Deploy the frontend and API over HTTPS, then run the smoke-check sequence against the deployed site with a small sandbox payment before switching payment providers to live mode.

Admin access now uses a 10-minute bearer token and a rotating 30-day refresh token in an HttpOnly cookie. Admin sign-in can require a TOTP authenticator code after 2FA is enabled from Admin > **Settings**. The encryption key must remain stable across deployments or enrolled authenticators cannot be verified. Password changes, the `db:create-admin` reset command, and 2FA disablement revoke admin sessions; the reset command also clears TOTP enrollment. Admin mutations are recorded with the acting admin, changed fields, and timestamp in **History**. API logs use Pino and redact authorization, cookie, token, and password fields; Sentry is optional and does not send default personal data.

Run backend tests with `cd backend && npm test`. Frontend checks use `cd frontend && npm run lint && npm run build`.

Create a compressed MongoDB archive with `cd backend && npm run db:backup`. Run it on a host with MongoDB Database Tools (`mongodump`) installed and a `MONGODB_URI` that can reach the database. The script writes timestamped files under `MONGODB_BACKUP_DIR` and prunes its own archives older than `MONGODB_BACKUP_RETENTION_DAYS`. For a daily 02:00 Linux schedule, add `0 2 * * * cd /path/to/trekking_react/backend && npm run db:backup` to that host's crontab; use Task Scheduler on Windows. Keep backups on access-controlled, encrypted storage. Restore with `mongorestore --uri "$MONGODB_URI" --archive=PATH_TO_ARCHIVE --gzip` after reviewing the target database carefully.

Docker deployment is available through the root `compose.yaml`. Copy root `.env.example` to `.env` and replace the MongoDB passwords and Turnstile site key; create `backend/.env` from `backend/.env.example` with secrets and service configuration. Then run `docker compose up --build -d`. The site is served on port 8080, the API and MongoDB are internal/localhost-bound, and the API connects with a database-scoped MongoDB user. MongoDB data persists in a named volume. For production, set `NODE_ENV=production`, use public HTTPS callback/origin URLs and production credentials, then put the stack behind an HTTPS reverse proxy.

On backend startup, the existing bundled trek catalog is added to MongoDB when a matching package is missing. Admin package edits then power the customer-facing package pages and server-side booking prices. Deleting a package from the admin panel archives it by setting it inactive, preserving old booking records.

## Run the frontend

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite prints the local URL, usually `http://localhost:5173`.

## Build

```bash
cd frontend
npm run build
```

The production files are generated in `frontend/dist/`.

## Features

- Browse, search, filter, and compare trekking packages
- Subscribe to trek updates with validated, duplicate-safe email storage
- Customer accounts with email verification, password resets, editable profiles, saved trip preparation, and signed-in booking history
- View trek details, browse the gallery, contact the company, and plan a trip
- Use packing checklists, route maps, FAQs, seasonal guides, and a weather widget
- Save treks to a wishlist
- Submit booking requests without upfront payment; admins confirm availability before customers pay through configured eSewa or Khalti checkout
- Admin-managed optional add-ons and promo codes with server-side pricing, 4+ group discounts, 90-day early-bird discounts, and configured seasonal discounts
- Custom trek quote requests with admin-priced itineraries and email response
- Waitlists for full or closed departures with automatic email when enough seats become available
- NPR/USD/EUR price display using admin-managed exchange rates and optional Stripe test-mode card checkout
- Admin-recorded full or partial refunds, Stripe provider refunds where possible, and private PDF receipts available in customer accounts and payment emails
- Scheduled 30/7/1-day departure reminders, balance reminders, pending booking follow-up, and post-trek review emails
- Compare trekking packages by price, duration, and altitude
- Submit customer reviews for moderation; admins can approve, reject, or remove reviews
- Search, filter, refresh, and export booking records; manage trek packages stored in MongoDB
- Create dated trek departures with seat capacity, close or reopen a departure, and block new bookings when closed or full
- Search, page, export, and unsubscribe newsletter subscribers; compose, preview, segment, send, and track newsletter campaigns
- Admin dashboard with role-based access, analytics and CSV export, guide/porter scheduling and payment records, operational notifications, customer records, booking history, account settings, and system readiness
- Optional weekly admin email report, sent Monday at 09:00 UTC when enabled and SMTP is configured
- Admin roles (super admin, booking manager, content editor), two-factor authentication, rotating refresh sessions, attributed audit history, security headers, structured logging, and optional Sentry monitoring
- Turnstile protection on booking, contact, signup, newsletter, review, waitlist, and custom trek submissions
- MongoDB query indexes and a retention-managed `mongodump` backup script
- Admin package price, description, image, featured state, and availability changes are served to the public trek pages and used for server-side booking quotes
- Responsive layouts for desktop and mobile
- Interactive OpenStreetMap routes for packages with admin-entered GeoJSON/waypoints and itinerary PDFs with altitude, walking hours, stays, and meals
- Customer trip dashboard with owned booking itinerary, guide contact, payment timeline, permit status, and private passport/insurance/permit document uploads
- Admin permit status updates and protected customer document access; uploaded identity documents stay in a private filesystem volume
- Moderated guest review photos, verified-booking markers, rating summaries, and one-per-IP helpful votes
- Blog and travel guide CMS with Markdown sanitization, drafts/publication, SEO fields, tags, cover images, and related trek support
- Safety hub with admin-managed regional altitude guidance, emergency contacts, hospitals/rescue details, and active trail notices
- Optional rate-limited AI trek assistant backed by current MongoDB package data, with human contact fallback
- Installable PWA shell with offline public content caching and customer-saved itinerary/checklist notes

### Phase 4 operations and administration

Admin roles are enforced by the API. Super admins manage users and all settings; booking managers handle booking/departure operations, staff, notifications, and read-only analytics; content editors manage packages, reviews, content, and newsletter campaigns. Legacy admin accounts are migrated to `super_admin`. The first seeded admin remains the initial super admin. Role changes revoke the affected user's sessions, and the API prevents demoting the last super admin.

Admin > **Analytics** shows rolling 12-month revenue, bookings by trek, booking funnel totals, top countries, booking sources, and departure seat occupancy. Revenue can be exported as CSV. Trek detail views and booking requests record limited anonymous funnel events; source is taken from the `utm_source` query parameter when available. The country field is optional and otherwise reports `Unknown` for old records.

Admin > **Guides & porters** stores staff profiles, languages, certifications, availability, departure assignments, and manually recorded NPR payments. Admin > **Notifications** collects booking, payment, waitlist, and low-seat events. Admin > **Newsletter** supports immediate campaigns for all subscribed addresses or subscribers from the last 30 days, with a 2,000-recipient cap per campaign. Campaign email includes individual unsubscribe links; open and click counts are best-effort and may be affected by email privacy proxies. Campaign sends require working SMTP configuration. No new environment variables are required for Phase 4.

Manual checks: (1) create a booking manager and content editor, sign in as each, verify their allowed tabs/API actions and confirm restricted requests return 403; check both can sign out; (2) as super admin, create guide/porter profiles with valid and invalid availability ranges, assign staff to a departure, and record a payment; (3) submit a trek view and booking request, then inspect Analytics and export revenue CSV; (4) create a newsletter campaign for each segment with SMTP configured, verify delivery metrics and unsubscribe, and confirm invalid links are rejected; (5) create booking/payment/waitlist/low-seat activity and verify notifications can be marked read. Test campaign sending with a small internal subscriber list first.

Phase 4 adds `/api/admin/analytics`, `/api/analytics/events`, admin notification, guide/porter, team-role, departure assignment, and newsletter campaign endpoints. Newsletter unsubscribe and tracking routes are also documented at `/api-docs`. Backend checks: `cd backend && npm test && npm run lint`; frontend checks: `cd frontend && npm run lint && npm run build`.
### Phase 3 setup and checks

New backend variables in `backend/.env.example`: `PRIVATE_UPLOAD_DIR` (private customer documents), `PUBLIC_MEDIA_DIR` (moderated review images), `OPENAI_API_KEY` and `OPENAI_MODEL` (optional AI assistant). Keep private uploads on persistent, access-controlled storage and back them up according to your data-retention policy. Docker Compose mounts persistent private/public media volumes. The AI assistant returns an unavailable response until its backend key is configured; no AI key is sent to the browser.

For map routes, edit a trek in Admin > Packages and add GeoJSON coordinates in `[longitude, latitude]` order or waypoint objects with `latitude` and `longitude`. Detailed itinerary entries may include `altitude_m`, `walking_hours`, `accommodation`, and `meals`. Existing package records remain valid; absent route data simply hides the interactive map. Add reviewed, region-specific emergency information in Admin > Blog & safety content before publishing the safety hub.

API additions are documented in `/api-docs`: public blog, safety, AI assistant and itinerary PDF routes; customer trip/document routes; and admin content/permit routes. Run backend tests with `cd backend && npm test`; frontend checks use `cd frontend && npm run lint && npm run build`.

Manual checks: (1) add a route GeoJSON/waypoint and itinerary details, then view the map and download its PDF; (2) upload a valid PDF/image to a signed-in booking, then verify the file is inaccessible without its owner/admin session and reject a file over 5 MB or invalid format; (3) create a sanitized draft guide and publish it, then check its public slug; (4) add regional emergency contacts and an active closure notice and view `/safety`; (5) submit a review photo, moderate it, and use the helpful button; (6) try the AI assistant with and without a configured backend key; (7) install the PWA, save a trip note, switch offline, then sign out and confirm saved account notes are cleared.

## Go live

Complete these operator tasks before launch; they are not completed by this code change:

1. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.production`. Set a strong `JWT_SECRET`, base64 32-byte `ADMIN_TOTP_ENCRYPTION_KEY`, MongoDB URI, and `NODE_ENV=production`.
2. Set production HTTPS values for `CLIENT_ORIGIN`, `CLIENT_PUBLIC_URL`, `API_PUBLIC_URL`, `PAYMENT_RESULT_URL`, and `VITE_API_URL`.
3. Configure SMTP (Gmail app password or Brevo). Without it, verification, booking emails, payment links, waitlist, reminders, and contact form delivery fail.
4. Configure Cloudflare Turnstile site key, secret, and allowed hostnames using `VITE_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
5. Test eSewa and Khalti in sandbox, then configure live merchant keys. Optionally test Stripe and its `checkout.session.completed` webhook; set admin NPR/USD/EUR rates before Stripe links.
6. Run `npm run db:create-admin`, enable 2FA, and create `booking_manager` and `content_editor` accounts if needed.
7. Host behind HTTPS (Docker `compose.yaml` or separate frontend/API), persist MongoDB and `private-uploads` volumes, and schedule `npm run db:backup`.
8. Add real package prices, itineraries and photos; GeoJSON routes, departures/seats, add-ons/promos, blog posts, safety/emergency contacts, and gallery photos.
9. Run the production smoke checks above: `/api/health`, duplicate newsletter signup, booking and tracking, admin confirmation, sandbox payment, and the System readiness tab.
10. Review the large uncommitted diff and commit it when ready.

## Credits

- Developer: Sabin Khatri
- Company: Apex Himalaya Treks
- Location: Belbari, Morang, Nepal
- Contact: info@apexhimayatreks.com
