/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';

const emptyForm = {
  name: '', region: '', duration: '', difficulty: 'Moderate',
  price: '', maxGroupSize: '', status: 'active', description: '', image_url: '', max_altitude: '', featured: false
  ,route_geojson: '', waypoints: '', guide_contact: '', itinerary: ''
};

const Field = ({ label, children }) => (
  <div>
    <label className="base-form-label">{label}</label>
    {children}
  </div>
);

const inputClass = "base-form-input !px-3 !py-2.5 !text-sm";

export default function PackageFormModal({ open, initialData, onClose, onSave, saving = false, error = '' }) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    setForm(initialData ? { ...initialData, route_geojson: initialData.route_geojson ? JSON.stringify(initialData.route_geojson, null, 2) : '', waypoints: JSON.stringify(initialData.waypoints || [], null, 2), guide_contact: JSON.stringify(initialData.guide_contact || {}, null, 2), itinerary: JSON.stringify(initialData.itinerary || [], null, 2) } : emptyForm);
  }, [initialData, open]);

  if (!open) return null;

  const handleChange = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      onSave({ ...form, route_geojson: form.route_geojson ? JSON.parse(form.route_geojson) : null, waypoints: form.waypoints ? JSON.parse(form.waypoints) : [], guide_contact: form.guide_contact ? JSON.parse(form.guide_contact) : {}, itinerary: form.itinerary ? JSON.parse(form.itinerary) : [] });
    } catch { setForm((previous) => ({ ...previous, _jsonError: 'Route, waypoint, and guide details must be valid JSON.' })); }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.97 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl"
          style={{ backgroundColor: 'var(--color-parchment-deep)', border: '1px solid color-mix(in srgb, var(--color-juniper) 20%, transparent)' }}
        >
          <form onSubmit={handleSubmit}>
            {/* Header */}
            <div className="flex items-center justify-between px-6 sm:px-8 py-6 border-b" style={{ borderColor: 'color-mix(in srgb, var(--color-juniper) 15%, transparent)' }}>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)' }}>
                {initialData ? 'Edit Trek Package' : 'Add Trek Package'}
              </h2>
              <button type="button" onClick={onClose} disabled={saving} className="text-slate-400 hover:text-slate-700 transition-colors disabled:opacity-50">
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 sm:p-8 space-y-4">
              {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
              <Field label="Trek Name">
                <input required className={inputClass} value={form.name} onChange={handleChange('name')} placeholder="e.g. Everest Base Camp" />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Region">
                  <input required className={inputClass} value={form.region} onChange={handleChange('region')} placeholder="e.g. Khumbu" />
                </Field>
                <Field label="Duration">
                  <input required className={inputClass} value={form.duration} onChange={handleChange('duration')} placeholder="e.g. 14 Days" />
                </Field>
                <Field label="Maximum altitude (optional)">
                  <input className={inputClass} value={form.max_altitude || ''} onChange={handleChange('max_altitude')} placeholder="e.g. 5,364m" />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Difficulty">
                  <select className={inputClass} value={form.difficulty} onChange={handleChange('difficulty')}>
                    <option>Easy</option>
                    <option>Moderate</option>
                    <option>Strenuous</option>
                  </select>
                </Field>
                <Field label="Max Group Size">
                  <input required type="number" min="1" className={inputClass} value={form.maxGroupSize} onChange={handleChange('maxGroupSize')} placeholder="e.g. 12" />
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Price (NPR, per person)">
                  <input required type="number" min="0" className={inputClass} value={form.price} onChange={handleChange('price')} placeholder="e.g. 1600" />
                </Field>
                <Field label="Status">
                  <select className={inputClass} value={form.status} onChange={handleChange('status')}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </Field>
              </div>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-emerald-900/10 bg-white/60 px-4 py-3 text-sm font-semibold text-slate-700">
                <input type="checkbox" checked={Boolean(form.featured)} onChange={(event) => setForm((prev) => ({ ...prev, featured: event.target.checked }))} className="h-4 w-4 accent-emerald-800" />
                Show this trek in the homepage featured section
              </label>

              <Field label="Description">
                <textarea
                  rows={3}
                  className={inputClass}
                  value={form.description}
                  onChange={handleChange('description')}
                  placeholder="Short description of the trek..."
                />
              </Field>

              <Field label="Cover image URL (optional)">
                <input type="url" className={inputClass} value={form.image_url || ''} onChange={handleChange('image_url')} placeholder="https://example.com/trek-photo.jpg" />
              </Field>

              <p className="text-xs text-slate-600">Optional route data uses GeoJSON coordinates [longitude, latitude]. Waypoints use latitude/longitude fields.</p>
              {form._jsonError && <p role="alert" className="text-sm text-red-700">{form._jsonError}</p>}
              <Field label="Route GeoJSON"><textarea rows={4} className={inputClass} value={form.route_geojson || ''} onChange={(e) => setForm((old) => ({ ...old, route_geojson: e.target.value, _jsonError: '' }))} placeholder='{"type":"LineString","coordinates":[[85.3,27.9],[86.7,27.9]]}' /></Field>
              <Field label="Day-by-day itinerary JSON"><textarea rows={7} className={inputClass} value={form.itinerary || ''} onChange={(e) => setForm((old) => ({ ...old, itinerary: e.target.value, _jsonError: '' }))} placeholder='[{"day":1,"title":"Arrival","description":"Meet the guide","altitude_m":1400,"walking_hours":0,"accommodation":"Hotel","meals":["Dinner"]}]' /></Field>
              <Field label="Waypoints JSON"><textarea rows={4} className={inputClass} value={form.waypoints || ''} onChange={(e) => setForm((old) => ({ ...old, waypoints: e.target.value, _jsonError: '' }))} placeholder='[{"name":"Namche Bazaar","latitude":27.8069,"longitude":86.7142,"altitude_m":3440,"day":3}]' /></Field>
              <Field label="Guide contact JSON"><textarea rows={3} className={inputClass} value={form.guide_contact || ''} onChange={(e) => setForm((old) => ({ ...old, guide_contact: e.target.value, _jsonError: '' }))} placeholder='{"name":"Guide name","phone":"+977...","email":"guide@example.com"}' /></Field>
            </div>

            {/* Footer */}
            <div className="px-6 sm:px-8 py-5 rounded-b-2xl flex justify-end gap-3" style={{ backgroundColor: 'var(--color-parchment)' }}>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
                style={{ color: 'var(--color-ink)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="base-form-btn !py-2.5 !px-5 !text-sm"
              >
                {saving ? 'Saving…' : initialData ? 'Save Changes' : 'Add Package'}
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
