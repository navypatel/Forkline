const LOCALE = import.meta.env?.VITE_LOCALE ?? 'en-IN';
const CURRENCY = import.meta.env?.VITE_CURRENCY ?? 'INR';

/**
 * Display formatting only. The server owns all money arithmetic; the client
 * merely renders the integer minor-unit amounts it is given.
 */

const currencyFormatter = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** 32900 -> "₹329" */
export function formatMinor(minorAmount) {
  return currencyFormatter.format((minorAmount ?? 0) / 100);
}

/** "14:35" style clock time, used for the ETA. */
export function formatTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(LOCALE, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** "in 24 min" / "5 min ago" — relative to now, for the live ETA line. */
export function formatRelativeMinutes(value) {
  if (!value) return '—';
  const diffMs = new Date(value).getTime() - Date.now();
  const minutes = Math.round(diffMs / 60_000);

  if (Math.abs(minutes) < 1) return 'any moment now';
  if (minutes > 0) return `in ${minutes} min`;
  return `${Math.abs(minutes)} min ago`;
}

/** Title-cases a slug-ish category for display: "burgers" -> "Burgers". */
export function titleCase(value = '') {
  return value.replace(/(^|\s|-)([a-z])/g, (_match, prefix, letter) => prefix + letter.toUpperCase());
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export default { formatMinor, formatTime, formatDateTime, formatRelativeMinutes, titleCase };
