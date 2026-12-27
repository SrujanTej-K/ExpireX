export function getTodayMidnight() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function getDaysRemaining(dateStr) {
  const target = parseLocalDate(dateStr);
  if (!target) return null;
  const today = getTodayMidnight();
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const dt = parseLocalDate(dateStr);
  if (!dt) return dateStr;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getTargetDateForItem(item) {
  if (!item) return null;
  if (item.category === 'electronics') {
    return item.warranty_end_date || item.expiry_date || null;
  }
  return item.expiry_date || item.warranty_end_date || null;
}

export function getItemStatus(item) {
  const isWarranty = item?.category === 'electronics';
  const targetDate = getTargetDateForItem(item);

  if (!targetDate) {
    return {
      code: 'no_date',
      label: 'No Date Set',
      countdownText: 'No tracked date',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      dotClass: 'bg-slate-400',
      daysLeft: null,
      targetDate: null,
      isWarranty,
    };
  }

  const daysLeft = getDaysRemaining(targetDate);

  if (daysLeft <= 0) {
    const absDays = Math.abs(daysLeft);
    return {
      code: 'expired',
      label: isWarranty ? 'Warranty Expired' : 'Expired',
      countdownText:
        daysLeft === 0
          ? isWarranty
            ? 'Ends today'
            : 'Expires today'
          : `${absDays}d ago`,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-500',
      daysLeft,
      targetDate,
      isWarranty,
    };
  }

  if (daysLeft <= 14) {
    return {
      code: isWarranty ? 'warranty_ending_soon' : 'expiring_soon',
      label: isWarranty ? 'Warranty Ending Soon' : 'Expiring Soon',
      countdownText: `${daysLeft}d left`,
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      dotClass: 'bg-amber-500',
      daysLeft,
      targetDate,
      isWarranty,
    };
  }

  return {
    code: isWarranty ? 'warranty_active' : 'safe',
    label: isWarranty ? 'Warranty Active' : 'Safe / Active',
    countdownText: `${daysLeft}d left`,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    daysLeft,
    targetDate,
    isWarranty,
  };
}

export const CATEGORY_META = {
  grocery: {
    label: 'Grocery',
    shortLabel: 'Grocery',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    calendarDot: 'bg-emerald-500',
    calendarPill: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
  },
  medicine: {
    label: 'Medicine',
    shortLabel: 'Medicine',
    pillClass: 'bg-violet-50 text-violet-700 border-violet-200',
    calendarDot: 'bg-violet-500',
    calendarPill: 'bg-violet-50 text-violet-800 border-violet-200 hover:bg-violet-100',
  },
  electronics: {
    label: 'Electronics',
    shortLabel: 'Electronics',
    pillClass: 'bg-sky-50 text-sky-700 border-sky-200',
    calendarDot: 'bg-sky-500',
    calendarPill: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
  },
};
