import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import logger from './logger.js';
import { treks as defaultTreks } from '../frontend/src/data/treks.js';

const { Schema } = mongoose;

const paymentAttemptSchema = new Schema({
  provider: { type: String, enum: ['esewa', 'khalti', 'stripe'], required: true },
  transaction_uuid: { type: String, required: true },
  token_hash: { type: String, required: true },
  amount: { type: Number, required: true, min: 1 },
  currency: { type: String, enum: ['NPR', 'USD', 'EUR'], default: 'NPR' },
  currency_amount: { type: Number, min: 1, default: null },
  stripe_session_id: { type: String, default: '' },
  stripe_payment_intent: { type: String, default: '' },
  provider_refund_id: { type: String, default: '' },
  payment_method: { type: String, enum: ['deposit', 'full'], default: 'deposit' },
  status: { type: String, enum: ['pending', 'complete', 'failed'], default: 'pending' },
  reference_id: { type: String, default: '' },
  created_at: { type: Date, default: Date.now },
  completed_at: { type: Date, default: null },
}, { _id: false });

const adminSchema = new Schema({
  full_name: { type: String, default: 'Admin User', trim: true, minlength: 2, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 320 },
  password_hash: { type: String, required: true },
  role: { type: String, enum: ['super_admin', 'booking_manager', 'content_editor'], default: 'super_admin', index: true },
  token_version: { type: Number, default: 0 },
  totp_enabled: { type: Boolean, default: false },
  totp_secret_encrypted: { type: String, default: '' },
  totp_pending_secret_encrypted: { type: String, default: '' },
  refresh_tokens: { type: [{ token_hash: String, expires_at: Date }], default: [] },
  notification_preferences: {
    newBooking: { type: Boolean, default: true },
    cancellation: { type: Boolean, default: true },
    paymentReceived: { type: Boolean, default: true },
    weeklyReport: { type: Boolean, default: false },
  },
  weekly_report_sent_week: { type: String, default: '' },
}, { timestamps: { createdAt: 'created_at', updatedAt: false }, toJSON: { virtuals: true } });

const customerSchema = new Schema({
  full_name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 320 },
  password_hash: { type: String, required: true },
  phone: { type: String, default: '', trim: true, maxlength: 40 },
  email_verified_at: { type: Date, default: null },
  email_verification_token_hash: { type: String, default: '' },
  email_verification_expires_at: { type: Date, default: null },
  password_reset_token_hash: { type: String, default: '' },
  password_reset_expires_at: { type: Date, default: null },
  token_version: { type: Number, default: 0 },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false });

const bookingSchema = new Schema({
  booking_reference: { type: String, unique: true, sparse: true, default: () => randomBytes(9).toString('hex').toUpperCase() },
  trek_name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  start_date: { type: String, required: true },
  travelers: { type: Number, required: true, min: 1, max: 20, validate: Number.isInteger },
  addons: { type: [String], default: [] },
  addon_details: { type: [Schema.Types.Mixed], default: [] },
  promo_code: { type: String, default: '', maxlength: 40 },
  discounts: { type: [Schema.Types.Mixed], default: [] },
  base_total: { type: Number, min: 0, default: null },
  addons_total: { type: Number, min: 0, default: null },
  currency: { type: String, enum: ['NPR', 'USD', 'EUR'], default: 'NPR' },
  currency_total: { type: Number, min: 0, default: null },
  exchange_rate: { type: Number, min: 0, default: null },
  refund_records: { type: [Schema.Types.Mixed], default: [] },
  reminders_sent: { type: [String], default: [] },
  private_documents: { type: [{ document_id: String, label: { type: String, enum: ['passport', 'insurance', 'permit'] }, original_name: String, content_type: String, storage_name: String, uploaded_at: Date }], default: [] },
  permit_statuses: { type: [{ permit_type: { type: String, enum: ['TIMS', 'national_park', 'conservation_area', 'restricted_area', 'other'] }, status: { type: String, enum: ['not_started', 'in_progress', 'submitted', 'approved', 'rejected'], default: 'not_started' }, reference: String, updated_at: Date, note: String }], default: [] },
  customer_name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  customer_email: { type: String, required: true, trim: true, lowercase: true, minlength: 3, maxlength: 320 },
  customer_phone: { type: String, required: true, trim: true, minlength: 5, maxlength: 40 },
  customer_country: { type: String, default: 'Unknown', trim: true, maxlength: 80 },
  customer_id: { type: Schema.Types.ObjectId, ref: 'Customer', default: null, index: true },
  prep_completed_tasks: { type: [String], default: [] },
  message: { type: String, default: '', maxlength: 3000 },
  grand_total: { type: Number, required: true, min: 0, validate: Number.isInteger },
  payment_method: { type: String, enum: ['deposit', 'full'], default: 'deposit' },
  deposit_amount: { type: Number, required: true, min: 0, validate: Number.isInteger },
  payment_status: { type: String, enum: ['unpaid', 'pending', 'partially_paid', 'paid', 'failed'], default: 'unpaid' },
  paid_amount: { type: Number, min: 0, default: 0 },
  payment_reference_id: { type: String, default: '' },
  payment_attempts: { type: [paymentAttemptSchema], default: [] },
  admin_reminder_sent_at: { type: Date, default: null },
  abandoned_followup_sent_at: { type: Date, default: null },
  status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'pending' },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false, toJSON: { virtuals: true } });
bookingSchema.index({ status: 1, created_at: -1 });
bookingSchema.index({ trek_name: 1, start_date: 1, status: 1 });
bookingSchema.index({ customer_id: 1, created_at: -1 });
bookingSchema.index({ payment_status: 1, start_date: 1 });

const itineraryDaySchema = new Schema({
  day: { type: Number, required: true, min: 1 },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, default: '', maxlength: 1500 },
  altitude_m: { type: Number, min: 0, max: 9000, default: null },
  walking_hours: { type: Number, min: 0, max: 24, default: null },
  accommodation: { type: String, default: '', maxlength: 160 },
  meals: { type: [String], default: [] },
}, { _id: false });

const trekPackageSchema = new Schema({
  slug: { type: String, unique: true, sparse: true, trim: true, lowercase: true },
  seed_key: { type: String, unique: true, sparse: true, trim: true },
  sort_order: { type: Number, default: 9999 },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  region: { type: String, required: true, trim: true, maxlength: 120 },
  duration: { type: String, required: true, trim: true, maxlength: 60 },
  difficulty: { type: String, required: true, enum: ['Easy', 'Moderate', 'Strenuous'] },
  price: { type: Number, required: true, min: 0, validate: Number.isInteger },
  maxGroupSize: { type: Number, required: true, min: 1, max: 100, validate: Number.isInteger },
  status: { type: String, required: true, enum: ['active', 'inactive'], default: 'active' },
  description: { type: String, default: '', maxlength: 3000 },
  image_url: { type: String, default: '', maxlength: 2000 },
  max_altitude: { type: String, default: '', maxlength: 40 },
  featured: { type: Boolean, default: false },
  itinerary: { type: [itineraryDaySchema], default: [] },
  route_geojson: { type: Schema.Types.Mixed, default: null },
  waypoints: { type: [{ name: String, latitude: Number, longitude: Number, altitude_m: Number, kind: { type: String, enum: ['trailhead', 'village', 'camp', 'pass', 'summit', 'other'], default: 'other' }, day: Number }], default: [] },
  guide_contact: { name: { type: String, default: '', maxlength: 120 }, phone: { type: String, default: '', maxlength: 40 }, email: { type: String, default: '', maxlength: 320 } },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false, toJSON: { virtuals: true } });

const trekDepartureSchema = new Schema({
  trek_id: { type: Schema.Types.ObjectId, ref: 'TrekPackage', required: true, index: true },
  trek_name: { type: String, required: true, trim: true, maxlength: 160 },
  start_date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  capacity: { type: Number, required: true, min: 1, max: 100, validate: Number.isInteger },
  is_open: { type: Boolean, default: true },
  staff_assignments: [{ type: Schema.Types.ObjectId, ref: 'GuidePorter' }],
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false });
trekDepartureSchema.index({ trek_id: 1, start_date: 1 }, { unique: true });

export const Admin = mongoose.model('Admin', adminSchema);
export const Customer = mongoose.model('Customer', customerSchema);
export const Booking = mongoose.model('Booking', bookingSchema);
export const TrekPackage = mongoose.model('TrekPackage', trekPackageSchema);
export const TrekDeparture = mongoose.model('TrekDeparture', trekDepartureSchema);

const promoCodeSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, minlength: 3, maxlength: 40 },
  type: { type: String, enum: ['percentage', 'fixed'], required: true },
  value: { type: Number, required: true, min: 1, validate: Number.isInteger },
  starts_at: { type: Date, default: null },
  expires_at: { type: Date, default: null },
  usage_limit: { type: Number, min: 1, default: null },
  used_count: { type: Number, min: 0, default: 0 },
  trek_ids: [{ type: Schema.Types.ObjectId, ref: 'TrekPackage' }],
  active: { type: Boolean, default: true },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
promoCodeSchema.index({ code: 1, active: 1 });
export const PromoCode = mongoose.model('PromoCode', promoCodeSchema);

const trekAddonSchema = new Schema({
  key: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]{2,40}$/ },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, default: '', maxlength: 500 },
  price: { type: Number, required: true, min: 0, validate: Number.isInteger },
  billing: { type: String, enum: ['flat', 'per_person'], default: 'per_person' },
  trek_ids: [{ type: Schema.Types.ObjectId, ref: 'TrekPackage' }],
  active: { type: Boolean, default: true },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
export const TrekAddon = mongoose.model('TrekAddon', trekAddonSchema);

const appSettingSchema = new Schema({
  key: { type: String, unique: true, required: true },
  exchange_rates: { USD: { type: Number, min: 0 }, EUR: { type: Number, min: 0 } },
  seasonal_discount_percent: { type: Number, min: 0, max: 50, default: 0 },
  seasonal_months: { type: [Number], default: [] },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
export const AppSetting = mongoose.model('AppSetting', appSettingSchema);

const waitlistSchema = new Schema({
  trek_id: { type: Schema.Types.ObjectId, ref: 'TrekPackage', required: true },
  trek_name: { type: String, required: true, maxlength: 160 },
  start_date: { type: String, required: true, match: /^\\d{4}-\\d{2}-\\d{2}$/ },
  customer_name: { type: String, required: true, trim: true, maxlength: 160 },
  customer_email: { type: String, required: true, lowercase: true, trim: true, maxlength: 320 },
  travelers: { type: Number, required: true, min: 1, max: 20, validate: Number.isInteger },
  status: { type: String, enum: ['waiting', 'notified', 'booked', 'cancelled'], default: 'waiting' },
  notified_at: { type: Date, default: null },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
waitlistSchema.index({ trek_id: 1, start_date: 1, status: 1, created_at: 1 });
waitlistSchema.index({ trek_id: 1, start_date: 1, customer_email: 1 }, { unique: true });
export const WaitlistEntry = mongoose.model('WaitlistEntry', waitlistSchema);

const customTrekRequestSchema = new Schema({
  region: { type: String, required: true, trim: true, maxlength: 120 },
  days: { type: Number, required: true, min: 1, max: 60, validate: Number.isInteger },
  difficulty: { type: String, enum: ['Easy', 'Moderate', 'Strenuous'], required: true },
  budget: { type: Number, required: true, min: 1, validate: Number.isInteger },
  travelers: { type: Number, required: true, min: 1, max: 20, validate: Number.isInteger },
  month: { type: Number, required: true, min: 1, max: 12, validate: Number.isInteger },
  customer_name: { type: String, required: true, trim: true, maxlength: 160 },
  customer_email: { type: String, required: true, lowercase: true, trim: true, maxlength: 320 },
  notes: { type: String, default: '', maxlength: 2000 },
  status: { type: String, enum: ['new', 'quoted', 'accepted', 'closed'], default: 'new' },
  admin_quote: { type: Schema.Types.Mixed, default: null },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
export const CustomTrekRequest = mongoose.model('CustomTrekRequest', customTrekRequestSchema);

const newsletterSubscriberSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 320 },
  subscribed_at: { type: Date, default: Date.now },
  status: { type: String, enum: ['subscribed', 'unsubscribed'], default: 'subscribed', index: true },
  unsubscribe_token: { type: String, default: '' },
}, { versionKey: false });
newsletterSubscriberSchema.index({ unsubscribe_token: 1 }, { unique: true, partialFilterExpression: { unsubscribe_token: { $type: 'string', $gt: '' } } });

export const NewsletterSubscriber = mongoose.model('NewsletterSubscriber', newsletterSubscriberSchema);

const adminActivitySchema = new Schema({
  action: { type: String, required: true, maxlength: 100 },
  actor_admin_id: { type: Schema.Types.ObjectId, ref: 'Admin', default: null, index: true },
  actor_email: { type: String, default: '', maxlength: 320 },
  entity_type: { type: String, default: '', maxlength: 80 },
  entity_id: { type: String, default: '', maxlength: 120 },
  changes: { type: Schema.Types.Mixed, default: null },
  booking_reference: { type: String, default: '' },
  booking_id: { type: String, default: '' },
  details: { type: String, default: '', maxlength: 500 },
  created_at: { type: Date, default: Date.now, index: true },
}, { versionKey: false });

export const AdminActivity = mongoose.model('AdminActivity', adminActivitySchema);

const adminNotificationSchema = new Schema({
  type: { type: String, enum: ['new_booking', 'payment_received', 'waitlist_triggered', 'low_seats'], required: true, index: true },
  title: { type: String, required: true, maxlength: 180 }, message: { type: String, default: '', maxlength: 500 },
  entity_id: { type: String, default: '' }, read_at: { type: Date, default: null, index: true }, created_at: { type: Date, default: Date.now, index: true },
}, { versionKey: false });
adminNotificationSchema.index({ created_at: -1, read_at: 1 });
export const AdminNotification = mongoose.model('AdminNotification', adminNotificationSchema);

const guidePorterSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 }, type: { type: String, enum: ['guide', 'porter'], required: true },
  phone: { type: String, default: '', maxlength: 40 }, email: { type: String, default: '', lowercase: true, maxlength: 320 },
  languages: { type: [String], default: [] }, certifications: { type: [String], default: [] },
  availability: { type: [{ start_date: String, end_date: String }], default: [] },
  payment_records: { type: [{ amount: Number, currency: { type: String, default: 'NPR' }, note: String, paid_at: Date }], default: [] },
  active: { type: Boolean, default: true },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
guidePorterSchema.index({ type: 1, active: 1, name: 1 });
export const GuidePorter = mongoose.model('GuidePorter', guidePorterSchema);

const newsletterCampaignSchema = new Schema({
  subject: { type: String, required: true, maxlength: 180 }, preview: { type: String, default: '', maxlength: 300 }, body_text: { type: String, required: true, maxlength: 12000 },
  link_url: { type: String, default: '', maxlength: 2000 }, segment: { type: String, enum: ['all', 'recent_30_days'], default: 'all' },
  status: { type: String, enum: ['draft', 'sending', 'sent', 'failed'], default: 'draft' }, sent_count: { type: Number, default: 0 }, failed_count: { type: Number, default: 0 },
  opened_count: { type: Number, default: 0 }, clicked_count: { type: Number, default: 0 }, recipient_count: { type: Number, default: 0 }, created_by: { type: Schema.Types.ObjectId, ref: 'Admin' }, sent_at: Date,
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
export const NewsletterCampaign = mongoose.model('NewsletterCampaign', newsletterCampaignSchema);

const analyticsEventSchema = new Schema({ event: { type: String, enum: ['trek_view', 'booking_request'], required: true }, trek_slug: { type: String, default: '', maxlength: 100 }, source: { type: String, default: 'direct', maxlength: 100 }, created_at: { type: Date, default: Date.now, index: true } }, { versionKey: false });
analyticsEventSchema.index({ event: 1, created_at: -1 });
export const AnalyticsEvent = mongoose.model('AnalyticsEvent', analyticsEventSchema);

const reviewSchema = new Schema({
  trek_name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  trek_slug: { type: String, default: '', trim: true, lowercase: true },
  reviewer_name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  reviewer_email: { type: String, default: '', lowercase: true, trim: true, maxlength: 320 },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  comment: { type: String, default: '', maxlength: 1000 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  submitter_ip: { type: String, default: '' },
  photo_urls: { type: [String], default: [] },
  booking_id: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
  verified_booking: { type: Boolean, default: false },
  helpful_votes: { type: Number, min: 0, default: 0 },
  helpful_voter_hashes: { type: [String], default: [] },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, versionKey: false });

reviewSchema.index({ trek_slug: 1, status: 1 });
reviewSchema.index({ status: 1, created_at: -1 });

export const Review = mongoose.model('Review', reviewSchema);

const blogPostSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  slug: { type: String, unique: true, required: true, lowercase: true, trim: true, maxlength: 180 },
  excerpt: { type: String, default: '', maxlength: 500 },
  body_markdown: { type: String, required: true, maxlength: 50000 },
  body_html: { type: String, required: true },
  cover_image_url: { type: String, default: '', maxlength: 2000 },
  tags: { type: [String], default: [] },
  seo_title: { type: String, default: '', maxlength: 180 },
  seo_description: { type: String, default: '', maxlength: 320 },
  related_trek_ids: [{ type: Schema.Types.ObjectId, ref: 'TrekPackage' }],
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  published_at: { type: Date, default: null },
  author_admin_id: { type: Schema.Types.ObjectId, ref: 'Admin', default: null },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
blogPostSchema.index({ status: 1, published_at: -1 });
blogPostSchema.index({ tags: 1, status: 1 });
export const BlogPost = mongoose.model('BlogPost', blogPostSchema);

const trailNoticeSchema = new Schema({
  region: { type: String, required: true, trim: true, maxlength: 120 },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  severity: { type: String, enum: ['info', 'watch', 'warning', 'closure'], default: 'info' },
  active: { type: Boolean, default: true },
  starts_at: { type: Date, default: Date.now },
  ends_at: { type: Date, default: null },
  created_by: { type: Schema.Types.ObjectId, ref: 'Admin', default: null },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
trailNoticeSchema.index({ active: 1, region: 1, ends_at: 1 });
export const TrailNotice = mongoose.model('TrailNotice', trailNoticeSchema);

const regionSafetySchema = new Schema({
  region: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
  ams_guide: { type: String, default: '', maxlength: 12000 },
  emergency_contacts: { type: [{ name: String, phone: String, details: String }], default: [] },
  hospitals: { type: [{ name: String, address: String, phone: String, details: String }], default: [] },
  rescue_details: { type: String, default: '', maxlength: 5000 },
  updated_by: { type: Schema.Types.ObjectId, ref: 'Admin', default: null },
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });
export const RegionSafety = mongoose.model('RegionSafety', regionSafetySchema);

const slugify = (value) => String(value).normalize('NFKD').toLowerCase()
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

async function preparePackageCatalog() {
  await TrekPackage.init();
  const packagesMissingSlug = await TrekPackage.find({ $or: [{ slug: { $exists: false } }, { slug: '' }] }).select('_id name').lean();
  for (const packageRecord of packagesMissingSlug) {
    const base = slugify(packageRecord.name) || 'trek';
    const slug = `${base}-${String(packageRecord._id).slice(-5)}`;
    await TrekPackage.collection.updateOne({ _id: packageRecord._id }, { $set: { slug } });
  }

  const existingPackages = await TrekPackage.find().select('name slug seed_key').lean();
  const existingSlugs = new Set(existingPackages.map(({ slug }) => slug).filter(Boolean));
  let seeded = 0;
  for (const trek of defaultTreks) {
    if (await TrekPackage.exists({ seed_key: trek.id })) continue;
    const existingByName = await TrekPackage.findOne({ name: new RegExp(`^${trek.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
    if (existingByName) {
      existingByName.seed_key = trek.id;
      await existingByName.save();
      continue;
    }
    const difficulty = trek.category === 'easy' ? 'Easy' : trek.category === 'moderate' ? 'Moderate' : 'Strenuous';
    await TrekPackage.create({
      seed_key: trek.id,
      slug: existingSlugs.has(trek.id) ? `${trek.id}-${Date.now().toString(36)}` : trek.id,
      sort_order: defaultTreks.indexOf(trek),
      name: trek.name,
      region: trek.location,
      duration: `${trek.duration} days`,
      difficulty,
      price: trek.price,
      maxGroupSize: 12,
      status: 'active',
      description: trek.description,
      image_url: trek.image,
      max_altitude: trek.maxAltitude || '',
      featured: Boolean(trek.featured),
      itinerary: trek.itinerary || [],
    });
    existingSlugs.add(trek.id);
    seeded += 1;
  }
  if (seeded) logger.info({ count: seeded }, 'Default trek packages added');
}

async function prepareCommerceCatalog() {
  const defaults = [
    { key: 'porter', name: 'Personal Porter Service', description: 'Carry up to 15kg of main baggage throughout the trek.', price: 15000, billing: 'flat' },
    { key: 'room', name: 'Private Room Upgrade', description: 'Single room supplement where available.', price: 8000, billing: 'per_person' },
    { key: 'acclimatization', name: 'Extra Acclimatization Day', description: 'An additional day with a guide for safer altitude adaptation.', price: 10000, billing: 'flat' },
    { key: 'gear', name: 'Premium Gear Rental', description: 'Sleeping bag and down jacket rental.', price: 5000, billing: 'per_person' },
  ];
  await Promise.all(defaults.map((item) => TrekAddon.updateOne({ key: item.key }, { $setOnInsert: item }, { upsert: true })));
}

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI must be configured.');
  await mongoose.connect(uri);
  await Admin.updateMany({ role: { $exists: false } }, { $set: { role: 'super_admin' } });
  await NewsletterSubscriber.updateMany({ status: { $exists: false } }, { $set: { status: 'subscribed' } });
  const subscribersWithoutToken = await NewsletterSubscriber.find({ $or: [{ unsubscribe_token: { $exists: false } }, { unsubscribe_token: '' }] }).select('_id').lean();
  await Promise.all(subscribersWithoutToken.map(({ _id }) => NewsletterSubscriber.updateOne({ _id, $or: [{ unsubscribe_token: { $exists: false } }, { unsubscribe_token: '' }] }, { $set: { unsubscribe_token: randomBytes(32).toString('base64url') } })));
  const legacyBookings = await Booking.find({ booking_reference: { $exists: false } }).select('_id').lean();
  await Promise.all(legacyBookings.map(({ _id }) => Booking.collection.updateOne(
    { _id, booking_reference: { $exists: false } },
    { $set: { booking_reference: randomBytes(9).toString('hex').toUpperCase() } },
  )));
  if (legacyBookings.length) logger.info({ count: legacyBookings.length }, 'Legacy booking references added');
  await preparePackageCatalog();
  await prepareCommerceCatalog();
  logger.info('Connected to MongoDB');
}
