import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Mail,
  BellRing,
  Play,
  CheckCheck,
  Check,
  AlertTriangle,
  XCircle,
  Clock,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function NotificationsPage() {
  const { profile, setProfile } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'

  const [prefs, setPrefs] = useState({
    in_app_notifications: true,
    email_notifications: true,
    push_notifications: false,
  });
  const [savingPref, setSavingPref] = useState('');
  const [runningCheck, setRunningCheck] = useState(false);
  const [checkSummary, setCheckSummary] = useState(null);
  const [error, setError] = useState('');
  const [browserPermission, setBrowserPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

  const loadNotifications = async () => {
    try {
      const res = await api.get('/api/notifications');
      setNotifications(res.data || []);
      window.dispatchEvent(new Event('expirex:notifications-updated'));
    } catch (err) {
      setError(err.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    if (profile) {
      setPrefs({
        in_app_notifications: Boolean(profile.in_app_notifications),
        email_notifications: Boolean(profile.email_notifications),
        push_notifications: Boolean(profile.push_notifications),
      });
    }
  }, [profile]);

  const handleTogglePref = async (key) => {
    setError('');
    let nextVal = !prefs[key];

    if (key === 'push_notifications' && nextVal) {
      if (!('Notification' in window)) {
        setError('Browser Push Notifications are not supported in this browser.');
        return;
      }
      const perm = await window.Notification.requestPermission();
      setBrowserPermission(perm);
      if (perm !== 'granted') {
        setError('Browser notification permission was not granted.');
        return;
      }
    }

    setSavingPref(key);
    const optimistic = { ...prefs, [key]: nextVal };
    setPrefs(optimistic);

    try {
      const res = await api.put('/api/preferences', { [key]: nextVal });
      setProfile(res.data);

      if (key === 'push_notifications' && nextVal && window.Notification.permission === 'granted') {
        new window.Notification('ExpireX Browser Alerts Enabled', {
          body: 'You will now receive browser alerts for upcoming expiries and warranties.',
        });
      }
    } catch (err) {
      setPrefs(prefs);
      setError(err.message || 'Failed to update notification preference.');
    } finally {
      setSavingPref('');
    }
  };

  const handleRunReminderCheck = async () => {
    setRunningCheck(true);
    setError('');
    setCheckSummary(null);
    try {
      const res = await api.post('/api/reminders/trigger-test');
      const summary = res.data;
      setCheckSummary(summary);
      await loadNotifications();

      if (
        prefs.push_notifications &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        if (summary?.createdAlerts?.length > 0) {
          const firstAlert = summary.createdAlerts[0];
          new window.Notification(firstAlert.title, {
            body:
              summary.createdAlerts.length > 1
                ? `${firstAlert.message} (+${summary.createdAlerts.length - 1} more)`
                : firstAlert.message,
          });
        } else if (summary?.expiringItemsCount > 0 && summary?.sampleExpiringItem) {
          new window.Notification(summary.sampleExpiringItem.title, {
            body: summary.sampleExpiringItem.message,
          });
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to run reminder check.');
    } finally {
      setRunningCheck(false);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/api/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      window.dispatchEvent(new Event('expirex:notifications-updated'));
    } catch (err) {
      setError(err.message || 'Failed to mark notification as read.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/api/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      window.dispatchEvent(new Event('expirex:notifications-updated'));
    } catch (err) {
      setError(err.message || 'Failed to mark all as read.');
    }
  };

  const filtered =
    filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  const getTypeMeta = (type) => {
    if (type === 'expired') {
      return {
        label: 'Expired / Ended',
        badge: 'bg-rose-50 text-rose-700 border-rose-200',
        icon: XCircle,
        iconColor: 'text-rose-600 bg-rose-50',
      };
    }
    if (type === '7_day_warning') {
      return {
        label: '7-Day Warning',
        badge: 'bg-amber-50 text-amber-700 border-amber-200',
        icon: AlertTriangle,
        iconColor: 'text-amber-600 bg-amber-50',
      };
    }
    return {
      label: '14-Day Reminder',
      badge: 'bg-sky-50 text-sky-700 border-sky-200',
      icon: Clock,
      iconColor: 'text-sky-600 bg-sky-50',
    };
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Notifications &amp; Reminders
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor 14-day, 7-day, and expiry alerts and configure your delivery channels.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunReminderCheck}
          disabled={runningCheck}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
        >
          {runningCheck ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking items...
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Run Reminder Check Now
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {checkSummary && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-bold">Reminder Check Complete</p>
          <p className="mt-1 text-xs text-emerald-800">
            Scanned <strong>{checkSummary.scannedItems}</strong> item(s) • Found{' '}
            <strong>{checkSummary.expiringItemsCount ?? 0}</strong> expiring/expired item(s) •
            Created <strong>{checkSummary.alertsCreated}</strong> new in-app alert(s) • Sent{' '}
            <strong>{checkSummary.emailsSent}</strong> email(s)
            {checkSummary.emailsSkipped > 0
              ? ` (${checkSummary.emailsSkipped} skipped — SMTP not configured)`
              : ''}{' '}
            • Skipped <strong>{checkSummary.skippedDuplicates}</strong> duplicate milestone(s).
          </p>
        </div>
      )}

      {/* Channel Preferences */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            key: 'in_app_notifications',
            title: 'In-App Notifications',
            desc: 'Show alerts inside your ExpireX dashboard',
            icon: Bell,
          },
          {
            key: 'email_notifications',
            title: 'Free-Tier Email Alerts',
            desc: 'Receive HTML alerts via SMTP / Gmail',
            icon: Mail,
          },
          {
            key: 'push_notifications',
            title: 'Browser Push Notifications',
            desc: `Web Notifications API (${browserPermission})`,
            icon: BellRing,
          },
        ].map((item) => {
          const Icon = item.icon;
          const enabled = prefs[item.key];
          return (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="truncate text-xs text-slate-500">{item.desc}</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                disabled={savingPref === item.key}
                onClick={() => handleTogglePref(item.key)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  enabled ? 'bg-emerald-600' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>

      {/* Alert Center */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === 'unread'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Unread ({notifications.filter((n) => !n.is_read).length})
            </button>
          </div>

          {notifications.some((n) => !n.is_read) && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              <CheckCheck className="h-4 w-4" />
              Mark all as read
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading alerts...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-base font-bold text-slate-900">No alerts to show</h3>
            <p className="mt-1 text-xs text-slate-500">
              Click &ldquo;Run Reminder Check Now&rdquo; above to scan your items for upcoming
              14-day, 7-day, or expired milestones.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((notif) => {
              const meta = getTypeMeta(notif.type);
              const Icon = meta.icon;
              return (
                <div
                  key={notif.id}
                  className={`flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between transition ${
                    notif.is_read ? 'bg-white' : 'bg-emerald-50/30'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.iconColor}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        {!notif.is_read && (
                          <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        )}
                        <span className="text-xs text-slate-400">
                          {new Date(notif.created_at).toLocaleString()}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-bold text-slate-900">{notif.title}</h3>
                      <p className="mt-0.5 text-sm text-slate-600">{notif.message}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 sm:ml-4">
                    {notif.item_id && (
                      <Link
                        to={`/items/${notif.item_id}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View Item
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                    {!notif.is_read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(notif.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Mark Read
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
