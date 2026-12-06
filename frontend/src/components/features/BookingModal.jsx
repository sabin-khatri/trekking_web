import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { fetchBookingAddons, fetchTrekDepartures, joinWaitlist, submitBooking, validatePromoCode } from '../../services/api';
import { useToast } from '../ToastContext';
import { useTreks } from '../../hooks/useTreks';
import { X, ChevronRight, ChevronLeft, Check, Calendar, Users, Shield, Plus, Briefcase, Home, Clock, Info } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getCustomerProfile, getCustomerToken } from '../../services/customerAuth';
import TurnstileWidget from '../common/TurnstileWidget';
import { useCurrency } from '../currency';

const STEPS = [
  { id: 1, label: 'Confirm Trek' },
  { id: 2, label: 'Dates & Group' },
  { id: 3, label: 'Add-ons' },
  { id: 4, label: 'Contact Info' },
  { id: 5, label: 'Review & Request' }
];

export default function BookingModal({ trek: initialTrek, isOpen, onClose }) {
  const { addToast } = useToast();
  const navigate = useNavigate();
  const { treks } = useTreks();
  const { formatNpr, seasonal_discount_percent: seasonalPercent, seasonal_months: seasonalMonths } = useCurrency();

  // ✅ SABAI HOOKS YAHA — early return bhanda AGADI (Rules of Hooks fix)
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedTrek, setSelectedTrek] = useState(initialTrek);
  const [direction, setDirection] = useState(1);

  const [formData, setFormData] = useState({
    startDate: '',
    travelers: 1,
    name: '',
    email: '',
    phone: '',
    country: '',
    message: '',
    addons: {},
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [departureOptions, setDepartureOptions] = useState({ configured: false, dates: [] });
  const [addonOptions, setAddonOptions] = useState([]);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoMessage, setPromoMessage] = useState('');
  const [waitlistMessage, setWaitlistMessage] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [termsAccepted, setTermsAccepted] = useState(false);

  useEffect(() => {
    let active = true;
    if (!selectedTrek?.name) return undefined;
    fetchTrekDepartures(selectedTrek.name)
      .then((result) => { if (active) setDepartureOptions(result); })
      .catch(() => { if (active) setDepartureOptions({ configured: false, dates: [] }); });
    return () => { active = false; };
  }, [selectedTrek?.name]);

  useEffect(() => {
    let active = true;
    if (!selectedTrek?.name) return undefined;
    fetchBookingAddons(selectedTrek.id || selectedTrek.name)
      .then((rows) => { if (active) setAddonOptions(rows.map((item) => ({ ...item, id: item.key, type: item.billing, icon: Briefcase }))); })
      .catch(() => { if (active) setAddonOptions([]); });
    return () => { active = false; };
  }, [selectedTrek?.id, selectedTrek?.name]);

  // Keep selectedTrek in sync if initialTrek changes
  useEffect(() => {
    if (initialTrek) {
      setSelectedTrek(initialTrek);
      setFormData((previous) => ({ ...previous, addons: {} }));
      setAppliedPromo(null);
    }
  }, [initialTrek]);

  // Reset form whenever modal is closed & reopened fresh
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setDirection(1);
      setTermsAccepted(false);
      getCustomerProfile().then((profile) => {
        if (!profile) return;
        setFormData((previous) => ({
          ...previous,
          name: previous.name || profile.name,
          email: previous.email || profile.email,
          phone: previous.phone || profile.phone || '',
        }));
      }).catch(() => {});
    }
  }, [isOpen]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // ✅ Early return AB sabai hooks declare bhaisakepachi xa — yo sahi place ho
  if (!isOpen) return null;

  const handleTrekChange = (e) => {
    const found = treks.find(t => t.name === e.target.value);
    if (found) { setSelectedTrek(found); setFormData((prev) => ({ ...prev, addons: {} })); setAppliedPromo(null); setPromoInput(''); }
  };

  const handleDataChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAddonToggle = (addonId) => {
    setFormData(prev => ({
      ...prev,
      addons: {
        ...prev.addons,
        [addonId]: !prev.addons[addonId]
      }
    }));
  };

  // Calculations
  const basePricePerPerson = selectedTrek ? selectedTrek.price : 0;
  const numTravelers = parseInt(formData.travelers, 10) || 1;
  const baseTotal = basePricePerPerson * numTravelers;

  // Display estimate. The backend recalculates the final quote.
  const dateToDeparture = formData.startDate ? (Date.parse(`${formData.startDate}T00:00:00Z`) - Date.now()) / 86400000 : 0;
  const month = Number(formData.startDate.slice(5, 7));
  const automaticDiscounts = [
    ...(numTravelers >= 4 ? [{ label: 'Group discount', percent: numTravelers >= 6 ? 10 : 5 }] : []),
    ...(dateToDeparture >= 90 ? [{ label: 'Early-bird discount', percent: 5 }] : []),
    ...(seasonalMonths.includes(month) && seasonalPercent > 0 ? [{ label: 'Seasonal discount', percent: seasonalPercent }] : []),
  ];
  let baseAfterDiscount = baseTotal;
  automaticDiscounts.forEach((discount) => { discount.amount = Math.round(baseAfterDiscount * discount.percent / 100); baseAfterDiscount -= discount.amount; });

  // Addons total
  let addonsTotal = 0;
  addonOptions.forEach(addon => {
    if (formData.addons[addon.id]) {
      if (addon.type === 'per_person') {
        addonsTotal += addon.price * numTravelers;
      } else {
        addonsTotal += addon.price;
      }
    }
  });

  const promoDiscount = appliedPromo ? appliedPromo.type === 'percentage' ? Math.round(baseAfterDiscount * appliedPromo.value / 100) : Math.min(baseAfterDiscount, appliedPromo.value) : 0;
  const grandTotal = baseAfterDiscount - promoDiscount + addonsTotal;
  const selectedDeparture = departureOptions.dates.find((item) => item.start_date === formData.startDate);

  const handleApplyPromo = async () => {
    try { const promo = await validatePromoCode(promoInput, selectedTrek.id || selectedTrek.name); setAppliedPromo(promo); setPromoMessage(`Code ${promo.code} applied.`); }
    catch (error) { setAppliedPromo(null); setPromoMessage(error.message); }
  };

  const handleJoinWaitlist = async () => {
    try {
      await joinWaitlist({ trek: selectedTrek.id || selectedTrek.name, start_date: formData.startDate, travelers: numTravelers, customer_name: formData.name, customer_email: formData.email, captcha_token: captchaToken });
      setWaitlistMessage('You are on the waitlist. We will email you if seats open.');
      setCaptchaToken(''); setCaptchaResetKey((key) => key + 1);
    } catch (error) { setWaitlistMessage(error.message); setCaptchaToken(''); setCaptchaResetKey((key) => key + 1); }
  };

  const validateStep = () => {
    if (currentStep === 1) {
      return !!selectedTrek;
    }
    if (currentStep === 2) {
      if (!formData.startDate) {
        addToast('Please select a preferred start date.', 'error');
        return false;
      }
      const maximumGroupSize = Number(selectedTrek?.maxGroupSize) || 20;
      if (numTravelers < 1 || numTravelers > Math.min(maximumGroupSize, 20)) {
        addToast(`This trek accepts 1 to ${Math.min(maximumGroupSize, 20)} travelers per booking.`, 'error');
        return false;
      }
      if (selectedDeparture && selectedDeparture.available < numTravelers) {
        addToast('This departure is full for your group. Join the waitlist below.', 'info');
        return false;
      }
      return true;
    }
    if (currentStep === 4) {
      if (!formData.name.trim()) {
        addToast('Please enter your full name.', 'error');
        return false;
      }
      if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email)) {
        addToast('Please enter a valid email address.', 'error');
        return false;
      }
      if (!formData.phone.trim()) {
        addToast('Please enter your phone number.', 'error');
        return false;
      }
      return true;
    }
    return true;
  };

  const goToNext = () => {
    if (validateStep()) {
      setDirection(1);
      setCurrentStep(prev => Math.min(prev + 1, STEPS.length));
    }
  };

  const goToPrev = () => {
    setDirection(-1);
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep()) return;
    if (!termsAccepted) {
      addToast('Please accept the booking terms and cancellation policy to continue.', 'error');
      return;
    }
    setIsSubmitting(true);

    try {
      const summaryPayload = {
        trekName: selectedTrek.name,
        startDate: formData.startDate,
        travelers: numTravelers,
        addons: Object.keys(formData.addons).filter(key => formData.addons[key]),
        promoCode: appliedPromo?.code || '',
        customerName: formData.name,
        customerEmail: formData.email,
        customerPhone: formData.phone,
        customerCountry: formData.country,
        message: formData.message,
        grandTotal,
        termsAccepted,
      };

      const result = await submitBooking(summaryPayload, await getCustomerToken(), captchaToken);
      localStorage.setItem('has_booked', 'true');
      const emailStatus = result.notification?.email;
      addToast(
        emailStatus === 'sent'
          ? 'Booking submitted. A confirmation email has been sent.'
          : emailStatus === 'failed'
            ? 'Booking submitted, but the confirmation email could not be sent. Save your booking reference.'
            : 'Booking submitted. Email is not configured, so save your booking reference.',
        emailStatus === 'sent' ? 'success' : 'info'
      );
      onClose();
      navigate('/booking-status', { state: { bookingReference: result.booking_reference, bookingEmailDelivery: emailStatus } });
    } catch (error) {
      setCaptchaToken('');
      setCaptchaResetKey((previous) => previous + 1);
      addToast(
        error.message?.includes('not configured')
          ? 'Online booking is not connected yet. Please use WhatsApp to send your request.'
          : 'Your booking request could not be sent. Please try again or contact us on WhatsApp.',
        'error'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step directional animation variants
  const stepVariants = {
    initial: (dir) => ({
      opacity: 0,
      x: dir > 0 ? 50 : -50
    }),
    animate: {
      opacity: 1,
      x: 0,
      transition: { duration: 0.3, ease: 'easeOut' }
    },
    exit: (dir) => ({
      opacity: 0,
      x: dir > 0 ? -50 : 50,
      transition: { duration: 0.2, ease: 'easeIn' }
    })
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            className="relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-2xl flex-col overflow-hidden rounded-xl shadow-2xl sm:max-h-[92dvh] sm:rounded-2xl"
            style={{ backgroundColor: 'var(--color-parchment-deep)', border: '1px solid color-mix(in srgb, var(--color-juniper) 20%, transparent)' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 py-3.5 text-white sm:px-6 sm:py-4">
              <div>
                <h2 className="text-lg font-bold text-gradient sm:text-xl">Book Your Adventure</h2>
                <p className="text-xs text-slate-400">Step {currentStep} of {STEPS.length}: {STEPS[currentStep - 1].label}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close booking form"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            {/* Stepper progress bar */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 hidden sm:block">
              <div className="flex items-center justify-between relative">
                <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-slate-200 -translate-y-1/2 z-0" />
                <div
                  className="absolute left-0 top-1/2 h-0.5 bg-emerald-500 -translate-y-1/2 transition-all duration-300 z-0"
                  style={{ width: `${((currentStep - 1) / (STEPS.length - 1)) * 100}%` }}
                />

                {STEPS.map((step) => {
                  const isCompleted = currentStep > step.id;
                  const isActive = currentStep === step.id;
                  return (
                    <div key={step.id} className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm transition-all duration-300 ${
                          isCompleted
                            ? 'bg-emerald-500 text-white shadow-md'
                            : isActive
                              ? 'bg-emerald-600 text-white ring-4 ring-emerald-100 shadow-md scale-105'
                              : 'bg-white border-2 border-slate-200 text-slate-400'
                        }`}
                      >
                        {isCompleted ? <Check size={16} /> : step.id}
                      </div>
                      <span className={`text-[10px] mt-1.5 font-medium transition-colors duration-300 ${isActive ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}>
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Form Body */}
            <div className="min-h-0 flex-grow overflow-y-auto p-4 sm:p-8">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={currentStep}
                  custom={direction}
                  variants={stepVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="space-y-6"
                >
                  {/* STEP 1: CONFIRM TREK */}
                  {currentStep === 1 && (
                    <div className="space-y-4">
                      <h3 className="text-lg font-bold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)' }}>Select Trek Package</h3>
                      <div>
                        <label className="base-form-label">Selected Trek</label>
                        <select
                          value={selectedTrek ? selectedTrek.name : ''}
                          onChange={handleTrekChange}
                          className="base-form-input"
                        >
                          {treks.map((t) => (
                            <option key={t.name} value={t.name}>{t.name} ({t.location})</option>
                          ))}
                        </select>
                      </div>

                      {selectedTrek && (
                        <div className="p-4 rounded-2xl flex flex-col md:flex-row gap-4 items-start md:items-center" style={{ backgroundColor: 'var(--color-parchment)', border: '1px solid color-mix(in srgb, var(--color-juniper) 20%, transparent)' }}>
                          <img src={selectedTrek.image} alt={selectedTrek.name} className="w-full md:w-28 h-20 object-cover rounded-xl shrink-0" />
                          <div className="space-y-1">
                            <h4 className="font-bold text-lg" style={{ color: 'var(--color-ink)' }}>{selectedTrek.name}</h4>
                            <p className="text-sm line-clamp-1" style={{ color: 'var(--color-ink)' }}>{selectedTrek.description}</p>
                            <div className="flex gap-4 text-xs font-semibold mt-1" style={{ color: 'var(--color-ink)' }}>
                              <span>📍 {selectedTrek.location}</span>
                              <span>⏱️ {selectedTrek.duration} Days</span>
                              <span>🗻 {selectedTrek.maxAltitude || 'N/A'}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex gap-3.5 items-start">
                        <Info className="text-emerald-600 mt-0.5 shrink-0" size={18} />
                        <div className="text-xs text-slate-500 leading-relaxed">
                          Please confirm that this is the adventure path you wish to follow. You can customize travel dates, group size, and select add-on guides/porters on the following steps.
                        </div>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: DATES & GROUP SIZE */}
                  {currentStep === 2 && (
                    <div className="space-y-5">
                      <h3 className="text-lg font-bold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)' }}>Preferred Dates & Travelers</h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="base-form-label flex items-center gap-1.5">
                            <Calendar size={16} style={{ color: 'var(--color-juniper)' }} /> Start Date
                          </label>
                          {departureOptions.configured ? <>
                            <select required name="startDate" value={formData.startDate} onChange={handleDataChange} className="base-form-input">
                              <option value="">Choose an available date</option>
                              {departureOptions.dates.map((item) => <option key={item.start_date} value={item.start_date}>{new Date(`${item.start_date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} · {item.available ? `${item.available} seats left` : item.is_open ? 'Full — waitlist available' : 'Closed — waitlist available'}</option>)}
                            </select>
                            {!departureOptions.dates.length && <p className="mt-1 text-xs text-amber-800">No scheduled dates currently have seats available. Contact us to arrange a date.</p>}
                          </> : <input
                            required
                            type="date"
                            name="startDate"
                            min={new Date().toISOString().split('T')[0]}
                            value={formData.startDate}
                            onChange={handleDataChange}
                            className="base-form-input"
                          />}
                          {selectedDeparture && selectedDeparture.available < numTravelers && <div className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                            <p className="text-sm font-semibold text-amber-950">This date does not have enough seats for your group. Join the waitlist.</p>
                            <label className="sr-only" htmlFor="waitlist-name">Your name</label><input id="waitlist-name" value={formData.name} onChange={(event) => setFormData((prev) => ({ ...prev, name: event.target.value }))} placeholder="Full name" className="base-form-input" />
                            <label className="sr-only" htmlFor="waitlist-email">Email address</label><input id="waitlist-email" type="email" value={formData.email} onChange={(event) => setFormData((prev) => ({ ...prev, email: event.target.value }))} placeholder="Email address" className="base-form-input" />
                            <TurnstileWidget onVerify={setCaptchaToken} resetKey={captchaResetKey} />
                            <button type="button" onClick={handleJoinWaitlist} disabled={formData.name.trim().length < 2 || !/\S+@\S+\.\S+/.test(formData.email) || (import.meta.env.PROD && !captchaToken)} className="rounded-lg bg-amber-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Join waitlist</button>
                            {waitlistMessage && <p role="status" className="text-xs text-amber-950">{waitlistMessage}</p>}
                          </div>}
                        </div>

                        <div>
                          <label className="base-form-label flex items-center gap-1.5">
                            <Users size={16} style={{ color: 'var(--color-juniper)' }} /> Number of Travelers
                          </label>
                          <input
                            required
                            type="number"
                            min="1"
                            max={Math.min(Number(selectedTrek?.maxGroupSize) || 20, 20)}
                            name="travelers"
                            value={formData.travelers}
                            onChange={handleDataChange}
                            className="base-form-input"
                          />
                        </div>
                      </div>

                      {/* Pricing feedback / discounts */}
                      <div className="p-4 rounded-2xl border space-y-2" style={{ backgroundColor: 'var(--color-parchment)', borderColor: 'color-mix(in srgb, var(--color-juniper) 15%, transparent)' }}>
                        <div className="flex justify-between text-sm text-slate-600">
                          <span>Base rate per person:</span>
                          <span className="font-semibold text-slate-800">{formatNpr(basePricePerPerson)}</span>
                        </div>
                        <div className="flex justify-between text-sm text-slate-600">
                          <span>Travelers:</span>
                          <span>{numTravelers}</span>
                        </div>
                        <hr className="border-slate-200" />
                        <div className="flex justify-between text-sm text-slate-700 font-semibold">
                          <span>Subtotal:</span>
                          <span>{formatNpr(baseTotal)}</span>
                        </div>

                        {automaticDiscounts.map((discount) => <div key={discount.label} className="flex justify-between text-xs text-green-700 font-semibold bg-green-50 p-2 rounded-lg"><span>{discount.label} ({discount.percent}%):</span><span>- {formatNpr(discount.amount)}</span></div>)}
                      </div>
                    </div>
                  )}

                  {/* STEP 3: OPTIONAL ADD-ONS */}
                  {currentStep === 3 && (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <h3 className="text-lg font-bold text-slate-800">Choose Add-on Services</h3>
                        <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">Optional</span>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        {addonOptions.map((addon) => {
                          const Icon = addon.icon;
                          const isSelected = formData.addons[addon.id];
                          return (
                            <button
                              type="button"
                              key={addon.id}
                              onClick={() => handleAddonToggle(addon.id)}
                              className={`flex items-start text-left p-4 rounded-2xl border transition-all duration-300 ${
                                isSelected
                                  ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500 shadow-sm'
                                  : 'bg-white border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div className={`p-2.5 rounded-xl shrink-0 mr-4 ${isSelected ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                <Icon size={20} />
                              </div>
                              <div className="flex-grow pr-4">
                                <h4 className="font-bold text-slate-800 text-sm">{addon.name}</h4>
                                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{addon.description}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-sm font-bold text-slate-800">{formatNpr(addon.price)}</div>
                              <div className="text-[10px] text-slate-400">{addon.type === 'per_person' ? '/ person' : '/ group'}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* STEP 4: CONTACT & PERSONAL INFO */}
                  {currentStep === 4 && (
                    <div className="space-y-4">
                      <h3 className="text-lg font-bold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)' }}>Your Contact Details</h3>

                      <div className="space-y-3.5">
                        <div>
                          <label className="base-form-label">Full Name</label>
                          <input
                            required
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleDataChange}
                            placeholder="e.g. John Doe"
                            className="base-form-input"
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="base-form-label">Email Address</label>
                            <input
                              required
                              type="email"
                              name="email"
                              value={formData.email}
                              onChange={handleDataChange}
                              placeholder="name@example.com"
                              className="base-form-input"
                            />
                          </div>
                          <div>
                            <label className="base-form-label">Phone Number</label>
                            <input
                              required
                              type="tel"
                              name="phone"
                              value={formData.phone}
                              onChange={handleDataChange}
                              placeholder="e.g. +977 980..."
                              className="base-form-input"
                            />
                          </div>
                        </div>

                        <div><label className="base-form-label">Country of residence (optional)</label><input maxLength="80" name="country" value={formData.country} onChange={handleDataChange} placeholder="e.g. Nepal" className="base-form-input" /></div>

                        <div>
                          <label className="base-form-label">Special Requirements / Message</label>
                          <textarea
                            name="message"
                            rows="3"
                            value={formData.message}
                            onChange={handleDataChange}
                            placeholder="Dietary requests, medical conditions, or any custom additions..."
                            className="base-form-input resize-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* STEP 5: REVIEW & PAY */}
                  {currentStep === 5 && (
                    <div className="space-y-4">
                      <h3 className="text-lg font-bold text-slate-800">Booking Summary & Payment</h3>

                      {/* Summary grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-100 text-sm">
                        <div className="space-y-2">
                          <h4 className="font-bold text-slate-700 uppercase text-xs tracking-wider">Trek Details</h4>
                          <p className="font-semibold text-slate-800 text-base">{selectedTrek.name}</p>
                          <p className="text-slate-500">📍 {selectedTrek.location}</p>
                          <p className="text-slate-500">🗓️ Starts: {formData.startDate}</p>
                          <p className="text-slate-500">👥 Travelers: {numTravelers} Pax</p>
                        </div>

                        <div className="space-y-2">
                          <h4 className="font-bold text-slate-700 uppercase text-xs tracking-wider">Add-ons Selected</h4>
                          <ul className="space-y-1 list-disc pl-4 text-slate-600">
                            {Object.keys(formData.addons).filter(k => formData.addons[k]).length === 0 ? (
                              <li className="text-slate-400 list-none pl-0 italic">None</li>
                            ) : (
                              addonOptions.filter(a => formData.addons[a.id]).map(a => (
                                <li key={a.id}>{a.name}</li>
                              ))
                            )}
                          </ul>
                          <h4 className="font-bold text-slate-700 uppercase text-xs tracking-wider mt-4">Contact Info</h4>
                          <p className="text-slate-800 font-medium">{formData.name}</p>
                          <p className="text-slate-500 text-xs">{formData.email}</p>
                        </div>
                      </div>

                      {/* Pricing summary */}
                      <div className="border border-slate-200 rounded-2xl p-5 space-y-2.5 bg-white">
                        <div className="flex justify-between text-slate-600 text-sm">
                          <span>Base Price ({numTravelers} x {formatNpr(basePricePerPerson)}):</span>
                          <span className="font-semibold text-slate-800">{formatNpr(baseTotal)}</span>
                        </div>

                        {automaticDiscounts.map((discount) => <div key={discount.label} className="flex justify-between text-green-700 text-xs font-semibold bg-green-50 p-2 rounded-lg"><span>{discount.label} ({discount.percent}%):</span><span>- {formatNpr(discount.amount)}</span></div>)}

                        {addonOptions.filter(a => formData.addons[a.id]).map(a => (
                          <div key={a.id} className="flex justify-between text-slate-600 text-sm">
                            <span>{a.name}:</span>
                            <span>
                              {formatNpr(a.type === 'per_person' ? a.price * numTravelers : a.price)}
                            </span>
                          </div>
                        ))}

                        <hr className="border-slate-100 my-1" />
                        <div className="flex gap-2">
                          <label className="sr-only" htmlFor="booking-promo-code">Promo code</label>
                          <input id="booking-promo-code" value={promoInput} onChange={(event) => { setPromoInput(event.target.value); setAppliedPromo(null); setPromoMessage(''); }} placeholder="Promo code" maxLength={40} className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                          <button type="button" onClick={handleApplyPromo} className="rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-900">Apply</button>
                        </div>
                        {promoMessage && <p role="status" className="text-xs text-slate-600">{promoMessage}</p>}
                        {promoDiscount > 0 && <div className="flex justify-between text-xs font-semibold text-green-700"><span>Promo discount</span><span>- {formatNpr(promoDiscount)}</span></div>}

                        <div className="flex justify-between text-slate-900 font-extrabold text-lg">
                          <span>Grand Total:</span>
                          <span className="text-emerald-700">{formatNpr(grandTotal)}</span>
                        </div>
                      </div>

                      <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950">
                        No payment is taken with this request. Our team will review your dates and availability first. If confirmed, we will email secure payment options for a 20% deposit, full payment, or remaining balance through the configured providers.
                      </div>
                      <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                        <input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-emerald-800" />
                        <span>I have read and agree to the <Link to="/terms" target="_blank" rel="noreferrer" className="font-semibold text-emerald-900 underline">Terms of Service</Link> and <Link to="/cancellation-policy" target="_blank" rel="noreferrer" className="font-semibold text-emerald-900 underline">Booking &amp; cancellation policy</Link>. <span className="text-rose-700">*</span></span>
                      </label>
                      <TurnstileWidget onVerify={setCaptchaToken} resetKey={captchaResetKey} />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Footer Navigation */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t px-3 py-3 sm:px-6 sm:py-4" style={{ backgroundColor: 'var(--color-parchment)', borderColor: 'color-mix(in srgb, var(--color-juniper) 15%, transparent)' }}>
              <button
                type="button"
                onClick={goToPrev}
                disabled={currentStep === 1 || isSubmitting}
                className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
                style={{ color: 'var(--color-juniper)' }}
              >
                <ChevronLeft size={16} /> Back
              </button>

              {currentStep < STEPS.length ? (
                <button
                  type="button"
                  onClick={goToNext}
                  className="base-form-btn min-h-11 !px-4 !py-2.5 sm:!px-5"
                >
                  Continue <ChevronRight size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting || !termsAccepted || (import.meta.env.PROD && !captchaToken)}
                  className="base-form-btn min-h-11 !px-3 !py-2.5 text-xs sm:min-w-[140px] sm:!px-6 sm:text-sm"
                >
                  {isSubmitting ? 'Processing Booking...' : 'Confirm & Request Booking'}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
