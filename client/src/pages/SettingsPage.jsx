import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Bell,
  Lock,
  Trash2,
  Save,
  AlertTriangle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function SettingsPage() {
  const { user, profile, setProfile, updatePassword, signOut } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [inApp, setInApp] = useState(true);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [pushAlerts, setPushAlerts] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordErr, setPasswordErr] = useState('');

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || user?.user_metadata?.full_name || '');
    setInApp(profile?.in_app_notifications ?? true);
    setEmailAlerts(profile?.email_notifications ?? true);
    setPushAlerts(profile?.push_notifications ?? false);
  }, [profile, user]);

  const handleSaveProfileAndPrefs = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');

    let nextPush = pushAlerts;
    if (nextPush) {
      if (!('Notification' in window)) {
        setProfileErr('Browser Push Notifications are not supported in this browser.');
        return;
      }
      if (window.Notification.permission !== 'granted') {
        const perm = await window.Notification.requestPermission();
        if (perm !== 'granted') {
          nextPush = false;
          setPushAlerts(false);
          setProfileErr('Browser notification permission was denied. Enable notifications in your browser site settings.');
        }
      }
    }

    setSavingProfile(true);
    try {
      const res = await api.put('/api/preferences', {
        full_name: fullName.trim(),
        in_app_notifications: inApp,
        email_notifications: emailAlerts,
        push_notifications: nextPush,
      });
      setProfile(res.data);
      setProfileMsg('Profile and notification settings saved.');
    } catch (err) {
      setProfileErr(err.message || 'Failed to save settings.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMsg('');
    setPasswordErr('');

    if (newPassword.length < 6) {
      setPasswordErr('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordErr('Passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg('Password updated successfully.');
    } catch (err) {
      setPasswordErr(err.message || 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return;
    setDeletingAccount(true);
    try {
      await api.delete('/api/preferences/account');
      await signOut();
      navigate('/', { replace: true });
    } catch (err) {
      setProfileErr(err.message || 'Failed to delete account.');
      setDeletingAccount(false);
      setShowDeleteModal(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Account Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your profile, notification preferences, security, and account lifecycle.
        </p>
      </div>

      {/* Profile & Notification Preferences */}
      <form
        onSubmit={handleSaveProfileAndPrefs}
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-6"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <User className="h-5 w-5 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">Profile &amp; Channels</h2>
        </div>

        {profileErr && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {profileErr}
          </div>
        )}
        {profileMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {profileMsg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Bell className="h-4 w-4 text-emerald-600" />
            Reminder Channels
          </div>

          {[
            {
              label: 'In-App Notifications',
              desc: 'Show 14-day, 7-day, and expiry alerts inside the dashboard',
              value: inApp,
              setter: setInApp,
            },
            {
              label: 'Free-Tier Email Alerts',
              desc: 'Send HTML reminder emails via configured SMTP',
              value: emailAlerts,
              setter: setEmailAlerts,
            },
            {
              label: 'Browser Push Notifications',
              desc: 'Display native desktop notifications via Web Notifications API',
              value: pushAlerts,
              setter: setPushAlerts,
            },
          ].map((ch) => (
            <label
              key={ch.label}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 cursor-pointer"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{ch.label}</p>
                <p className="text-xs text-slate-500">{ch.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={ch.value}
                onChange={(e) => ch.setter(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </label>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
          >
            {savingProfile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Changes
          </button>
        </div>
      </form>

      {/* Security / Password Reset */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <Lock className="h-5 w-5 text-slate-700" />
          <h2 className="text-base font-bold text-slate-900">Update Password</h2>
        </div>

        {passwordErr && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {passwordErr}
          </div>
        )}
        {passwordMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {passwordMsg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              New Password
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6 space-y-3">
        <div className="flex items-center gap-2 text-rose-800 font-bold text-base">
          <Trash2 className="h-5 w-5" />
          Danger Zone — Delete Account
        </div>
        <p className="text-xs text-rose-700 leading-relaxed">
          Permanently delete your ExpireX account, all tracked items, notifications, and stored
          documents from Supabase. This action cannot be undone.
        </p>
        <div>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Delete My Account
          </button>
        </div>
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Confirm Account Deletion</h3>
                <p className="text-xs text-slate-500">
                  Type <strong>DELETE</strong> below to permanently erase your account.
                </p>
              </div>
            </div>

            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-rose-500"
            />

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteConfirmText('');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText !== 'DELETE' || deletingAccount}
                onClick={handleDeleteAccount}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deletingAccount ? 'Deleting...' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
