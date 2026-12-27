import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  LayoutGrid,
  List,
  Plus,
  Package,
  ArrowUpDown,
  FileText,
} from 'lucide-react';
import { api } from '../lib/api';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORY_META, formatDate, getItemStatus } from '../utils/dateStatus';

export default function ItemsListPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('soonest');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'

  useEffect(() => {
    let active = true;
    async function loadItems() {
      try {
        const res = await api.get('/api/items');
        if (active) setItems(res.data || []);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load items.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadItems();
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = items
      .map((item) => ({ item, status: getItemStatus(item) }))
      .filter(({ item, status }) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) {
          return false;
        }

        if (statusFilter !== 'all') {
          if (statusFilter === 'safe') {
            if (status.code !== 'safe' && status.code !== 'warranty_active') return false;
          } else if (statusFilter === 'soon') {
            if (status.code !== 'expiring_soon' && status.code !== 'warranty_ending_soon')
              return false;
          } else if (statusFilter === 'expired') {
            if (status.code !== 'expired') return false;
          } else if (statusFilter === 'no_date') {
            if (status.code !== 'no_date') return false;
          }
        }

        if (q) {
          const haystack = [
            item.name,
            item.brand_or_manufacturer,
            item.batch_or_model_number,
            item.serial_number,
            item.notes,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      });

    list.sort((a, b) => {
      if (sortBy === 'name_asc') {
        return a.item.name.localeCompare(b.item.name);
      }
      if (sortBy === 'newest') {
        return new Date(b.item.created_at) - new Date(a.item.created_at);
      }
      // soonest
      const da = a.status.daysLeft ?? 999999;
      const db = b.status.daysLeft ?? 999999;
      return da - db;
    });

    return list;
  }, [items, search, categoryFilter, statusFilter, sortBy]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Items</h1>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, and monitor every tracked product and device warranty.
          </p>
        </div>
        <Link
          to="/items/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Add Item
        </Link>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, brand, batch, or serial..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-emerald-500"
            >
              <option value="all">All Statuses</option>
              <option value="safe">Safe / Warranty Active</option>
              <option value="soon">Expiring / Ending Soon</option>
              <option value="expired">Expired</option>
              <option value="no_date">No Date Set</option>
            </select>

            {/* Sort */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 outline-none"
              >
                <option value="soonest">Soonest Expiry / End</option>
                <option value="newest">Newest Added</option>
                <option value="name_asc">Name (A–Z)</option>
              </select>
            </div>

            {/* Grid / Table Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`rounded-lg p-1.5 transition ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`rounded-lg p-1.5 transition ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                aria-label="Table view"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Categories' },
            { id: 'grocery', label: 'Groceries' },
            { id: 'medicine', label: 'Medicines' },
            { id: 'electronics', label: 'Electronics' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                categoryFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-bold text-slate-900">No matching items found</h2>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your filters or add a new item using Smart OCR.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map(({ item, status }) => {
            const catMeta = CATEGORY_META[item.category] || CATEGORY_META.grocery;
            return (
              <Link
                key={item.id}
                to={`/items/${item.id}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon category={item.category} />
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-slate-900 group-hover:text-emerald-700">
                          {item.name}
                        </h3>
                        <p className="truncate text-xs text-slate-500">
                          {item.brand_or_manufacturer || catMeta.label}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${status.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${status.dotClass}`} />
                      {status.label}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {status.countdownText}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>
                    {item.category === 'electronics' ? 'Warranty End: ' : 'Expiry: '}
                    <strong className="text-slate-700">{formatDate(status.targetDate)}</strong>
                  </span>
                  {(item.document_url || item.image_url) && (
                    <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                      <FileText className="h-3.5 w-3.5" />
                      Doc
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Item</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Batch / Model</th>
                  <th className="px-5 py-3.5">Target Date</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Countdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map(({ item, status }) => {
                  const catMeta = CATEGORY_META[item.category] || CATEGORY_META.grocery;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-5 py-4">
                        <Link
                          to={`/items/${item.id}`}
                          className="flex items-center gap-3 font-semibold text-slate-900 hover:text-emerald-700"
                        >
                          <CategoryIcon category={item.category} size="sm" />
                          <div>
                            <p>{item.name}</p>
                            {item.brand_or_manufacturer && (
                              <p className="text-xs font-normal text-slate-500">
                                {item.brand_or_manufacturer}
                              </p>
                            )}
                          </div>
                        </Link>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${catMeta.pillClass}`}
                        >
                          {catMeta.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {item.batch_or_model_number || '—'}
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-slate-700">
                        {formatDate(status.targetDate)}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.badgeClass}`}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right text-xs font-semibold text-slate-700">
                        {status.countdownText}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
