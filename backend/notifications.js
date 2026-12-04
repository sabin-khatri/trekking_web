import nodemailer from 'nodemailer';
import { generateBookingInvoice } from './invoice.js';

const requiredMailSettings = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'];

// ── Helpers ───────────────────────────────────────────────────────────────────
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);

function fmt(amount) {
  return `Rs. ${Number(amount || 0).toLocaleString('en-IN')}`;
}

function createTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

function clientOrigin() {
  return process.env.CLIENT_PUBLIC_URL || process.env.CLIENT_ORIGIN?.split(',')[0]?.trim() || 'http://localhost:5173';
}

function dashboardUrl() {
  return `${clientOrigin()}/admin`;
}

function customerActionUrl(path, token) {
  const url = new URL(path, clientOrigin());
  url.searchParams.set('token', token);
  return url.toString();
}

function trackingUrl(bookingReference) {
  return `${clientOrigin()}/booking-status?ref=${encodeURIComponent(bookingReference)}`;
}

// ── HTML Email Layout ─────────────────────────────────────────────────────────
function emailLayout({ title, preheader, bodyHtml }) {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="x-apple-disable-message-reformatting"/>
  <title>${escapeHtml(title)}</title>
  <style>
    body{margin:0;padding:0;background:#f1f5f4;font-family:'Helvetica Neue',Arial,sans-serif;color:#1e293b;}
    .wrapper{max-width:600px;margin:32px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08);}
    .header{background:linear-gradient(135deg,#064e3b 0%,#065f46 60%,#047857 100%);padding:36px 40px 32px;text-align:center;}
    .header h1{margin:0;font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-.3px;}
    .header p{margin:6px 0 0;font-size:13px;color:#a7f3d0;letter-spacing:.4px;text-transform:uppercase;}
    .body{padding:36px 40px;}
    .greeting{font-size:17px;font-weight:700;color:#064e3b;margin:0 0 12px;}
    .text{font-size:14px;line-height:1.75;color:#475569;margin:0 0 20px;}
    .info-box{background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:20px 24px;margin:20px 0;}
    .info-box table{width:100%;border-collapse:collapse;}
    .info-box td{padding:6px 0;font-size:14px;vertical-align:top;}
    .info-box td:first-child{color:#64748b;width:45%;}
    .info-box td:last-child{color:#0f172a;font-weight:600;text-align:right;}
    .amount-box{background:#064e3b;border-radius:10px;padding:20px 24px;margin:20px 0;text-align:center;}
    .amount-box .label{font-size:12px;color:#6ee7b7;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px;}
    .amount-box .amount{font-size:28px;font-weight:900;color:#ffffff;}
    .btn{display:inline-block;margin:24px auto 0;padding:14px 32px;background:#059669;color:#ffffff !important;font-size:15px;font-weight:700;text-decoration:none;border-radius:8px;text-align:center;}
    .btn-outline{display:inline-block;margin:12px auto 0;padding:11px 28px;background:transparent;color:#059669 !important;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;text-align:center;border:2px solid #059669;}
    .btn-wrap{text-align:center;}
    .payment-options{margin:20px 0;}
    .pay-btn{display:block;padding:14px 20px;background:#1a56db;color:#ffffff !important;font-size:14px;font-weight:700;text-decoration:none;border-radius:8px;text-align:center;margin-bottom:10px;}
    .pay-btn.secondary{background:#0d9488;}
    .notice{background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:14px 18px;font-size:13px;color:#92400e;margin:20px 0;line-height:1.6;}
    .success-icon{text-align:center;padding:12px 0 4px;font-size:48px;}
    .footer{background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;}
    .footer p{font-size:12px;color:#94a3b8;margin:4px 0;line-height:1.6;}
    .footer a{color:#059669;text-decoration:none;}
    .ref-badge{display:inline-block;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-weight:700;font-size:13px;padding:6px 16px;border-radius:20px;letter-spacing:.5px;font-family:monospace;}
    .status-confirmed{color:#065f46;font-weight:700;}
    .status-cancelled{color:#991b1b;font-weight:700;}
    .status-pending{color:#92400e;font-weight:700;}
    @media(max-width:600px){.body,.header,.footer{padding:28px 24px !important;}}
  </style>
</head>
<body>
  <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>
  <div class="wrapper">
    <div class="header">
      <h1>&#127956; Apex Himalaya Treks</h1>
      <p>Nepal's Premier Trekking Company</p>
    </div>
    <div class="body">${bodyHtml}</div>
    <div class="footer">
      <p>Apex Himalaya Treks &nbsp;|&nbsp; Thamel, Kathmandu, Nepal</p>
      <p><a href="mailto:info@apexhimalayatreks.com">info@apexhimalayatreks.com</a> &nbsp;|&nbsp; +977 9800000000</p>
      <p style="margin-top:12px;color:#cbd5e1;">&copy; ${year} Apex Himalaya Treks. All rights reserved.</p>
    </div>
  </div>
</body>
</html>`;
}

// ── Admin Notifications ───────────────────────────────────────────────────────

export async function sendAdminBookingAlert(booking, { reminder = false, event = 'new_booking', recipient: configuredRecipient } = {}) {
  const recipient = configuredRecipient || process.env.ADMIN_NOTIFICATION_EMAIL || process.env.ADMIN_EMAIL;
  if (!recipient || requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };

  const icons = { new_booking: '&#128203;', cancelled: '&#10060;', payment_received: '&#128176;' };
  const colors = { new_booking: '#065f46', cancelled: '#991b1b', payment_received: '#1e40af' };
  const labels = { new_booking: 'New Booking Request', cancelled: 'Booking Cancelled', payment_received: 'Payment Received' };

  const icon = reminder ? '&#9200;' : (icons[event] || '&#128203;');
  const label = reminder ? 'Pending Booking Reminder' : (labels[event] || 'Booking Alert');
  const color = reminder ? '#92400e' : (colors[event] || '#065f46');
  const summary = reminder
    ? 'This booking has been pending for over 24 hours and needs your attention.'
    : event === 'payment_received'
      ? `A payment of ${fmt(booking.payment_attempts?.at(-1)?.amount)} was confirmed. Total received: ${fmt(booking.paid_amount)}.`
      : event === 'cancelled'
        ? 'A customer booking has been cancelled.'
        : 'A new trek booking request is waiting for your review.';

  const subject = reminder
    ? `Pending booking reminder: ${booking.booking_reference}`
    : `${label}: ${booking.booking_reference}`;

  const bodyHtml = `
    <div class="success-icon">${icon}</div>
    <p class="greeting" style="text-align:center;color:${color};">${escapeHtml(label)}</p>
    <p class="text" style="text-align:center;">${escapeHtml(summary)}</p>
    <div class="info-box">
      <table>
        <tr><td>Reference</td><td><span class="ref-badge">${escapeHtml(booking.booking_reference)}</span></td></tr>
        <tr><td>Customer</td><td>${escapeHtml(booking.customer_name)}</td></tr>
        <tr><td>Email</td><td>${escapeHtml(booking.customer_email)}</td></tr>
        <tr><td>Phone</td><td>${escapeHtml(booking.customer_phone)}</td></tr>
        <tr><td>Trek</td><td>${escapeHtml(booking.trek_name)}</td></tr>
        <tr><td>Start Date</td><td>${escapeHtml(booking.start_date)}</td></tr>
        <tr><td>Travelers</td><td>${escapeHtml(String(booking.travelers))}</td></tr>
        <tr><td>Grand Total</td><td>${fmt(booking.grand_total)}</td></tr>
        ${booking.paid_amount > 0 ? `<tr><td>Paid So Far</td><td style="color:#065f46;">${fmt(booking.paid_amount)}</td></tr>` : ''}
      </table>
    </div>
    <div class="btn-wrap"><a href="${escapeHtml(dashboardUrl())}" class="btn">Open Admin Dashboard &#8594;</a></div>
  `;

  const text = `${label}\n\n${summary}\n\nReference: ${booking.booking_reference}\nCustomer: ${booking.customer_name}\nEmail: ${booking.customer_email}\nPhone: ${booking.customer_phone}\nTrek: ${booking.trek_name}\nStart date: ${booking.start_date}\nTravelers: ${booking.travelers}\nGrand total: ${fmt(booking.grand_total)}\n\nDashboard: ${dashboardUrl()}`;

  await createTransport().sendMail({
    from: process.env.SMTP_FROM,
    to: recipient,
    subject,
    text,
    html: emailLayout({ title: subject, preheader: summary, bodyHtml }),
  });
  return { status: 'sent' };
}

export async function sendAdminWeeklyReport(admin, summary) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const subject = `Apex Himalaya weekly report - ${summary.periodEnd}`;
  const bodyHtml = `
    <p class="greeting">Weekly Business Report</p>
    <p class="text">Summary for <strong>${escapeHtml(summary.periodStart)}</strong> to <strong>${escapeHtml(summary.periodEnd)}</strong>.</p>
    <div class="amount-box">
      <div class="label">Revenue This Week</div>
      <div class="amount">${fmt(summary.revenue)}</div>
    </div>
    <div class="info-box">
      <table>
        <tr><td>New Bookings</td><td>${summary.bookings}</td></tr>
        <tr><td>Pending</td><td><span class="status-pending">${summary.pending}</span></td></tr>
        <tr><td>Confirmed</td><td><span class="status-confirmed">${summary.confirmed}</span></td></tr>
        <tr><td>Cancelled</td><td><span class="status-cancelled">${summary.cancelled}</span></td></tr>
        <tr><td>New Subscribers</td><td>${summary.subscribers}</td></tr>
      </table>
    </div>
    <div class="btn-wrap"><a href="${escapeHtml(dashboardUrl())}" class="btn">View Full Dashboard &#8594;</a></div>
  `;
  const text = `Apex Himalaya weekly report\nPeriod: ${summary.periodStart} to ${summary.periodEnd}\nNew bookings: ${summary.bookings}\nPending: ${summary.pending}\nConfirmed: ${summary.confirmed}\nCancelled: ${summary.cancelled}\nRevenue: ${fmt(summary.revenue)}\nNew subscribers: ${summary.subscribers}\n\nDashboard: ${dashboardUrl()}`;
  await createTransport().sendMail({
    from: process.env.SMTP_FROM,
    to: admin.email,
    subject,
    text,
    html: emailLayout({ title: subject, preheader: `${fmt(summary.revenue)} revenue, ${summary.bookings} new bookings this week`, bodyHtml }),
  });
  return { status: 'sent' };
}

// ── Customer Auth Emails ──────────────────────────────────────────────────────

export async function sendCustomerVerificationEmail(customer, token) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const link = customerActionUrl('/verify-email', token);
  const subject = 'Verify your Apex Himalaya Treks account';
  const bodyHtml = `
    <div class="success-icon">&#9993;</div>
    <p class="greeting" style="text-align:center;">Verify Your Email Address</p>
    <p class="text">Hello <strong>${escapeHtml(customer.full_name)}</strong>,</p>
    <p class="text">Welcome to Apex Himalaya Treks! Please verify your email to complete registration and link any matching bookings to your account.</p>
    <div class="btn-wrap"><a href="${escapeHtml(link)}" class="btn">Verify Email Address &#8594;</a></div>
    <p class="text" style="text-align:center;margin-top:16px;font-size:13px;color:#94a3b8;">This link expires in <strong>24 hours</strong>. If you didn't create an account, ignore this email.</p>
  `;
  const text = `Hello ${customer.full_name},\n\nVerify your Apex Himalaya Treks account:\n${link}\n\nThis link expires in 24 hours.`;
  await createTransport().sendMail({
    from: process.env.SMTP_FROM,
    to: customer.email,
    subject,
    text,
    html: emailLayout({ title: subject, preheader: 'Verify your email to complete registration', bodyHtml }),
  });
  return { status: 'sent' };
}

export async function sendCustomerPasswordResetEmail(customer, token) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const link = customerActionUrl('/reset-password', token);
  const subject = 'Reset your Apex Himalaya Treks password';
  const bodyHtml = `
    <div class="success-icon">&#128274;</div>
    <p class="greeting" style="text-align:center;">Password Reset Request</p>
    <p class="text">Hello <strong>${escapeHtml(customer.full_name)}</strong>,</p>
    <p class="text">We received a request to reset your password. Click the button below to set a new one.</p>
    <div class="btn-wrap"><a href="${escapeHtml(link)}" class="btn">Reset My Password &#8594;</a></div>
    <div class="notice">&#9888; This link expires in <strong>30 minutes</strong>. If you didn't request a reset, your account is safe — ignore this email.</div>
  `;
  const text = `Hello ${customer.full_name},\n\nReset your password:\n${link}\n\nExpires in 30 minutes. If you didn't request this, ignore this email.`;
  await createTransport().sendMail({
    from: process.env.SMTP_FROM,
    to: customer.email,
    subject,
    text,
    html: emailLayout({ title: subject, preheader: 'Reset your password - link expires in 30 minutes', bodyHtml }),
  });
  return { status: 'sent' };
}

// ── Customer Booking Emails ───────────────────────────────────────────────────

// NEW: Sent immediately when customer submits a booking request
export async function sendBookingReceivedEmail(booking) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const subject = `Booking Request Received - ${booking.trek_name}`;
  const url = trackingUrl(booking.booking_reference);
  const bodyHtml = `
    <div class="success-icon">&#127956;</div>
    <p class="greeting" style="text-align:center;">We've Received Your Booking!</p>
    <p class="text">Hello <strong>${escapeHtml(booking.customer_name)}</strong>,</p>
    <p class="text">Thank you for choosing Apex Himalaya Treks! Your booking request has been received. Our team will review availability and confirm within <strong>24-48 hours</strong>.</p>
    <div class="info-box">
      <table>
        <tr><td>Booking Reference</td><td><span class="ref-badge">${escapeHtml(booking.booking_reference)}</span></td></tr>
        <tr><td>Trek</td><td>${escapeHtml(booking.trek_name)}</td></tr>
        <tr><td>Start Date</td><td>${escapeHtml(booking.start_date)}</td></tr>
        <tr><td>Travelers</td><td>${escapeHtml(String(booking.travelers))}</td></tr>
        <tr><td>Quoted Total</td><td>${fmt(booking.grand_total)}</td></tr>
        <tr><td>20% Deposit</td><td>${fmt(booking.deposit_amount)}</td></tr>
        <tr><td>Status</td><td><span class="status-pending">Pending Review</span></td></tr>
      </table>
    </div>
    <div class="notice">&#128204; <strong>No payment is taken yet.</strong> Once our team confirms your dates, we will email you secure payment links so you can pay a 20% deposit or the full amount.</div>
    <div class="btn-wrap"><a href="${escapeHtml(url)}" class="btn">Track Your Booking &#8594;</a></div>
    <p class="text" style="text-align:center;margin-top:16px;font-size:13px;color:#94a3b8;">Save your reference number: <strong>${escapeHtml(booking.booking_reference)}</strong></p>
  `;
  const text = `Hello ${booking.customer_name},\n\nYour booking request has been received!\n\nReference: ${booking.booking_reference}\nTrek: ${booking.trek_name}\nDate: ${booking.start_date}\nTravelers: ${booking.travelers}\nTotal: ${fmt(booking.grand_total)}\nDeposit (20%): ${fmt(booking.deposit_amount)}\nStatus: Pending Review\n\nNo payment is taken yet. We'll email you once confirmed.\n\nTrack: ${url}`;
  await createTransport().sendMail({
    from: process.env.SMTP_FROM,
    to: booking.customer_email,
    subject,
    text,
    html: emailLayout({ title: subject, preheader: `Booking received for ${booking.trek_name} - Ref: ${booking.booking_reference}`, bodyHtml }),
  });
  return { status: 'sent' };
}

// NEW: Sent after eSewa or Khalti payment is verified
export async function sendPaymentConfirmationEmail(booking, { amount, provider = 'eSewa', referenceId = '' } = {}) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const isFullyPaid = booking.payment_status === 'paid';
  const remaining = booking.grand_total - booking.paid_amount;
  const subject = isFullyPaid
    ? `Full Payment Confirmed - ${booking.trek_name}`
    : `Deposit Received - ${booking.trek_name}`;
  const url = trackingUrl(booking.booking_reference);
  const bodyHtml = `
    <div class="success-icon">&#9989;</div>
    <p class="greeting" style="text-align:center;color:#065f46;">${isFullyPaid ? 'Payment Complete!' : 'Deposit Received!'}</p>
    <p class="text">Hello <strong>${escapeHtml(booking.customer_name)}</strong>,</p>
    <p class="text">${isFullyPaid
      ? `Your full payment for <strong>${escapeHtml(booking.trek_name)}</strong> has been confirmed via ${escapeHtml(provider)}. You're all set!`
      : `Your deposit for <strong>${escapeHtml(booking.trek_name)}</strong> has been received via ${escapeHtml(provider)}. The remaining balance is due before your trek.`
    }</p>
    <div class="amount-box">
      <div class="label">Amount Paid via ${escapeHtml(provider)}</div>
      <div class="amount">${fmt(amount)}</div>
    </div>
    <div class="info-box">
      <table>
        <tr><td>Booking Reference</td><td><span class="ref-badge">${escapeHtml(booking.booking_reference)}</span></td></tr>
        <tr><td>Trek</td><td>${escapeHtml(booking.trek_name)}</td></tr>
        <tr><td>Start Date</td><td>${escapeHtml(booking.start_date)}</td></tr>
        <tr><td>Grand Total</td><td>${fmt(booking.grand_total)}</td></tr>
        <tr><td>Total Paid</td><td style="color:#065f46;font-weight:700;">${fmt(booking.paid_amount)}</td></tr>
        ${!isFullyPaid ? `<tr><td>Remaining Balance</td><td style="color:#92400e;font-weight:700;">${fmt(remaining)}</td></tr>` : ''}
        ${referenceId ? `<tr><td>Transaction ID</td><td style="font-family:monospace;font-size:12px;">${escapeHtml(referenceId)}</td></tr>` : ''}
        <tr><td>Payment Status</td><td><span class="${isFullyPaid ? 'status-confirmed' : 'status-pending'}">${isFullyPaid ? 'Fully Paid' : 'Deposit Paid'}</span></td></tr>
      </table>
    </div>
    ${!isFullyPaid ? `<div class="notice">&#128161; You still have <strong>${fmt(remaining)}</strong> remaining. We will send you a payment link for the balance closer to your trek date.</div>` : ''}
    <div class="btn-wrap"><a href="${escapeHtml(url)}" class="btn">View Booking Details &#8594;</a></div>
  `;
  const text = `Hello ${booking.customer_name},\n\n${isFullyPaid ? 'Full payment confirmed' : 'Deposit received'} for ${booking.trek_name}.\n\nAmount paid: ${fmt(amount)}\nTotal paid: ${fmt(booking.paid_amount)}\nGrand total: ${fmt(booking.grand_total)}\n${!isFullyPaid ? `Remaining: ${fmt(remaining)}\n` : ''}Reference: ${booking.booking_reference}\n${referenceId ? `Transaction ID: ${referenceId}\n` : ''}\nTrack booking: ${url}`;
  await createTransport().sendMail({
    from: process.env.SMTP_FROM,
    to: booking.customer_email,
    subject,
    text,
    html: emailLayout({ title: subject, preheader: `${fmt(amount)} received for ${booking.trek_name}`, bodyHtml }),
    attachments: [{ filename: `apex-receipt-${booking.booking_reference}.pdf`, content: await generateBookingInvoice(booking), contentType: 'application/pdf' }],
  });
  return { status: 'sent' };
}

// Sent when admin confirms or cancels a booking (with payment links if confirmed)
export async function sendBookingStatusEmail(booking, { paymentUrl = '', paymentAmount, paymentOptions = [] } = {}) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };

  const isConfirmed = booking.status === 'confirmed';
  const options = paymentOptions.length ? paymentOptions : paymentUrl ? [{
    label: booking.paid_amount > 0 ? 'Pay remaining balance' : `Pay ${booking.payment_method === 'deposit' ? '20% deposit' : 'in full'}`,
    amount: paymentAmount ?? (booking.payment_method === 'deposit' ? booking.deposit_amount : booking.grand_total),
    url: paymentUrl,
  }] : [];

  const subject = isConfirmed
    ? `Your ${booking.trek_name} booking is Confirmed!`
    : `Your ${booking.trek_name} booking has been Cancelled`;

  const url = trackingUrl(booking.booking_reference);

  const paymentHtml = isConfirmed
    ? options.length
      ? `<p class="text" style="font-weight:600;margin-bottom:12px;">Choose your payment option. These secure eSewa links expire after <strong>24 hours</strong>:</p>
        <div class="payment-options">
          ${options.map((opt, i) => `<a href="${escapeHtml(opt.url)}" class="pay-btn${i > 0 ? ' secondary' : ''}">${escapeHtml(opt.label)} &mdash; ${escapeHtml(opt.display_amount || fmt(opt.amount))}</a>`).join('')}
        </div>
        <div class="notice">&#128274; Secure one-time payment links. Each expires after 24 hours. Contact us if you need a new link.</div>`
      : `<div class="notice">&#128179; Payment instructions will be sent by our team. No payment is required right now.</div>`
    : '';

  const bodyHtml = isConfirmed ? `
    <div class="success-icon">&#127881;</div>
    <p class="greeting" style="text-align:center;color:#065f46;">Your Booking is Confirmed!</p>
    <p class="text">Hello <strong>${escapeHtml(booking.customer_name)}</strong>,</p>
    <p class="text">Great news! Your trek booking has been confirmed. We're excited to take you on this adventure!</p>
    <div class="info-box">
      <table>
        <tr><td>Booking Reference</td><td><span class="ref-badge">${escapeHtml(booking.booking_reference)}</span></td></tr>
        <tr><td>Trek</td><td>${escapeHtml(booking.trek_name)}</td></tr>
        <tr><td>Start Date</td><td>${escapeHtml(booking.start_date)}</td></tr>
        <tr><td>Travelers</td><td>${escapeHtml(String(booking.travelers))}</td></tr>
        <tr><td>Grand Total</td><td>${fmt(booking.grand_total)}</td></tr>
        <tr><td>Status</td><td><span class="status-confirmed">Confirmed</span></td></tr>
      </table>
    </div>
    ${paymentHtml}
    <div class="btn-wrap" style="margin-top:16px;"><a href="${escapeHtml(url)}" class="btn-outline">Track Your Booking</a></div>
  ` : `
    <div class="success-icon">&#10060;</div>
    <p class="greeting" style="text-align:center;color:#991b1b;">Booking Cancelled</p>
    <p class="text">Hello <strong>${escapeHtml(booking.customer_name)}</strong>,</p>
    <p class="text">We're sorry to let you know that your <strong>${escapeHtml(booking.trek_name)}</strong> booking for <strong>${escapeHtml(booking.start_date)}</strong> has been cancelled.</p>
    <p class="text">If you believe this is a mistake or would like to rebook, please don't hesitate to reach out — we'd love to plan your next Himalayan adventure!</p>
    <div class="btn-wrap"><a href="mailto:info@apexhimalayatreks.com" class="btn">Contact Us &#8594;</a></div>
  `;

  const paymentText = options.length
    ? `Payment options:\n${options.map((o) => `${o.label} (${o.display_amount || fmt(o.amount)}): ${o.url}`).join('\n')}\n\n`
    : 'Payment instructions will follow from our team.\n\n';

  const text = isConfirmed
    ? `Hello ${booking.customer_name},\n\nYour ${booking.trek_name} booking is confirmed!\n\nReference: ${booking.booking_reference}\nTrek: ${booking.trek_name}\nDate: ${booking.start_date}\nTravelers: ${booking.travelers}\nTotal: ${fmt(booking.grand_total)}\n\n${paymentText}Track: ${url}`
    : `Hello ${booking.customer_name},\n\nYour ${booking.trek_name} booking for ${booking.start_date} has been cancelled.\n\nPlease contact us at info@apexhimalayatreks.com if you need help.\n\nApex Himalaya Treks`;

  await createTransport().sendMail({
    from: process.env.SMTP_FROM,
    to: booking.customer_email,
    subject,
    text,
    html: emailLayout({ title: subject, preheader: isConfirmed ? `Your ${booking.trek_name} trek is confirmed!` : `Booking cancelled for ${booking.trek_name}`, bodyHtml }),
  });
  return { status: 'sent' };
}

export async function sendWaitlistSeatOpenEmail(entry) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const subject = `Seats are available: ${entry.trek_name}`;
  const bookingUrl = `${clientOrigin()}/packages`;
  const bodyHtml = `<p class="greeting">A seat may now be available</p><p class="text">Hello <strong>${escapeHtml(entry.customer_name)}</strong>, seats have opened for <strong>${escapeHtml(entry.trek_name)}</strong> on ${escapeHtml(entry.start_date)}. Contact our team promptly to request a booking; availability is not reserved until confirmed.</p><div class="btn-wrap"><a href="${escapeHtml(bookingUrl)}" class="btn">View treks</a></div>`;
  await createTransport().sendMail({ from: process.env.SMTP_FROM, to: entry.customer_email, subject, text: `Seats may be available for ${entry.trek_name} on ${entry.start_date}. Contact Apex Himalaya Treks to request a booking.`, html: emailLayout({ title: subject, preheader: subject, bodyHtml }) });
  return { status: 'sent' };
}

export async function sendCustomQuoteEmail(request) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const quote = request.admin_quote;
  const days = quote.itinerary.map((day) => `<tr><td>Day ${escapeHtml(day.day)}</td><td>${escapeHtml(day.title)}${day.description ? `<br><span style="font-weight:400">${escapeHtml(day.description)}</span>` : ''}</td></tr>`).join('');
  const subject = `Your custom ${request.region} trek proposal`;
  const bodyHtml = `<p class="greeting">Hello ${escapeHtml(request.customer_name)},</p><p class="text">Our team prepared a custom itinerary based on your request.</p><div class="info-box"><table><tr><td>Region</td><td>${escapeHtml(request.region)}</td></tr><tr><td>Travelers</td><td>${request.travelers}</td></tr><tr><td>Proposed total</td><td>${fmt(quote.amount)}</td></tr>${days}</table></div>${quote.notes ? `<p class="text">${escapeHtml(quote.notes)}</p>` : ''}<p class="text">Reply to this email to discuss or accept the proposal. No booking or payment is created until confirmed with our team.</p>`;
  await createTransport().sendMail({ from: process.env.SMTP_FROM, to: request.customer_email, subject, text: `Your custom trek proposal: ${request.region}, NPR ${quote.amount}. Reply to discuss the itinerary.`, html: emailLayout({ title: subject, preheader: subject, bodyHtml }) });
  return { status: 'sent' };
}

export async function sendRefundNotificationEmail(booking, refund) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const subject = `Refund update for ${booking.trek_name}`;
  const state = refund.provider_refund_id ? 'The provider refund was submitted successfully.' : 'Our team recorded your refund request and will follow up with settlement details.';
  const bodyHtml = `<p class="greeting">Hello ${escapeHtml(booking.customer_name)},</p><p class="text">A refund of <strong>${fmt(refund.amount)}</strong> was recorded for booking ${escapeHtml(booking.booking_reference)}.</p><p class="text">${state}</p>`;
  await createTransport().sendMail({ from: process.env.SMTP_FROM, to: booking.customer_email, subject, text: `A refund of NPR ${refund.amount} was recorded for booking ${booking.booking_reference}. ${state}`, html: emailLayout({ title: subject, preheader: subject, bodyHtml }) });
  return { status: 'sent' };
}

export async function sendDepartureReminderEmail(booking, days) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const subject = `${days === 1 ? 'Tomorrow' : `In ${days} days`}: your ${booking.trek_name} trek`; const url = trackingUrl(booking.booking_reference);
  const bodyHtml = `<p class="greeting">Your trek is approaching</p><p class="text">Hello ${escapeHtml(booking.customer_name)}, your ${escapeHtml(booking.trek_name)} departure is scheduled for ${escapeHtml(booking.start_date)} (${days} days from now). Review your trip details and preparation checklist.</p><div class="btn-wrap"><a href="${escapeHtml(url)}" class="btn">Review booking</a></div>`;
  await createTransport().sendMail({ from: process.env.SMTP_FROM, to: booking.customer_email, subject, text: `Your ${booking.trek_name} trek is in ${days} days. Departure: ${booking.start_date}. Booking: ${url}`, html: emailLayout({ title: subject, preheader: subject, bodyHtml }) }); return { status: 'sent' };
}

export async function sendBalanceReminderEmail(booking) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const subject = `Payment balance reminder: ${booking.trek_name}`; const url = trackingUrl(booking.booking_reference); const balance = Math.max(0, booking.grand_total - booking.paid_amount);
  const bodyHtml = `<p class="greeting">Your trek is approaching</p><p class="text">A balance of <strong>${fmt(balance)}</strong> remains for ${escapeHtml(booking.trek_name)} on ${escapeHtml(booking.start_date)}. Contact us if you need a secure payment link.</p><div class="btn-wrap"><a href="${escapeHtml(url)}" class="btn">Review booking</a></div>`;
  await createTransport().sendMail({ from: process.env.SMTP_FROM, to: booking.customer_email, subject, text: `NPR ${balance} remains on booking ${booking.booking_reference}. Contact us for a payment link: ${url}`, html: emailLayout({ title: subject, preheader: subject, bodyHtml }) }); return { status: 'sent' };
}

export async function sendAbandonedBookingEmail(booking) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const subject = `Need help planning ${booking.trek_name}?`; const url = trackingUrl(booking.booking_reference);
  const bodyHtml = `<p class="greeting">We are here to help</p><p class="text">Hello ${escapeHtml(booking.customer_name)}, your request for ${escapeHtml(booking.trek_name)} is still awaiting confirmation. Reply to this email if you would like to update or cancel it.</p><div class="btn-wrap"><a href="${escapeHtml(url)}" class="btn">View your request</a></div>`;
  await createTransport().sendMail({ from: process.env.SMTP_FROM, to: booking.customer_email, subject, text: `Your ${booking.trek_name} request is still awaiting confirmation. View it: ${url}`, html: emailLayout({ title: subject, preheader: subject, bodyHtml }) }); return { status: 'sent' };
}

export async function sendPostTrekReviewEmail(booking, trekSlug) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const reviewUrl = `${clientOrigin()}/review/${encodeURIComponent(trekSlug)}`; const subject = `How was your ${booking.trek_name} trek?`;
  const bodyHtml = `<p class="greeting">Welcome back</p><p class="text">Hello ${escapeHtml(booking.customer_name)}, we hope you enjoyed your trek. Your feedback helps other travelers plan with confidence.</p><div class="btn-wrap"><a href="${escapeHtml(reviewUrl)}" class="btn">Share your experience</a></div>`;
  await createTransport().sendMail({ from: process.env.SMTP_FROM, to: booking.customer_email, subject, text: `We hope you enjoyed ${booking.trek_name}. Share a review: ${reviewUrl}`, html: emailLayout({ title: subject, preheader: subject, bodyHtml }) }); return { status: 'sent' };
}

export async function sendNewsletterCampaignEmail(campaign, subscriber) {
  if (requiredMailSettings.some((key) => !process.env[key])) return { status: 'not_configured' };
  const apiOrigin = process.env.API_PUBLIC_URL || 'http://localhost:3001';
  const clientText = String(campaign.body_text || '');
  const paragraphs = clientText.split(/\n{2,}/).map((line) => `<p class="text">${escapeHtml(line).replaceAll('\n', '<br/>')}</p>`).join('');
  const clickUrl = campaign.link_url ? `${apiOrigin}/api/newsletter/track/click/${campaign.id}?token=${encodeURIComponent(subscriber.unsubscribe_token)}&url=${encodeURIComponent(campaign.link_url)}` : '';
  const unsubscribeUrl = `${apiOrigin}/api/newsletter/unsubscribe/${encodeURIComponent(subscriber.unsubscribe_token)}`;
  const openPixel = `${apiOrigin}/api/newsletter/track/open/${campaign.id}?token=${encodeURIComponent(subscriber.unsubscribe_token)}`;
  const bodyHtml = `${paragraphs}${clickUrl ? `<div class="btn-wrap"><a href="${escapeHtml(clickUrl)}" class="btn">Explore trekking plans</a></div>` : ''}<p class="text" style="font-size:12px">You received this because you subscribed to Apex Himalaya trek updates. <a href="${escapeHtml(unsubscribeUrl)}">Unsubscribe</a></p><img src="${escapeHtml(openPixel)}" width="1" height="1" alt=""/>`;
  await createTransport().sendMail({ from: process.env.SMTP_FROM, to: subscriber.email, subject: campaign.subject, text: `${clientText}${campaign.link_url ? `\n\nMore information: ${clickUrl}` : ''}\n\nUnsubscribe: ${unsubscribeUrl}`, html: emailLayout({ title: campaign.subject, preheader: campaign.preview || campaign.subject, bodyHtml }), headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
  return { status: 'sent' };
}
