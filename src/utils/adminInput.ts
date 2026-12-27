/**
 * Parsing for free-text admin fields. Each parser returns null for anything it
 * can't read, so callers show an error. `Number(text) || 0` must not be used
 * here: it turns an emptied or mistyped price into a free court.
 */

const PRICE_RE = /^\d{1,5}(?:[.,]\d{1,2})?$/;

/** Hourly rate in dollars, up to two decimals. Zero needs `allowZero`. */
export function parsePrice(text: string, { allowZero = false } = {}): number | null {
  const clean = text.trim();
  if (!PRICE_RE.test(clean)) return null;
  const value = Number(clean.replace(',', '.')); // some keypads type a comma
  return value > 0 || allowZero ? value : null;
}

/** Whole number of points; zero is a valid choice. */
export function parsePoints(text: string): number | null {
  const clean = text.trim();
  return /^\d{1,5}$/.test(clean) ? Number(clean) : null;
}

/** A dialable number: 7–15 digits, with an optional + and common separators. */
export function isPhoneNumber(text: string): boolean {
  const clean = text.trim();
  if (!/^\+?[\d\s().-]+$/.test(clean)) return false;
  const digits = clean.replace(/\D/g, '').length;
  return digits >= 7 && digits <= 15;
}
