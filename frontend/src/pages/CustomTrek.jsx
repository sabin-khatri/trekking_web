import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SEO from '../components/common/SEO';
import TurnstileWidget from '../components/common/TurnstileWidget';
import { apiRequest } from '../services/api';

export default function CustomTrek() {
  const [form, setForm] = useState({ region: '', days: 10, difficulty: 'Moderate', budget: '', travelers: 2, month: 10, customer_name: '', customer_email: '', notes: '' });
  const [captcha, setCaptcha] = useState('');
  const [resetKey, setResetKey] = useState(0);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const update = (event) => setForm((previous) => ({ ...previous, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault(); setLoading(true); setError(''); setMessage('');
    try {
      const result = await apiRequest('/custom-trek', { method: 'POST', body: JSON.stringify({ ...form, days: Number(form.days), budget: Number(form.budget), travelers: Number(form.travelers), month: Number(form.month), captcha_token: captcha }) });
      setMessage(result.message);
      setForm({ region: '', days: 10, difficulty: 'Moderate', budget: '', travelers: 2, month: 10, customer_name: '', customer_email: '', notes: '' });
      setCaptcha(''); setResetKey((value) => value + 1);
    } catch (requestError) { setError(requestError.message); setCaptcha(''); setResetKey((value) => value + 1); }
    finally { setLoading(false); }
  };
  return <><SEO title="Build a custom Nepal trek" description="Request a tailored Nepal trekking itinerary and quote from Apex Himalaya Treks." /><section className="mx-auto w-full max-w-3xl px-4 pb-16 pt-32 sm:px-6">
    <p className="text-xs font-bold uppercase tracking-[.2em] text-emerald-800">Made for your journey</p><h1 className="mt-3 font-display text-4xl font-semibold text-slate-900 sm:text-5xl">Build a custom trek</h1><p className="mt-4 text-slate-600">Tell us your route, pace, and budget. Our team will prepare a priced itinerary and reply by email. No booking or payment is created by this request.</p>
    <form onSubmit={submit} className="mt-8 grid gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-8">
      <label className="text-sm font-semibold text-slate-700">Region or route<input required name="region" maxLength={120} value={form.region} onChange={update} placeholder="e.g. Manaslu Circuit" className="base-form-input mt-2" /></label>
      <label className="text-sm font-semibold text-slate-700">Trip length (days)<input required type="number" min="1" max="60" name="days" value={form.days} onChange={update} className="base-form-input mt-2" /></label>
      <label className="text-sm font-semibold text-slate-700">Difficulty<select name="difficulty" value={form.difficulty} onChange={update} className="base-form-input mt-2"><option>Easy</option><option>Moderate</option><option>Strenuous</option></select></label>
      <label className="text-sm font-semibold text-slate-700">Budget per person (NPR)<input required type="number" min="1" step="1" name="budget" value={form.budget} onChange={update} className="base-form-input mt-2" /></label>
      <label className="text-sm font-semibold text-slate-700">Travelers<input required type="number" min="1" max="20" name="travelers" value={form.travelers} onChange={update} className="base-form-input mt-2" /></label>
      <label className="text-sm font-semibold text-slate-700">Preferred month<select name="month" value={form.month} onChange={update} className="base-form-input mt-2">{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Date(2025, index, 1).toLocaleString('en', { month: 'long' })}</option>)}</select></label>
      <label className="text-sm font-semibold text-slate-700">Your name<input required name="customer_name" minLength="2" maxLength="160" value={form.customer_name} onChange={update} className="base-form-input mt-2" /></label>
      <label className="text-sm font-semibold text-slate-700">Email address<input required type="email" name="customer_email" maxLength="320" value={form.customer_email} onChange={update} className="base-form-input mt-2" /></label>
      <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Notes for our team<textarea name="notes" maxLength="2000" rows="4" value={form.notes} onChange={update} className="base-form-input mt-2" placeholder="Interests, accessibility needs, or special requests" /></label>
      <div className="sm:col-span-2"><TurnstileWidget onVerify={setCaptcha} resetKey={resetKey} /></div>
      {error && <p role="alert" className="sm:col-span-2 text-sm text-red-700">{error}</p>}{message && <p role="status" className="sm:col-span-2 text-sm text-emerald-800">{message}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2"><button disabled={loading} className="rounded-xl bg-emerald-900 px-5 py-3 font-semibold text-white disabled:opacity-60">{loading ? 'Sending request…' : 'Request my itinerary'}</button><button type="button" onClick={() => navigate('/planner')} className="rounded-xl border border-slate-200 px-5 py-3 font-semibold text-slate-700">Explore the trek planner</button></div>
    </form>
  </section></>;
}
