import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Package,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  ScanLine,
  Play,
  Search,
  Trash2,
  Eye,
  Download,
  X,
  Loader2,
  UserCog,
  LayoutGrid,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { downloadStorageFile } from '../lib/supabase';
import { CategoryIcon } from '../components/CategoryIcon';
import StoragePreview from '../components/StoragePreview';
import { CATEGORY_META, formatDate, getItemStatus } from '../utils/dateStatus';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'users', label: 'Manage Users', icon: Users },
  { id: 'items', label: 'All Records', icon: Package },
];

export default function AdminDashboardPage() {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [itemSearch, setItemSearch] = useState('');
  const [itemCategoryFilter, setItemCategoryFilter] = useState('all');

  // Actions
  const [runningGlobalCheck, setRunningGlobalCheck] = useState(false);
  const [reminderResult, setReminderResult] = useState(null);
  const [updatingRoleId, setUpdatingRoleId] = useState('');

  // Modals
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [previewItem, setPreviewItem] = useState(null);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, usersRes, itemsRes] = await Promise.all([
        api.get('/api/admin/stats'),
        api.get('/api/admin/users'),
        api.get('/api/admin/items'),
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data || []);
      setItems(itemsRes.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load admin portal data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userRoleFilter]);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (itemCategoryFilter !== 'all' && item.category !== itemCategoryFilter) return false;
      if (!q) return true;
      const haystack = [
        item.name,
        item.brand_or_manufacturer,
        item.batch_or_model_number,
        item.serial_number,
        item.owner_name,
        item.owner_email,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, itemSearch, itemCategoryFilter]);

  const handleGlobalReminderCheck = async () => {
    setRunningGlobalCheck(true);
    setError('');
    setReminderResult(null);
    try {
      const res = await api.post('/api/admin/trigger-reminders');
      setReminderResult(res.data);
      window.dispatchEvent(new Event('expirex:notifications-updated'));
    } catch (err) {
      setError(err.message || 'Failed to trigger global reminder check.');
    } finally {
      setRunningGlobalCheck(false);
    }
  };

  const handleToggleUserRole = async (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    setUpdatingRoleId(targetUser.id);
    setError('');
    try {
      const res = await api.patch(`/api/admin/users/${targetUser.id}/role`, {
        role: nextRole,
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: res.data.role } : u))
      );
    } catch (err) {
      setError(err.message || 'Failed to update user role.');
    } finally {
      setUpdatingRoleId('');
    }
  };

  const handleDeleteUser = async () => {
    if (!confirmDeleteUser) return;
    setDeleting(true);
    setError('');
    try {
      await api.delete(`/api/admin/users/${confirmDeleteUser.id}`);
      setUsers((prev) => prev.filter((u) => u.id !== confirmDeleteUser.id));
      setItems((prev) => prev.filter((i) => i.user_id !== confirmDeleteUser.id));
      setConfirmDeleteUser(null);
      const statsRes = await api.get('/api/admin/stats');
      setStats(statsRes.data);
    } catch (err) {
      setError(err.message || 'Failed to delete user.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!confirmDeleteItem) return;
    setDeleting(true);
    setError('');
    try {
      await api.delete(`/api/admin/items/${confirmDeleteItem.id}`);
      setItems((prev) => prev.filter((i) => i.id !== confirmDeleteItem.id));
      setConfirmDeleteItem(null);
      const [statsRes, usersRes] = await Promise.all([
        api.get('/api/admin/stats'),
        api.get('/api/admin/users'),
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data || []);
    } catch (err) {
      setError(err.message || 'Failed to delete item.');
    } finally {
      setDeleting(false);
    }
  };

  const kpiCards = [
    {
      label: 'Total Registered Users',
      value: stats?.totalUsers ?? 0,
      icon: Users,
      accent: 'bg-slate-100 text-slate-700',
    },
    {
      label: 'Total Tracked Items',
      value: stats?.totalItems ?? 0,
      icon: Package,
      accent: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Items Expiring Soon',
      value: stats?.expiringSoon ?? 0,
      icon: AlertTriangle,
      accent: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Expired Items',
      value: stats?.expiredItems ?? 0,
      icon: XCircle,
      accent: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Active Warranties',
      value: stats?.activeWarranties ?? 0,
      icon: ShieldCheck,
      accent: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'OCR Scans Processed',
      value: stats?.ocrScansProcessed ?? 0,
      icon: ScanLine,
      accent: 'bg-violet-50 text-violet-600',
    },
  ];

  const totalCatCount = Math.max(
    1,
    (stats?.categoryBreakdown?.grocery || 0) +
      (stats?.categoryBreakdown?.medicine || 0) +
      (stats?.categoryBreakdown?.electronics || 0)
  );

  const categoryRows = [
    {
      key: 'grocery',
      label: 'Groceries',
      count: stats?.categoryBreakdown?.grocery || 0,
      barClass: 'bg-emerald-500',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      key: 'medicine',
      label: 'Medicines',
      count: stats?.categoryBreakdown?.medicine || 0,
      barClass: 'bg-violet-500',
      badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    },
    {
      key: 'electronics',
      label: 'Electronics',
      count: stats?.categoryBreakdown?.electronics || 0,
      barClass: 'bg-sky-500',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-white mb-2">
            <ShieldAlert className="h-3 w-3 text-emerald-400" />
            Administrator Portal
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            ExpireX Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor platform metrics, manage user roles, review uploaded records, and run global
            reminder checks.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGlobalReminderCheck}
          disabled={runningGlobalCheck}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
        >
          {runningGlobalCheck ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Running Global Check...
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Run Global Reminder Check
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {reminderResult && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-bold">Global Reminder Check Completed</p>
          <p className="mt-1 text-xs text-emerald-800">
            Scanned <strong>{reminderResult.scannedItems}</strong> items across all users •
            Dispatched <strong>{reminderResult.alertsCreated}</strong> in-app notification(s) •
            Sent <strong>{reminderResult.emailsSent}</strong> email alert(s) • Skipped{' '}
            <strong>{reminderResult.skippedDuplicates}</strong> duplicate milestone(s).
          </p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
              {tab.id === 'users' && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] ${
                    active ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {users.length}
                </span>
              )}
              {tab.id === 'items' && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] ${
                    active ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {items.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl bg-white border border-slate-200"
            />
          ))}
        </div>
      ) : activeTab === 'overview' ? (
        <div className="space-y-6">
          {/* KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {card.label}
                    </span>
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                  </div>
                  <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                    {card.value}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Category Breakdown */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Platform Category Breakdown</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution of tracked items across Groceries, Medicines, and Electronics
            </p>

            <div className="mt-5 space-y-4">
              {categoryRows.map((row) => {
                const pct = stats?.totalItems
                  ? Math.round((row.count / totalCatCount) * 100)
                  : 0;
                return (
                  <div key={row.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 ${row.badgeClass}`}
                      >
                        {row.label}
                      </span>
                      <span className="text-slate-700">
                        {row.count} item{row.count === 1 ? '' : 's'} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${row.barClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : activeTab === 'users' ? (
        <div className="space-y-4">
          {/* Users Filter Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:bg-white"
              />
            </div>
            <div className="flex gap-1.5">
              {['all', 'user', 'admin'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setUserRoleFilter(r)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                    userRoleFilter === r
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {r === 'all' ? 'All Roles' : r}
                </button>
              ))}
            </div>
          </div>

          {/* Users Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Joined</th>
                    <th className="px-5 py-3.5">Items</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                        No users match your search.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelf = u.id === currentUser?.id;
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {u.full_name || 'Unnamed User'}{' '}
                              {isSelf && (
                                <span className="ml-1 text-[11px] font-semibold text-emerald-600">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                                u.role === 'admin'
                                  ? 'border-slate-900 bg-slate-900 text-white'
                                  : 'border-slate-200 bg-slate-100 text-slate-700'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-600">
                            {formatDate(u.created_at?.slice(0, 10))}
                          </td>
                          <td className="px-5 py-4 text-xs font-bold text-slate-800">
                            {u.total_items_count}
                          </td>
                          <td className="px-5 py-4 text-right space-x-2">
                            <button
                              type="button"
                              disabled={isSelf || updatingRoleId === u.id}
                              onClick={() => handleToggleUserRole(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                            >
                              <UserCog className="h-3.5 w-3.5" />
                              {u.role === 'admin' ? 'Set User' : 'Make Admin'}
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setConfirmDeleteUser(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Items Filter Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Search items by name, brand, or owner email..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:bg-white"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'grocery', 'medicine', 'electronics'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setItemCategoryFilter(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                    itemCategoryFilter === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'all' ? 'All Categories' : cat}
                </button>
              ))}
            </div>
          </div>

          {/* All Records Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Item</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Owner</th>
                    <th className="px-5 py-3.5">Target Date</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                        No records match your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => {
                      const status = getItemStatus(item);
                      const catMeta = CATEGORY_META[item.category] || CATEGORY_META.grocery;
                      const docSource = item.document_url || item.image_url;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <CategoryIcon category={item.category} size="sm" />
                              <div>
                                <p className="font-semibold text-slate-900">{item.name}</p>
                                {item.brand_or_manufacturer && (
                                  <p className="text-xs text-slate-500">
                                    {item.brand_or_manufacturer}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${catMeta.pillClass}`}
                            >
                              {catMeta.label}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-xs font-semibold text-slate-800">
                              {item.owner_name}
                            </p>
                            <p className="text-xs text-slate-500">{item.owner_email}</p>
                          </td>
                          <td className="px-5 py-4 text-xs font-medium text-slate-700">
                            {formatDate(status.targetDate)}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.badgeClass}`}
                            >
                              {status.label}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right space-x-2">
                            {docSource && (
                              <button
                                type="button"
                                onClick={() => setPreviewItem(item)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Doc
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteItem(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">{previewItem.name}</h3>
                <p className="text-xs text-slate-500">
                  Owner: {previewItem.owner_name} ({previewItem.owner_email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <StoragePreview
              urlOrPath={previewItem.document_url || previewItem.image_url}
              fileName={previewItem.document_name || previewItem.name}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  downloadStorageFile(
                    previewItem.document_url || previewItem.image_url,
                    previewItem.document_name || previewItem.name
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download Document
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete User Modal */}
      {confirmDeleteUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Remove User &ldquo;{confirmDeleteUser.full_name || confirmDeleteUser.email}&rdquo;?
                </h3>
                <p className="text-xs text-slate-500">
                  This permanently deletes the account, all tracked items, notifications, and
                  uploaded documents.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteUser(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteUser}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? 'Removing...' : 'Delete User'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Item Modal */}
      {confirmDeleteItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Delete Record &ldquo;{confirmDeleteItem.name}&rdquo;?
                </h3>
                <p className="text-xs text-slate-500">
                  This removes the item and its attached storage file permanently.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteItem(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteItem}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete Record'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
