// Calendar-date helpers shared by the enquiry and booking validators. Dates travel as plain "YYYY-MM-DD" strings.

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date ("2031-02-30" and "2031-13-01" are not). */
export function isRealDate(s) {
  const m = ISO_DATE.exec(String(s ?? ''));
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Today's date in India (the business and its customers are in IST, UTC+05:30), as YYYY-MM-DD. */
export function todayIST(now = Date.now()) {
  return new Date(now + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

/** YYYY-MM-DD for `years` years after the given YYYY-MM-DD (29 Feb rolls to 1 Mar). */
export function addYears(date, years) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y + years, m - 1, d)).toISOString().slice(0, 10);
}

/** Enquiry event dates: a real date, today or later (IST), and not absurdly far ahead. Returns an error message or null. */
export function enquiryDateProblem(s, now = Date.now()) {
  if (!isRealDate(s)) return 'Enter a real event date';
  const today = todayIST(now);
  if (s < today) return 'The event date cannot be in the past';
  if (s > addYears(today, 5)) return 'The event date is too far ahead. Check the year';
  return null;
}

/** Booking event dates are admin-entered and often historical (events already held): only require a real, plausible date. */
export function bookingDateProblem(s, now = Date.now()) {
  if (!isRealDate(s)) return 'Enter a real event date';
  if (s < '2000-01-01' || s > addYears(todayIST(now), 10)) return 'The event date looks wrong. Check the year';
  return null;
}
