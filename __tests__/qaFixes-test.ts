import { friendlyAuthError, NO_CONNECTION } from '@/utils/friendlyError';
import { formatMoney } from '@/utils/money';
import { countsAsRevenue } from '@/utils/adminToday';
import { describeAudit } from '@/utils/auditLabels';
import { onAccent, PALETTES } from '@/constants/colors';
import { AdminAuditLog, Booking } from '@/models';

jest.mock('lucide-react-native', () => ({}));

test('sign-in errors are readable and never technical', () => {
  expect(friendlyAuthError('Invalid login credentials')).toBe('Wrong email or password.');
  expect(friendlyAuthError('Network request failed')).toBe(NO_CONNECTION);
  expect(friendlyAuthError('Failed to fetch')).toBe(NO_CONNECTION);
  expect(friendlyAuthError('Token has expired or is invalid')).toMatch(/code is wrong/);
});

test('money never shows a single decimal', () => {
  expect([30, 67.5, 0.1 + 0.2, 27.25].map(formatMoney)).toEqual(['$30', '$67.50', '$0.30', '$27.25']);
});

test('a paid ball machine on a free session counts as money', () => {
  const free = { isFreeReward: true, noShow: false, status: 'confirmed' } as Booking;
  expect(countsAsRevenue({ ...free, totalPrice: 15 })).toBe(true);
  expect(countsAsRevenue({ ...free, totalPrice: 0 })).toBe(false);
  expect(countsAsRevenue({ ...free, totalPrice: 15, status: 'cancelled' })).toBe(false);
});

test('the activity log reads like plain language', () => {
  const log = (action: string, metadata: Record<string, unknown>): AdminAuditLog =>
    ({ id: '1', adminUserId: null, action, entityType: '', entityId: null, summary: 'raw', metadata, createdAt: '' });
  expect(describeAudit(log('booking.cancel', { reason: 'Rain' }))).toEqual({ title: 'Booking cancelled', detail: 'Rain' });
  expect(describeAudit(log('booking.auto_complete', { count: 1 })).detail).toBe('1 session');
  expect(describeAudit(log('something.new', {})).title).toBe('raw');
});

const luminance = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test.each(['dark', 'light'] as const)('text and accent colours are readable on the %s theme', (name) => {
  const p = PALETTES[name];
  for (const key of ['text', 'textMuted', 'textFaint', 'basketball', 'tennis', 'neon', 'success', 'danger', 'warning'] as const) {
    expect([key, contrast(p[key], p.bg900) >= 4.5]).toEqual([key, true]);
  }
  for (const key of ['basketball', 'tennis', 'neon'] as const) {
    expect([key, contrast(onAccent(p[key]), p[key]) >= 4.5]).toEqual([key, true]);
  }
});
