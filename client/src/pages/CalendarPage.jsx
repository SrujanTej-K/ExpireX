import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X, ArrowRight, CalendarDays } from 'lucide-react';
import { api } from '../lib/api';
import { CategoryIcon } from '../components/CategoryIcon';
import {
  CATEGORY_META,
  formatDate,
  getItemStatus,
  getTargetDateForItem,
} from '../utils/dateStatus';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatMonthYear(date) {
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function toIsoDate(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export default function CalendarPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedItem, setSelectedItem] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get('/api/items');
        if (active) setItems(res.data || []);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      const targetDate = getTargetDateForItem(item);
      if (!targetDate) continue;
      if (!map.has(targetDate)) map.set(targetDate, []);
      map.get(targetDate).push(item);
    }
    return map;
  }, [items]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const today = new Date();
  const todayIso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());

  const calendarCells = [];
  for (let i = 0; i < firstWeekday; i++) {
    calendarCells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    calendarCells.push(day);
  }
  while (calendarCells.length % 7 !== 0) {
    calendarCells.push(null);
  }

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToday = () => {
    const now = new Date();
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Expiry &amp; Warranty Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Visualize upcoming grocery expiries, medicine deadlines, and warranty end dates.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Grocery Expiry
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
            Medicine Expiry
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
            Warranty Ending
          </span>
        </div>
      </div>

      {/* Calendar Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        {/* Month Controls */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="h-5 w-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">{formatMonthYear(currentDate)}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goToday}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={prevMonth}
              className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2.5">
              {day}
            </div>
          ))}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="h-96 animate-pulse bg-slate-50" />
        ) : (
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {calendarCells.map((day, idx) => {
              if (!day) {
                return <div key={`empty-${idx}`} className="min-h-[104px] bg-slate-50/40" />;
              }

              const iso = toIsoDate(year, month, day);
              const dayEvents = eventsByDate.get(iso) || [];
              const isToday = iso === todayIso;

              return (
                <div
                  key={iso}
                  className={`min-h-[104px] p-2 transition ${
                    isToday ? 'bg-emerald-50/40' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday ? 'bg-emerald-600 text-white' : 'text-slate-700'
                      }`}
                    >
                      {day}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-semibold text-slate-400">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {dayEvents.map((ev) => {
                      const meta = CATEGORY_META[ev.category] || CATEGORY_META.grocery;
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedItem(ev)}
                          className={`flex w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-left text-[11px] font-semibold transition ${meta.calendarPill}`}
                        >
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.calendarDot}`} />
                          <span className="truncate">{ev.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Item Summary Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const status = getItemStatus(selectedItem);
              const catMeta = CATEGORY_META[selectedItem.category] || CATEGORY_META.grocery;
              return (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <CategoryIcon category={selectedItem.category} />
                      <div>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${catMeta.pillClass}`}
                        >
                          {catMeta.label}
                        </span>
                        <h3 className="mt-1 text-lg font-bold text-slate-900">
                          {selectedItem.name}
                        </h3>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(null)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm space-y-2 border border-slate-100">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Status</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.badgeClass}`}
                      >
                        {status.label} ({status.countdownText})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        {selectedItem.category === 'electronics'
                          ? 'Warranty End Date'
                          : 'Expiry Date'}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatDate(status.targetDate)}
                      </span>
                    </div>
                    {selectedItem.brand_or_manufacturer && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Brand</span>
                        <span className="font-medium text-slate-800">
                          {selectedItem.brand_or_manufacturer}
                        </span>
                      </div>
                    )}
                    {selectedItem.notes && (
                      <p className="pt-2 border-t border-slate-200 text-xs text-slate-600">
                        {selectedItem.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(null)}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Close
                    </button>
                    <Link
                      to={`/items/${selectedItem.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Open Item Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
