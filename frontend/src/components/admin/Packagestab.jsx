import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Plus, Pencil, Trash2, MapPin, Clock, Users, Mountain } from 'lucide-react';
import PackageFormModal from './Packageformmodal';
import { createAdminPackage, deleteAdminPackage, fetchAdminPackages, updateAdminPackage } from '../../services/adminPackages';

export default function PackagesTab() {
  const [packages, setPackages] = useState([]);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState(null);

  const loadPackages = useCallback(async () => {
    setState('loading');
    setError('');
    try {
      setPackages(await fetchAdminPackages());
      setState('ready');
    } catch (loadError) {
      setError(loadError.message || 'Could not load trek packages.');
      setState('error');
    }
  }, []);

  useEffect(() => { loadPackages(); }, [loadPackages]);

  const openAddForm = () => {
    setFormError('');
    setEditingPackage(null);
    setFormOpen(true);
  };

  const openEditForm = (pkg) => {
    setFormError('');
    setEditingPackage(pkg);
    setFormOpen(true);
  };

  const handleDelete = async (pkg) => {
    if (!window.confirm(`Delete ${pkg.name}? This removes it from the package manager.`)) return;
    setError('');
    try {
      await deleteAdminPackage(pkg.id);
      setPackages((prev) => prev.filter((item) => item.id !== pkg.id));
    } catch (deleteError) {
      setError(deleteError.message || 'Could not delete this package.');
    }
  };

  const handleSave = async (form) => {
    setSaving(true);
    setError('');
    try {
      const saved = editingPackage
        ? await updateAdminPackage(editingPackage.id, form)
        : await createAdminPackage(form);
      setPackages((prev) => editingPackage
        ? prev.map((item) => item.id === saved.id ? saved : item)
        : [saved, ...prev]);
      setFormOpen(false);
      setEditingPackage(null);
    } catch (saveError) {
      setFormError(saveError.message || 'Could not save this package.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6">
      {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button onClick={loadPackages} className="font-semibold underline">Retry</button></div>}
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-slate-500">{packages.length} trek packages</p>
        <button
          onClick={openAddForm}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors"
        >
          <Plus size={16} />
          Add Package
        </button>
      </div>

      {state === 'loading' && <div className="py-16 text-center text-sm text-slate-500">Loading packages…</div>}
      {state === 'ready' && <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {packages.map((pkg) => (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            key={pkg.id}
            className="border border-slate-100 rounded-2xl overflow-hidden hover:shadow-md transition-shadow"
          >
            {pkg.image_url && <img src={pkg.image_url} alt="" loading="lazy" className="h-36 w-full object-cover" />}
            <div className="p-5">
              <div className="flex items-start justify-between mb-3">
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  pkg.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                }`}>
                  {pkg.status === 'active' ? 'Active' : 'Inactive'}
                </span>
                <div className="flex items-center gap-1">
                  {pkg.featured && <span className="mr-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">Featured</span>}
                  <button
                    onClick={() => openEditForm(pkg)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                  >
                    <Pencil size={14} />
                  </button>
                    <button
                    onClick={() => handleDelete(pkg)}
                      aria-label={`Archive ${pkg.name} from customer pages`}
                      title="Archive from customer pages"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <h3 className="text-base font-bold text-slate-800 mb-1">{pkg.name}</h3>
              <p className="text-xs text-slate-500 mb-4 line-clamp-2">{pkg.description}</p>

              <div className="grid grid-cols-2 gap-y-2.5 gap-x-3 mb-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <MapPin size={13} className="text-slate-400" /> {pkg.region}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Clock size={13} className="text-slate-400" /> {pkg.duration}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Mountain size={13} className="text-slate-400" /> {pkg.difficulty}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Users size={13} className="text-slate-400" /> Max {pkg.maxGroupSize}
                </div>
              </div>

              <div className="flex items-baseline justify-between pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-400">From</span>
                <span className="text-lg font-bold text-slate-800">Rs. {Number(pkg.price).toLocaleString()}</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>}

      {state === 'ready' && packages.length === 0 && (
        <div className="text-center py-16 text-slate-500 text-sm">
          No trek packages yet. Click "Add Package" to create one.
        </div>
      )}

      <PackageFormModal
        open={formOpen}
        initialData={editingPackage}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
        saving={saving}
        error={formError}
      />
    </div>
  );
}
