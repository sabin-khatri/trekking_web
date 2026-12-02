import { useEffect, useState } from 'react';
import { Bell, Check, KeyRound, LoaderCircle, Save, ShieldCheck, UserRound } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { changeAdminPassword, disableAdminTotp, enableAdminTotp, fetchAdminSettings, saveAdminProfile, startAdminTotp } from '../../services/adminSettings';
import { signOutAdmin } from '../../services/adminAuth';

const DEFAULT_NOTIFICATIONS = {
  newBooking: true,
  cancellation: true,
  paymentReceived: true,
  weeklyReport: false,
};

const notificationLabels = {
  newBooking: { title: 'New booking received', description: 'A booking request was submitted.' },
  cancellation: { title: 'Booking cancelled', description: 'A booking status changed to cancelled.' },
  paymentReceived: { title: 'Payment received', description: 'An online payment was verified.' },
  weeklyReport: { title: 'Weekly summary report', description: 'A summary email sent each Monday (UTC) when SMTP is configured.' },
};

function SectionCard({ icon: Icon, title, description, children, delay = 0 }) {
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay }} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-6 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Icon size={19} /></span>
        <div><h2 className="font-semibold text-slate-900">{title}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p></div>
      </div>
      {children}
    </motion.section>
  );
}

function Field({ label, value, onChange, type = 'text', autoComplete, placeholder, required = false }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">{label}</span>
      <input type={type} value={value} onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} required={required} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-800/10" />
    </label>
  );
}

function Notice({ notice, error }) {
  if (!notice && !error) return null;
  return <p role={error ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>{error || notice}</p>;
}

function Toggle({ checked, onChange, label, disabled = false }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} aria-disabled={disabled} disabled={disabled} onClick={onChange} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-emerald-700' : 'bg-slate-300'}`}>
      <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
  );
}

const submitButtonClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60';

export default function SettingsTab() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState({ name: '', email: '', notifications: DEFAULT_NOTIFICATIONS });
  const [profileState, setProfileState] = useState('loading');
  const [profileError, setProfileError] = useState('');
  const [profileNotice, setProfileNotice] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [password, setPassword] = useState({ current: '', next: '', confirm: '' });
  const [passwordError, setPasswordError] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFactorPassword, setTwoFactorPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorEnrollment, setTwoFactorEnrollment] = useState(null);
  const [twoFactorNotice, setTwoFactorNotice] = useState('');
  const [twoFactorError, setTwoFactorError] = useState('');
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAdminSettings().then((settings) => {
      if (active) {
        setProfile({ name: settings.name || '', email: settings.email || '', notifications: { ...DEFAULT_NOTIFICATIONS, ...settings.notifications } });
        setTwoFactorEnabled(Boolean(settings.two_factor_enabled));
        setProfileState('ready');
      }
    }).catch((error) => {
      if (active) {
        setProfileError(error.message || 'Could not load admin settings.');
        setProfileState('error');
      }
    });
    return () => { active = false; };
  }, []);

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setProfileError('');
    setProfileNotice('');
    setProfileSaving(true);
    try {
      const saved = await saveAdminProfile(profile);
      setProfile({ name: saved.name, email: saved.email, notifications: { ...DEFAULT_NOTIFICATIONS, ...saved.notifications } });
      setProfileNotice('Profile and notification preferences saved.');
    } catch (error) {
      setProfileError(error.message || 'Could not save settings.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSave = async (event) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordNotice('');
    if (password.next.length < 12) {
      setPasswordError('New password must contain at least 12 characters.');
      return;
    }
    if (password.next !== password.confirm) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setPasswordSaving(true);
    try {
      const result = await changeAdminPassword(password.current, password.next);
      setPassword({ current: '', next: '', confirm: '' });
      setPasswordNotice(result.message || 'Password changed successfully.');
      await signOutAdmin();
      navigate('/login', { replace: true });
    } catch (error) {
      setPasswordError(error.message || 'Could not change password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const toggleNotification = (key) => {
    setProfile((previous) => ({ ...previous, notifications: { ...previous.notifications, [key]: !previous.notifications[key] } }));
    setProfileNotice('');
  };

  const beginTwoFactor = async (event) => {
    event.preventDefault(); setTwoFactorError(''); setTwoFactorNotice(''); setTwoFactorBusy(true);
    try { setTwoFactorEnrollment(await startAdminTotp(twoFactorPassword)); setTwoFactorPassword(''); }
    catch (error) { setTwoFactorError(error.message || 'Could not start authenticator setup.'); }
    finally { setTwoFactorBusy(false); }
  };

  const confirmTwoFactor = async (event) => {
    event.preventDefault(); setTwoFactorError(''); setTwoFactorBusy(true);
    try { await enableAdminTotp(twoFactorCode); setTwoFactorEnabled(true); setTwoFactorEnrollment(null); setTwoFactorCode(''); setTwoFactorNotice('Two-factor authentication is enabled. Sign in again using an authenticator code.'); await signOutAdmin(); navigate('/login', { replace: true }); }
    catch (error) { setTwoFactorError(error.message || 'The code could not be verified.'); }
    finally { setTwoFactorBusy(false); }
  };

  const turnOffTwoFactor = async (event) => {
    event.preventDefault(); setTwoFactorError(''); setTwoFactorBusy(true);
    try { await disableAdminTotp(twoFactorPassword, twoFactorCode); setTwoFactorEnabled(false); setTwoFactorPassword(''); setTwoFactorCode(''); setTwoFactorNotice('Two-factor authentication is disabled. Sign in again to continue.'); await signOutAdmin(); navigate('/login', { replace: true }); }
    catch (error) { setTwoFactorError(error.message || 'Could not disable two-factor authentication.'); }
    finally { setTwoFactorBusy(false); }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      {profileState === 'loading' && <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" />Loading saved settings…</div>}
      {profileState === 'error' && <div className="space-y-4"><Notice error={profileError} /><button type="button" onClick={() => window.location.reload()} className="text-sm font-semibold text-emerald-900 underline">Reload admin settings</button></div>}

      {profileState === 'ready' && <>
        <SectionCard icon={ShieldCheck} title="Two-factor authentication" description="Require an authenticator app code when signing in to the admin account.">
          <p className="mb-4 text-sm text-slate-700">Status: <strong>{twoFactorEnabled ? 'Enabled' : 'Not enabled'}</strong></p>
          {twoFactorEnrollment ? <form onSubmit={confirmTwoFactor} className="space-y-4">
            <img src={twoFactorEnrollment.qr_code} alt="Authenticator setup QR code" className="h-48 w-48 rounded-xl border border-slate-200 bg-white p-2" />
            <p className="max-w-xl text-xs text-slate-600">Scan this QR code in your authenticator app. If scanning is unavailable, enter this key manually: <code className="break-all font-semibold">{twoFactorEnrollment.secret}</code></p>
            <Field label="6-digit authenticator code" value={twoFactorCode} onChange={(event) => setTwoFactorCode(event.target.value.replace(/\D/g, '').slice(0, 6))} autoComplete="one-time-code" required />
            <div className="flex flex-wrap gap-3"><button className={submitButtonClass} disabled={twoFactorBusy || twoFactorCode.length !== 6}>{twoFactorBusy ? 'Verifying…' : 'Enable two-factor authentication'}</button><button type="button" onClick={() => setTwoFactorEnrollment(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">Cancel</button></div>
          </form> : twoFactorEnabled ? <form onSubmit={turnOffTwoFactor} className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password" type="password" value={twoFactorPassword} onChange={(event) => setTwoFactorPassword(event.target.value)} autoComplete="current-password" required />
            <Field label="Authenticator code" value={twoFactorCode} onChange={(event) => setTwoFactorCode(event.target.value.replace(/\D/g, '').slice(0, 6))} autoComplete="one-time-code" required />
            <div className="sm:col-span-2"><button className={submitButtonClass} disabled={twoFactorBusy}>{twoFactorBusy ? 'Updating…' : 'Disable two-factor authentication'}</button></div>
          </form> : <form onSubmit={beginTwoFactor} className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="w-full sm:max-w-sm"><Field label="Confirm current password" type="password" value={twoFactorPassword} onChange={(event) => setTwoFactorPassword(event.target.value)} autoComplete="current-password" required /></div>
            <button className={submitButtonClass} disabled={twoFactorBusy}>{twoFactorBusy ? 'Preparing…' : 'Set up authenticator'}</button>
          </form>}
          <div className="mt-4"><Notice notice={twoFactorNotice} error={twoFactorError} /></div>
        </SectionCard>
        <form onSubmit={handleProfileSave} className="space-y-5">
          <SectionCard icon={UserRound} title="Admin profile" description="Update the name and email used for your admin account.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" value={profile.name} onChange={(event) => { setProfile((previous) => ({ ...previous, name: event.target.value })); setProfileNotice(''); }} autoComplete="name" required />
              <Field label="Admin email" type="email" value={profile.email} onChange={(event) => { setProfile((previous) => ({ ...previous, email: event.target.value })); setProfileNotice(''); }} autoComplete="email" required />
            </div>
          </SectionCard>

          <SectionCard icon={Bell} title="Notification preferences" description="Preferences are saved to your admin account. Email notifications still require SMTP to be configured." delay={0.05}>
            <div className="divide-y divide-slate-100">
              {Object.entries(notificationLabels).map(([key, item]) => (
                <div key={key} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                  <div><p className="text-sm font-medium text-slate-800">{item.title}</p><p className="mt-0.5 text-xs text-slate-500">{item.description}</p></div>
                  <Toggle checked={profile.notifications[key]} onChange={() => toggleNotification(key)} label={item.title} />
                </div>
              ))}
            </div>
          </SectionCard>
          <Notice notice={profileNotice} error={profileError} />
          <div className="flex justify-end"><button type="submit" disabled={profileSaving} className={submitButtonClass}>{profileSaving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}{profileSaving ? 'Saving…' : 'Save profile settings'}</button></div>
        </form>

        <form onSubmit={handlePasswordSave} className="space-y-5">
          <SectionCard icon={KeyRound} title="Change password" description="Confirm your current password. New passwords must be at least 12 characters." delay={0.1}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Current password" type="password" value={password.current} onChange={(event) => setPassword((previous) => ({ ...previous, current: event.target.value }))} autoComplete="current-password" required />
              <div className="hidden sm:block" />
              <Field label="New password" type="password" value={password.next} onChange={(event) => setPassword((previous) => ({ ...previous, next: event.target.value }))} autoComplete="new-password" required />
              <Field label="Confirm new password" type="password" value={password.confirm} onChange={(event) => setPassword((previous) => ({ ...previous, confirm: event.target.value }))} autoComplete="new-password" required />
            </div>
            <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-700" />Changing your password ends all admin sessions. Sign in again with the new password.</p>
          </SectionCard>
          <Notice notice={passwordNotice} error={passwordError} />
          <div className="flex justify-end"><button type="submit" disabled={passwordSaving} className={submitButtonClass}>{passwordSaving ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />}{passwordSaving ? 'Updating…' : 'Update password'}</button></div>
        </form>
      </>}
    </div>
  );
}
