// Client-side checks for the public forms. They mirror the API's rules (server/src/routes/public.js, dates.js,
// security.js normalizePhone) so people get a precise message before sending; the server still validates everything.

/** Today in India (UTC+05:30) as YYYY-MM-DD, the same "today" the API uses for enquiry dates. */
export function todayIST(now = Date.now()): string {
  return new Date(now + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function isRealDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Optional event date: empty is fine. Same rules and wording as the API. */
export function eventDateProblem(value: string): string | null {
  if (!value) return null;
  if (!isRealDate(value)) return 'Enter a real event date';
  const today = todayIST();
  if (value < today) return 'The event date cannot be in the past';
  const [y, m, d] = today.split('-').map(Number);
  if (value > new Date(Date.UTC(y + 5, m - 1, d)).toISOString().slice(0, 10)) return 'The event date is too far ahead. Check the year';
  return null;
}

/** Indian mobile number, with or without +91 / 0 / spaces / dashes. */
export function phoneProblem(value: string): string | null {
  if (!value.trim()) return 'Please enter your WhatsApp number';
  let d = value.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? null : 'Enter a valid 10-digit mobile number (it starts with 6, 7, 8 or 9)';
}

export function nameProblem(value: string, max: number): string | null {
  const v = value.trim();
  if (!v) return 'Please enter your name';
  if (v.length < 2) return 'Your name needs at least 2 characters';
  if (v.length > max) return `Please keep your name to ${max} characters or fewer`;
  return null;
}

/** What to tell someone when a request failed. Network failures have no ApiError and no status. */
export const NETWORK_ERROR = 'We couldn’t reach the server. Please check your internet connection and try again.';
