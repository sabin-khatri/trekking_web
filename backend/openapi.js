export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Apex Himalaya Treks API',
    version: '2.0.0',
    description: 'Trek catalog, server-priced booking, commerce, payment, and admin API for Apex Himalaya Treks.',
  },
  servers: [{ url: 'http://localhost:3001', description: 'Local development server' }],
  tags: [
    { name: 'Health' },
    { name: 'Authentication' },
    { name: 'Bookings' },
    { name: 'Packages' },
    { name: 'Newsletter' },
    { name: 'Admin' },
  ],
  paths: {
    '/api/blog': { get: { tags: ['Content'], summary: 'List published guides', responses: { 200: { description: 'Published blog articles' } } } },
    '/api/blog/{slug}': { get: { tags: ['Content'], summary: 'Read a published guide', parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Published blog article' }, 404: { description: 'Article not found' } } } },
    '/api/safety/regions': { get: { tags: ['Safety'], summary: 'Get regional guidance and emergency contacts', responses: { 200: { description: 'Regional safety data' } } } },
    '/api/safety/notices': { get: { tags: ['Safety'], summary: 'Get current trail notices', responses: { 200: { description: 'Active trail notices' } } } },
    '/api/assistant': { post: { tags: ['Content'], summary: 'Ask the rate-limited AI trek assistant', responses: { 200: { description: 'Assistant response' }, 503: { description: 'Assistant not configured' } } } },
    '/api/packages/{slug}/itinerary.pdf': { get: { tags: ['Packages'], summary: 'Download a trek itinerary PDF', parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'PDF itinerary' } } } },
    '/api/customer/bookings/{id}/trip': { get: { tags: ['Authentication'], summary: 'Read an owned booking trip dashboard', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Trip itinerary, payment and permit information' } } } },
    '/api/customer/bookings/{id}/documents': { post: { tags: ['Authentication'], summary: 'Upload a private trip document', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 201: { description: 'Document stored privately' }, 413: { description: 'File too large' } } } },
    '/api/admin/bookings/{id}/permits': { patch: { tags: ['Admin'], summary: 'Update a booking permit status', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated permit list' } } } },
    '/api/admin/content/blog': { get: { tags: ['Admin'], summary: 'List blog articles', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Article records' } } }, post: { tags: ['Admin'], summary: 'Create a blog article', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Article saved' } } } },
    '/api/admin/content/blog/{id}': { patch: { tags: ['Admin'], summary: 'Update a blog article', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated article' } } }, delete: { tags: ['Admin'], summary: 'Delete an article', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 204: { description: 'Deleted' } } } },
    '/api/customer/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Create a customer account (passwords require 12-128 characters)',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'email', 'password'], properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 12, maxLength: 128 }, captcha_token: { type: 'string', description: 'Turnstile response token; required in production.' } } } } } },
        responses: { 201: { description: 'Account created; verify the email before sign-in' }, 409: { description: 'Email is already registered' } },
      },
    },
    '/api/customer/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Sign in to a customer account',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', format: 'password' } } } } } },
        responses: { 200: { description: 'Verified customer received a bearer token' }, 401: { description: 'Email or password is incorrect' }, 403: { description: 'Email verification is required' } },
      },
    },
    '/api/customer/verify-email': {
      post: {
        tags: ['Authentication'], summary: 'Verify email and link matching guest bookings',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['token'], properties: { token: { type: 'string' } } } } } },
        responses: { 200: { description: 'Email verified and customer session created' }, 400: { description: 'Verification link is invalid or expired' } },
      },
    },
    '/api/customer/resend-verification': {
      post: { tags: ['Authentication'], summary: 'Resend email verification instructions', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } } } } }, responses: { 200: { description: 'Generic response to prevent account enumeration' } } },
    },
    '/api/customer/password-reset/request': {
      post: { tags: ['Authentication'], summary: 'Request a password reset email', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } } } } }, responses: { 200: { description: 'Generic response to prevent account enumeration' } } },
    },
    '/api/customer/password-reset/complete': {
      post: { tags: ['Authentication'], summary: 'Complete password reset using a one-time token', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['token', 'password'], properties: { token: { type: 'string' }, password: { type: 'string', minLength: 12, maxLength: 128 } } } } } }, responses: { 200: { description: 'Password changed and existing sessions invalidated' }, 400: { description: 'Reset link invalid or expired' } } },
    },
    '/api/customer/me': {
      get: { tags: ['Authentication'], summary: 'Get the signed-in customer profile', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Customer profile' }, 401: { description: 'Customer sign-in required' } } },
    },
    '/api/customer/profile': {
      patch: { tags: ['Authentication'], summary: 'Update customer name and phone', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name'], properties: { name: { type: 'string', minLength: 2, maxLength: 120 }, phone: { type: 'string', maxLength: 40 } } } } } }, responses: { 200: { description: 'Updated profile' }, 401: { description: 'Customer sign-in required' } } },
    },
    '/api/customer/bookings': {
      get: {
        tags: ['Bookings'],
        summary: 'List bookings made while signed in as the customer',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Customer bookings, newest first' }, 401: { description: 'Customer sign-in required' } },
      },
    },
    '/api/customer/bookings/{id}/preparation': {
      patch: { tags: ['Bookings'], summary: 'Save one trip preparation checklist item', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['taskId', 'completed'], properties: { taskId: { type: 'string' }, completed: { type: 'boolean' } } } } } }, responses: { 200: { description: 'Updated checklist items' }, 404: { description: 'Booking not found for this customer' } } },
    },
    '/api/customer/bookings/{id}/invoice': {
      get: { tags: ['Bookings'], summary: 'Download the signed-in customer receipt PDF', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Private PDF receipt' }, 404: { description: 'Booking not found for this customer' } } },
    },
    '/api/admin/newsletter': {
      get: {
        tags: ['Admin'],
        summary: 'Search and page through newsletter subscribers',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Subscriber page' }, 401: { description: 'Admin sign-in required' } },
      },
    },
    '/api/admin/newsletter/{id}': {
      delete: {
        tags: ['Admin'],
        summary: 'Remove a newsletter subscriber (unsubscribe)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 204: { description: 'Subscriber removed' }, 404: { description: 'Subscriber not found' } },
      },
    },
    '/api/admin/readiness': {
      get: {
        tags: ['Admin'],
        summary: 'Get integration readiness and booking/subscriber totals',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Configuration readiness without secret values' }, 401: { description: 'Admin sign-in required' } },
      },
    },
    '/api/newsletter/subscribe': {
      post: {
        tags: ['Newsletter'],
        summary: 'Subscribe an email address to trek updates',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email', maxLength: 320 }, captcha_token: { type: 'string', description: 'Turnstile response token; required in production.' } } } } },
        },
        responses: { 200: { description: 'Subscription saved (safe to repeat)' }, 400: { description: 'Email address is invalid' } },
      },
    },
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Check whether the API is running',
        responses: {
          200: {
            description: 'API is available',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { status: { type: 'string', example: 'ok' } } },
              },
            },
          },
        },
      },
    },
    '/api/reviews': {
      get: { tags: ['Reviews'], summary: 'List approved trek reviews', parameters: [{ name: 'trek', in: 'query', schema: { type: 'string' } }, { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } }], responses: { 200: { description: 'Approved reviews and pagination totals' } } },
      post: { tags: ['Reviews'], summary: 'Submit a review for admin moderation', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['trek_name', 'reviewer_name', 'rating', 'comment'], properties: { trek_name: { type: 'string' }, trek_slug: { type: 'string' }, reviewer_name: { type: 'string' }, reviewer_email: { type: 'string', format: 'email' }, rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string' }, captcha_token: { type: 'string', description: 'Turnstile response token; required in production.' } } } } } }, responses: { 201: { description: 'Review submitted for moderation' }, 400: { description: 'Review or security check is invalid' } } },
    },
    '/api/packages': {
      get: {
        tags: ['Packages'],
        summary: 'List active trek packages for the website',
        responses: { 200: { description: 'Active packages in customer-facing order' } },
      },
    },
    '/api/packages/{slug}': {
      get: {
        tags: ['Packages'],
        summary: 'Get one active trek package by its URL slug',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Active trek package' }, 404: { description: 'Package was not found or is inactive' } },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Sign in as an admin; include totp_code when two-factor authentication is enabled',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email', example: 'admin@example.com' }, password: { type: 'string', format: 'password', example: 'your-admin-password' }, totp_code: { type: 'string', pattern: '^[0-9]{6}$' } } } } },
        },
        responses: {
          200: { description: 'Admin signed in and received a bearer token' },
          400: { description: 'Email or password is missing' },
          401: { description: 'Credentials are incorrect' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get the signed-in admin',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Admin session is valid' }, 401: { description: 'Sign-in required or session expired' } },
      },
    },
    '/api/auth/refresh': {
      post: { tags: ['Authentication'], summary: 'Rotate the admin refresh token and issue a short-lived access token', responses: { 200: { description: 'Access token refreshed; refresh token is set in an HttpOnly cookie' }, 401: { description: 'Refresh session expired or revoked' } } },
    },
    '/api/auth/logout': {
      post: { tags: ['Authentication'], summary: 'Revoke admin refresh sessions and sign out', responses: { 204: { description: 'Signed out' } } },
    },
    '/api/auth/2fa/setup': {
      post: { tags: ['Authentication'], summary: 'Prepare authenticator app enrollment', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['password'], properties: { password: { type: 'string', format: 'password' } } } } } }, responses: { 200: { description: 'Authenticator QR code and one-time enrollment secret' }, 401: { description: 'Password check failed' } } },
    },
    '/api/auth/2fa/enable': {
      post: { tags: ['Authentication'], summary: 'Confirm authenticator enrollment', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['code'], properties: { code: { type: 'string', pattern: '^[0-9]{6}$' } } } } } }, responses: { 200: { description: 'Two-factor authentication enabled' }, 400: { description: 'Code is invalid' } } },
    },
    '/api/auth/2fa/disable': {
      post: { tags: ['Authentication'], summary: 'Disable authenticator enforcement after password and code verification', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['password', 'code'], properties: { password: { type: 'string', format: 'password' }, code: { type: 'string', pattern: '^[0-9]{6}$' } } } } } }, responses: { 200: { description: 'Two-factor authentication disabled and sessions revoked' }, 401: { description: 'Password or code is invalid' } } },
    },
    '/api/admin/settings': {
      get: {
        tags: ['Admin'],
        summary: 'Get the signed-in admin profile and notification preferences',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Admin settings' }, 401: { description: 'Sign-in required or expired' } },
      },
    },
    '/api/admin/settings/profile': {
      patch: {
        tags: ['Admin'],
        summary: 'Update admin profile and notification preferences',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'notifications'],
                properties: {
                  name: { type: 'string', minLength: 2, maxLength: 120 },
                  email: { type: 'string', format: 'email' },
                  notifications: {
                    type: 'object',
                    required: ['newBooking', 'cancellation', 'paymentReceived', 'weeklyReport'],
                    properties: {
                      newBooking: { type: 'boolean' },
                      cancellation: { type: 'boolean' },
                      paymentReceived: { type: 'boolean' },
                      weeklyReport: { type: 'boolean' },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Settings saved' }, 400: { description: 'Invalid profile data' }, 409: { description: 'Email is already in use' } },
      },
    },
    '/api/admin/settings/password': {
      patch: {
        tags: ['Admin'],
        summary: 'Change the admin password after verifying the current password',
        security: [{ bearerAuth: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['current_password', 'new_password'], properties: { current_password: { type: 'string', format: 'password' }, new_password: { type: 'string', format: 'password', minLength: 12, maxLength: 128 } } } } } },
        responses: { 200: { description: 'Password changed' }, 400: { description: 'New password does not meet requirements' }, 401: { description: 'Current password is incorrect' } },
      },
    },
    '/api/bookings': {
      post: {
        tags: ['Bookings'],
        summary: 'Submit a trek booking request',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['trek_name', 'start_date', 'travelers', 'customer_name', 'customer_email', 'customer_phone'],
                properties: {
                  trek_name: { type: 'string', example: 'Everest Base Camp Trek' },
                  start_date: { type: 'string', format: 'date', example: '2027-04-15' },
                  travelers: { type: 'integer', minimum: 1, maximum: 20, example: 2 },
                  addons: { type: 'array', items: { type: 'string' }, example: ['porter', 'gear'] },
                  customer_name: { type: 'string', example: 'Alex Trekker' },
                  customer_email: { type: 'string', format: 'email', example: 'alex@example.com' },
                  customer_phone: { type: 'string', example: '+977 9800000000' },
                  message: { type: 'string', example: 'Vegetarian meals requested.' },
                  captcha_token: { type: 'string', description: 'Turnstile response token; required in production.' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Booking request saved' }, 400: { description: 'Booking details are invalid' } },
      },
    },
    '/api/bookings/track': {
      post: {
        tags: ['Bookings'],
        summary: 'Look up a booking using its reference and booking email',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['booking_reference', 'customer_email'], properties: { booking_reference: { type: 'string', example: 'A1B2C3D4E5F6071829' }, customer_email: { type: 'string', format: 'email', example: 'alex@example.com' } } } } },
        },
        responses: { 200: { description: 'Booking status and payment summary' }, 400: { description: 'Reference or email is invalid' }, 404: { description: 'Booking was not found' } },
      },
    },
    '/api/addons': { get: { tags: ['Packages'], summary: 'List active booking add-ons', parameters: [{ name: 'trek', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'Add-ons with NPR price and billing unit' } } } },
    '/api/currency': { get: { tags: ['Packages'], summary: 'Get admin-managed NPR exchange rates and seasonal discount configuration', responses: { 200: { description: 'Public currency display configuration' } } } },
    '/api/promos/validate': { post: { tags: ['Bookings'], summary: 'Validate a promo code for a trek', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['code', 'trek'], properties: { code: { type: 'string' }, trek: { type: 'string' } } } } } }, responses: { 200: { description: 'Promo code can be used' }, 404: { description: 'Code is invalid, expired, exhausted, or trek restricted' } } } },
    '/api/waitlist': { post: { tags: ['Bookings'], summary: 'Join the waitlist for a scheduled trek departure', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['trek', 'start_date', 'travelers', 'customer_name', 'customer_email'], properties: { trek: { type: 'string' }, start_date: { type: 'string', format: 'date' }, travelers: { type: 'integer', minimum: 1, maximum: 20 }, customer_name: { type: 'string' }, customer_email: { type: 'string', format: 'email' }, captcha_token: { type: 'string' } } } } } }, responses: { 201: { description: 'Waitlist registration saved' }, 400: { description: 'Details invalid' } } } },
    '/api/custom-trek': { post: { tags: ['Bookings'], summary: 'Request a custom trek quotation', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['region', 'days', 'difficulty', 'budget', 'travelers', 'month', 'customer_name', 'customer_email'], properties: { region: { type: 'string' }, days: { type: 'integer', minimum: 1, maximum: 60 }, difficulty: { type: 'string', enum: ['Easy', 'Moderate', 'Strenuous'] }, budget: { type: 'integer' }, travelers: { type: 'integer', minimum: 1, maximum: 20 }, month: { type: 'integer', minimum: 1, maximum: 12 }, customer_name: { type: 'string' }, customer_email: { type: 'string', format: 'email' }, notes: { type: 'string' }, captcha_token: { type: 'string' } } } } } }, responses: { 201: { description: 'Custom quote request created' } } } },
    '/api/payments/stripe/webhook': { post: { tags: ['Bookings'], summary: 'Verify Stripe webhook events using STRIPE_WEBHOOK_SECRET', responses: { 200: { description: 'Event acknowledged' }, 400: { description: 'Invalid signature' }, 503: { description: 'Webhook is not configured' } } } },
    '/api/payments/stripe/success': { get: { tags: ['Bookings'], summary: 'Retrieve and reconcile a Stripe Checkout Session before recording payment', parameters: [{ name: 'session_id', in: 'query', required: true, schema: { type: 'string' } }], responses: { 303: { description: 'Redirects to payment result after server-side verification' } } } },
    '/api/payments/stripe/cancel': { get: { tags: ['Bookings'], summary: 'Mark a canceled Stripe checkout attempt as failed', parameters: [{ name: 'transaction_uuid', in: 'query', required: true, schema: { type: 'string' } }], responses: { 303: { description: 'Redirects to payment result' } } } },
    '/api/payments/esewa/checkout/{token}': {
      get: {
        tags: ['Bookings'],
        summary: 'Start an emailed eSewa payment link',
        parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' }, description: 'Single-use secret from the booking email' }],
        responses: { 200: { description: 'Returns an auto-submitting eSewa checkout form' }, 404: { description: 'Payment link is invalid or expired' }, 503: { description: 'eSewa is not configured' } },
      },
    },
    '/api/payments/esewa/success': {
      get: {
        tags: ['Bookings'],
        summary: 'Receive and verify eSewa payment callback',
        parameters: [{ name: 'data', in: 'query', required: true, schema: { type: 'string' }, description: 'Base64 encoded eSewa response; signature and server-side transaction status are checked' }],
        responses: { 303: { description: 'Redirects to frontend payment result after verification' } },
      },
    },
    '/api/admin/bookings': {
      get: {
        tags: ['Admin'],
        summary: 'List booking requests (admin only)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Bookings sorted newest first' }, 401: { description: 'Sign-in required or session expired' } },
      },
    },
    '/api/admin/bookings/{id}': {
      patch: {
        tags: ['Admin'],
        summary: 'Change a booking status (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'MongoDB booking document ID' }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['pending', 'confirmed', 'cancelled'] } } } } } },
        responses: { 200: { description: 'Booking status updated; notification reports email and eSewa link setup results' }, 400: { description: 'Status or ID is invalid' }, 401: { description: 'Sign-in required or session expired' }, 404: { description: 'Booking request was not found' } },
      },
    },
    '/api/admin/bookings/{id}/payment-link': {
      post: {
        tags: ['Admin'],
        summary: 'Email an eSewa, Khalti, or Stripe card payment link for a confirmed booking',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'MongoDB booking document ID' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  payment_method: { type: 'string', enum: ['deposit', 'full'] },
                  provider: { type: 'string', enum: ['esewa', 'khalti', 'stripe'] },
                  currency: { type: 'string', enum: ['USD', 'EUR'], description: 'Stripe Checkout currency only' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Payment link created; notification reports email delivery' }, 401: { description: 'Sign-in required or session expired' }, 404: { description: 'Booking request was not found' }, 409: { description: 'Booking is not confirmed or is already paid' }, 503: { description: 'Selected provider or currency rate is not configured' } },
      },
    },
    '/api/admin/bookings/{id}/refund': { post: { tags: ['Admin'], summary: 'Record a full or partial refund; Stripe provider refunds are submitted to Stripe', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['amount'], properties: { amount: { type: 'integer', minimum: 1, description: 'NPR' }, provider: { type: 'string', enum: ['manual', 'stripe'] }, reason: { type: 'string', maxLength: 300 } } } } } }, responses: { 201: { description: 'Refund recorded' }, 409: { description: 'Refund exceeds paid amount' } } } },
    '/api/admin/commerce/promos': { get: { tags: ['Admin'], summary: 'List promo codes', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Promo codes and usage' } } }, post: { tags: ['Admin'], summary: 'Create a percentage or fixed NPR promo code', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Promo code created' }, 400: { description: 'Invalid promo settings' } } } },
    '/api/admin/commerce/promos/{id}': { patch: { tags: ['Admin'], summary: 'Update a promo code or its trek restrictions', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Promo updated' }, 400: { description: 'Invalid promo settings' } } }, delete: { tags: ['Admin'], summary: 'Deactivate a promo code', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 204: { description: 'Promo deactivated' } } } },
    '/api/admin/commerce/addons': { get: { tags: ['Admin'], summary: 'List booking add-ons', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Add-on catalogue' } } }, post: { tags: ['Admin'], summary: 'Create a booking add-on', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Add-on created' } } } },
    '/api/admin/commerce/addons/{id}': { patch: { tags: ['Admin'], summary: 'Update add-on price, availability, or trek restrictions', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Add-on updated' }, 400: { description: 'Invalid add-on settings' } } }, delete: { tags: ['Admin'], summary: 'Deactivate an add-on', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 204: { description: 'Add-on deactivated' } } } },
    '/api/admin/commerce/currency': { post: { tags: ['Admin'], summary: 'Set USD/EUR exchange rates and seasonal discounts', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Commerce settings saved' }, 400: { description: 'Invalid rates or season months' } } } },
    '/api/admin/commerce/custom-trek-requests': { get: { tags: ['Admin'], summary: 'List custom trek requests', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Requests ordered newest first' } } } },
    '/api/admin/commerce/custom-trek-requests/{id}/quote': { patch: { tags: ['Admin'], summary: 'Attach a priced itinerary and email it to the requester', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Quote stored; response includes email delivery status' }, 400: { description: 'Invalid price or itinerary' } } } },
    '/api/admin/commerce/waitlist': { get: { tags: ['Admin'], summary: 'List departure waitlist entries', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Waitlist entries' } } } },
    '/api/analytics/events': { post: { tags: ['Analytics'], summary: 'Record a limited anonymous funnel event', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['event'], properties: { event: { type: 'string', enum: ['trek_view', 'booking_request'] }, trek_slug: { type: 'string' }, source: { type: 'string' } } } } } }, responses: { 202: { description: 'Event accepted' }, 400: { description: 'Invalid event' } } } },
    '/api/admin/analytics': { get: { tags: ['Admin'], summary: 'Get booking, revenue, funnel, source, country and departure occupancy analytics', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Rolling 12-month analytics' } } } },
    '/api/admin/notifications': { get: { tags: ['Admin'], summary: 'List recent admin notifications', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Recent notifications and unread count' } } } },
    '/api/admin/notifications/{id}/read': { patch: { tags: ['Admin'], summary: 'Mark one notification read', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Notification updated' }, 404: { description: 'Notification not found' } } } },
    '/api/admin/notifications/read-all': { post: { tags: ['Admin'], summary: 'Mark all notifications read', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Notifications marked read' } } } },
    '/api/admin/guide-porters': { get: { tags: ['Admin'], summary: 'List guides and porters', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Staff records' } } }, post: { tags: ['Admin'], summary: 'Create a guide or porter record', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'type'], properties: { name: { type: 'string' }, type: { type: 'string', enum: ['guide', 'porter'] }, languages: { type: 'array', items: { type: 'string' } }, certifications: { type: 'array', items: { type: 'string' } }, availability: { type: 'array', items: { type: 'object' } } } } } } }, responses: { 201: { description: 'Staff profile created' }, 400: { description: 'Invalid profile' } } } },
    '/api/admin/guide-porters/{id}': { patch: { tags: ['Admin'], summary: 'Update guide or porter profile and availability', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Staff profile updated' }, 404: { description: 'Staff record not found' } } } },
    '/api/admin/guide-porters/{id}/payments': { post: { tags: ['Admin'], summary: 'Record a staff payment in NPR', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['amount'], properties: { amount: { type: 'integer', minimum: 1 }, note: { type: 'string' } } } } } }, responses: { 201: { description: 'Payment recorded' }, 400: { description: 'Invalid amount' } } } },
    '/api/admin/departures/{id}/staff': { post: { tags: ['Admin'], summary: 'Assign active guides and porters to a departure', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['staff_ids'], properties: { staff_ids: { type: 'array', maxItems: 20, items: { type: 'string' } } } } } } }, responses: { 200: { description: 'Departure staff assignment saved' }, 400: { description: 'Invalid staff list' } } } },
    '/api/admin/newsletter/campaigns': { get: { tags: ['Admin'], summary: 'List newsletter campaigns and delivery metrics', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Campaign history' } } }, post: { tags: ['Admin'], summary: 'Send a newsletter campaign to subscribed users (maximum 2,000 recipients)', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['subject', 'body_text'], properties: { subject: { type: 'string' }, preview: { type: 'string' }, body_text: { type: 'string' }, link_url: { type: 'string', format: 'uri' }, segment: { type: 'string', enum: ['all', 'recent_30_days'] } } } } } }, responses: { 201: { description: 'Campaign send results with open and click counts' }, 409: { description: 'Segment has no subscribers' } } } },
    '/api/admin/users': { get: { tags: ['Admin'], summary: 'List admin accounts', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Admin users and roles' } } }, post: { tags: ['Admin'], summary: 'Create an admin account with a role', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Admin account created' }, 400: { description: 'Invalid account or role' } } } },
    '/api/admin/users/{id}/role': { patch: { tags: ['Admin'], summary: 'Change an admin role', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Role changed and sessions revoked' }, 409: { description: 'Cannot demote the last super admin' } } } },
    '/api/newsletter/track/open/{campaignId}': { get: { tags: ['Newsletter'], summary: 'Record a best-effort campaign open and return a tracking pixel', parameters: [{ name: 'campaignId', in: 'path', required: true, schema: { type: 'string' } }, { name: 'token', in: 'query', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Tracking pixel' } } } },
    '/api/newsletter/track/click/{campaignId}': { get: { tags: ['Newsletter'], summary: 'Record a best-effort campaign click and redirect to the campaign URL', parameters: [{ name: 'campaignId', in: 'path', required: true, schema: { type: 'string' } }, { name: 'token', in: 'query', required: true, schema: { type: 'string' } }, { name: 'url', in: 'query', required: true, schema: { type: 'string', format: 'uri' } }], responses: { 302: { description: 'Redirect to HTTP(S) campaign link' }, 400: { description: 'Invalid target URL' } } } },
    '/api/newsletter/unsubscribe/{token}': { get: { tags: ['Newsletter'], summary: 'Unsubscribe using the emailed token', parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Unsubscribed' }, 404: { description: 'Link invalid or already used' } } }, post: { tags: ['Newsletter'], summary: 'Unsubscribe using the emailed token', parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Unsubscribed' }, 404: { description: 'Link invalid or already used' } } } },    '/api/admin/packages': {
      get: {
        tags: ['Admin'],
        summary: 'List trek packages (admin only)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Packages sorted newest first' }, 401: { description: 'Sign-in required or session expired' } },
      },
      post: {
        tags: ['Admin'],
        summary: 'Create a trek package (admin only)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/TrekPackageInput' } } },
        },
        responses: { 201: { description: 'Package created' }, 400: { description: 'Package details are invalid' }, 401: { description: 'Sign-in required or session expired' }, 409: { description: 'A package with this name already exists' } },
      },
    },
    '/api/admin/packages/{id}': {
      patch: {
        tags: ['Admin'],
        summary: 'Update a trek package (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'MongoDB package document ID' }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/TrekPackageInput' } } } },
        responses: { 200: { description: 'Package updated' }, 400: { description: 'Package details are invalid' }, 401: { description: 'Sign-in required or session expired' }, 404: { description: 'Package was not found' } },
      },
      delete: {
        tags: ['Admin'],
        summary: 'Delete a trek package (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'MongoDB package document ID' }],
        responses: { 204: { description: 'Package deleted' }, 401: { description: 'Sign-in required or session expired' }, 404: { description: 'Package was not found' } },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Paste the access_token returned by POST /api/auth/login.' },
    },
    schemas: {
      TrekPackageInput: {
        type: 'object',
        required: ['name', 'region', 'duration', 'difficulty', 'price', 'maxGroupSize'],
        properties: {
          name: { type: 'string', example: 'Everest Base Camp' },
          region: { type: 'string', example: 'Khumbu' },
          duration: { type: 'string', example: '14 Days' },
          difficulty: { type: 'string', enum: ['Easy', 'Moderate', 'Strenuous'] },
          price: { type: 'integer', minimum: 0, example: 185000, description: 'Price in NPR per person' },
          maxGroupSize: { type: 'integer', minimum: 1, maximum: 100, example: 12 },
          status: { type: 'string', enum: ['active', 'inactive'], default: 'active' },
          description: { type: 'string', example: 'A guided trek to Everest Base Camp.' },
          image_url: { type: 'string', format: 'uri', example: 'https://example.com/everest.jpg' },
          max_altitude: { type: 'string', example: '5,364m' },
          featured: { type: 'boolean', default: false },
        },
      },
    },
  },
};
