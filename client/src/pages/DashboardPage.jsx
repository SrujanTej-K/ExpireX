import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Clock,
  Plus,
  ArrowRight,
  ScanLine,
  FileText,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORY_META, formatDate, getItemStatus } from '../utils/dateStatus';

export default function DashboardPage() {
  const { profile, user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get('/api/items');
        if (active) setItems(res.data || []);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load dashboard items.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    let expiringSoonCount = 0;
    let expiredCount = 0;
    let activeWarrantiesCount = 0;
    let warrantiesEndingSoonCount = 0;

    const expiringSoonItems = [];
    const warrantiesEndingSoonItems = [];

    for (const item of items) {
      const status = getItemStatus(item);

      if (status.code === 'expired') {
        expiredCount += 1;
      }

      if (item.category === 'electronics') {
        if (status.code === 'warranty_active' || status.code === 'warranty_ending_soon') {
          activeWarrantiesCount += 1;
        }
        if (status.code === 'warranty_ending_soon') {
          warrantiesEndingSoonCount += 1;
          warrantiesEndingSoonItems.push({ item, status });
        }
      } else if (status.code === 'expiring_soon') {
        expiringSoonCount += 1;
        expiringSoonItems.push({ item, status });
      }
    }

    expiringSoonItems.sort((a, b) => (a.status.daysLeft ?? 999) - (b.status.daysLeft ?? 999));
    warrantiesEndingSoonItems.sort(
      (a, b) => (a.status.daysLeft ?? 999) - (b.status.daysLeft ?? 999)
    );

    const recentUploads = [...items]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 6);

    return {
      total: items.length,
      expiringSoonCount,
      expiredCount,
      activeWarrantiesCount,
      warrantiesEndingSoonCount,
      expiringSoonItems: expiringSoonItems.slice(0, 5),
      warrantiesEndingSoonItems: warrantiesEndingSoonItems.slice(0, 5),
      recentUploads,
    };
  }, [items]);

  const greetingName =
    profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'there';

  const summaryCards = [
    {
      label: 'Total Products',
      value: stats.total,
      icon: Package,
      accent: 'bg-slate-100 text-slate-700',
    },
    {
      label: 'Expiring Soon',
      value: stats.expiringSoonCount,
      icon: AlertTriangle,
      accent: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Expired Items',
      value: stats.expiredCount,
      icon: XCircle,
      accent: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Active Warranties',
      value: stats.activeWarrantiesCount,
      icon: ShieldCheck,
      accent: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Warranties Ending Soon',
      value: stats.warrantiesEndingSoonCount,
      icon: Clock,
      accent: 'bg-sky-50 text-sky-600',
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded-xl bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {greetingName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Here&apos;s your household expiry and warranty overview for today.
          </p>
        </div>
        <Link
          to="/items/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <ScanLine className="h-4 w-4" />
          Scan New Product
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryCards.map((card) => {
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
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.accent}`}>
                  <Icon className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{card.value}</p>
            </div>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <ScanLine className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">No items tracked yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            Upload a photo of a grocery label, medicine strip, or electronics invoice to test the
            Tesseract OCR + Gemini AI pipeline.
          </p>
          <Link
            to="/items/new"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Your First Item
          </Link>
        </div>
      ) : (
        <>
          {/* Expiring Soon & Warranties Ending Soon */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Expiring Soon */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Expiring Soon</h2>
                  <p className="text-xs text-slate-500">Groceries &amp; medicines within 14 days</p>
                </div>
                <Link
                  to="/items"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {stats.expiringSoonItems.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                  All tracked groceries and medicines have over 14 days remaining.
                </div>
              ) : (
                <div className="space-y-3">
                  {stats.expiringSoonItems.map(({ item, status }) => (
                    <Link
                      key={item.id}
                      to={`/items/${item.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-slate-200 hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryIcon category={item.category} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Expires {formatDate(status.targetDate)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${status.badgeClass}`}
                      >
                        {status.countdownText}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Warranty Ending Soon */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Warranty Ending Soon</h2>
                  <p className="text-xs text-slate-500">Electronics ending within 14 days</p>
                </div>
                <Link
                  to="/items"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {stats.warrantiesEndingSoonItems.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                  No electronics warranties are ending in the next 14 days.
                </div>
              ) : (
                <div className="space-y-3">
                  {stats.warrantiesEndingSoonItems.map(({ item, status }) => (
                    <Link
                      key={item.id}
                      to={`/items/${item.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-slate-200 hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryIcon category={item.category} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Ends {formatDate(status.targetDate)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${status.badgeClass}`}
                      >
                        {status.countdownText}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Recent Uploads */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">Recent Uploads</h2>
                <p className="text-xs text-slate-500">
                  Latest products, labels, and warranty documents added to your account
                </p>
              </div>
              <Link
                to="/documents"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
              >
                Open Vault <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stats.recentUploads.map((item) => {
                const status = getItemStatus(item);
                const catMeta = CATEGORY_META[item.category] || CATEGORY_META.grocery;
                return (
                  <Link
                    key={item.id}
                    to={`/items/${item.id}`}
                    className="group rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 transition hover:border-emerald-200 hover:bg-white hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryIcon category={item.category} size="sm" />
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                            {item.name}
                          </h3>
                          <p className="truncate text-xs text-slate-500">
                            {item.brand_or_manufacturer || catMeta.label}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.badgeClass}`}
                      >
                        {status.label}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-3">
                      <span>
                        {status.targetDate ? `Target: ${formatDate(status.targetDate)}` : 'No target date'}
                      </span>
                      {(item.document_url || item.image_url) && (
                        <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                          <FileText className="h-3.5 w-3.5" />
                          File
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
