const ASSETS_BASE = import.meta.env.VITE_ASSETS_URL || 'http://localhost:5000';

export function resolveAssetUrl(path) {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `${ASSETS_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return String(name || 'TP').slice(0, 2).toUpperCase();
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '—';
  const parsed = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return String(dateStr);
  return parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateRange(startStr, endStr) {
  if (!startStr || !endStr) return '—';
  const s = new Date(`${String(startStr).slice(0, 10)}T00:00:00`);
  const e = new Date(`${String(endStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    return `${startStr} to ${endStr}`;
  }
  const sameYear = s.getFullYear() === e.getFullYear();
  const sFmt = s.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const eFmt = e.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${sFmt} to ${eFmt}`;
}

export function formatTime12h(timeStr) {
  if (!timeStr) return '—';
  if (/am|pm/i.test(timeStr)) return timeStr;
  const [hStr, mStr = '00'] = String(timeStr).split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(mStr).slice(0, 2).padStart(2, '0')} ${suffix}`;
}

export function formatNRR(nrr) {
  const val = Number(nrr) || 0;
  const fixed = val.toFixed(3);
  return val > 0 ? `+${fixed}` : fixed;
}

export function formatTodayBadge() {
  return new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
