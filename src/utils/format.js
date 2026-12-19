const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const fullDateFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const dayFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const yearDayFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

function toDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

export function formatTime(value) {
  try {
    return timeFormatter.format(toDate(value));
  } catch {
    return '';
  }
}

export function formatFullDate(value) {
  try {
    return fullDateFormatter.format(toDate(value));
  } catch {
    return '';
  }
}

export function startOfDay(value) {
  const date = toDate(value);
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.getTime();
}

/**
 * Label for the divider between messages sent on different days.
 */
export function formatDayLabel(value, now = Date.now()) {
  const day = startOfDay(value);
  const today = startOfDay(now);
  const dayMs = 24 * 60 * 60 * 1000;
  if (day === today) return 'Today';
  if (day === today - dayMs) return 'Yesterday';
  const date = new Date(day);
  if (date.getFullYear() === new Date(today).getFullYear()) return dayFormatter.format(date);
  return yearDayFormatter.format(date);
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
