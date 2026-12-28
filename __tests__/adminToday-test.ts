import { ADMIN_ROOTS, rootOf, titleOf } from '@/components/admin/adminViews';
import { Booking, CourtBlock } from '@/models';
import { summarizeToday, todayStatus } from '@/utils/adminToday';
import { venueCalendarDate, venueWallTimeToInstant } from '@/utils/dateUtils';

// The icon package ships untransformed ES modules; navigation only needs the keys.
jest.mock('lucide-react-native', () => ({}));

const DAY = '2026-12-27';
const today = venueCalendarDate(DAY);
const at = (time: string, day = DAY) => venueWallTimeToInstant(day, time);
const now = at('12:30').getTime();

let id = 0;
const booking = (start: Date, over: Partial<Booking> = {}): Booking =>
  ({
    id: `b${(id += 1)}`,
    userId: 'u1',
    bookingType: 'court',
    sportType: 'tennis',
    status: 'confirmed',
    noShow: false,
    isFreeReward: false,
    totalPrice: 20,
    startTime: start.toISOString(),
    endTime: new Date(start.getTime() + 3_600_000).toISOString(),
    ...over,
  }) as Booking;
const block = (start: Date, end: Date): CourtBlock =>
  ({ id: `k${(id += 1)}`, courtId: 'c', reason: 'Maintenance', startTime: start.toISOString(), endTime: end.toISOString() }) as CourtBlock;

describe('summarizeToday', () => {
  it('lists today in time order, without cancelled or other days', () => {
    const late = booking(at('18:00'));
    const early = booking(at('09:00'));
    const cancelled = booking(at('10:00'), { status: 'cancelled' });
    const tomorrow = booking(at('09:00', '2026-12-28'));
    const midday = block(at('13:00'), at('14:00'));
    const s = summarizeToday([late, cancelled, tomorrow, early], [midday], today, now);
    expect(s.items.map((i) => i.id)).toEqual([early.id, midday.id, late.id]);
    expect(s.bookingCount).toBe(2);
  });

  it('counts money only from bookings that pay', () => {
    const s = summarizeToday(
      [
        booking(at('09:00'), { totalPrice: 27.5 }),
        booking(at('15:00'), { totalPrice: 40 }),
        booking(at('16:00'), { totalPrice: 30, status: 'cancelled' }),
        booking(at('10:00'), { totalPrice: 30, noShow: true }),
        booking(at('17:00'), { totalPrice: 15, isFreeReward: true }),
      ],
      [],
      today,
      now,
    );
    expect(s.expected).toBe(67.5);
  });

  it('finds the next booking that has not started, on any day', () => {
    const running = booking(at('12:00'));
    const next = booking(at('09:00', '2026-12-29'));
    const later = booking(at('09:00', '2026-12-30'));
    expect(summarizeToday([later, running, next], [], today, now).next?.id).toBe(next.id);
    expect(summarizeToday([running], [], today, now).next).toBeNull();
  });

  it('shows a block that started yesterday and runs into today', () => {
    const overnight = block(at('20:00', '2026-12-26'), at('10:00'));
    expect(summarizeToday([], [overnight], today, now).items).toHaveLength(1);
  });

  it('uses the Beirut day for a session late at night', () => {
    expect(summarizeToday([booking(at('23:00'))], [], today, now).bookingCount).toBe(1);
    expect(summarizeToday([booking(at('00:30', '2026-12-28'))], [], today, now).bookingCount).toBe(0);
  });
});

describe('todayStatus', () => {
  it('uses plain words', () => {
    expect(todayStatus(booking(at('12:00')), now)).toBe('Now');
    expect(todayStatus(booking(at('18:00')), now)).toBeNull();
    expect(todayStatus(booking(at('09:00')), now)).toBe('Finished');
    expect(todayStatus(booking(at('09:00'), { status: 'completed' }), now)).toBe('Finished');
    expect(todayStatus(booking(at('09:00'), { noShow: true }), now)).toBe('No-show');
  });
});

describe('admin navigation', () => {
  it('keeps the same tab highlighted on the pages opened from it', () => {
    expect(ADMIN_ROOTS.map((r) => r.label)).toEqual(['Today', 'Bookings', 'Players', 'More']);
    expect(rootOf('today')).toBe('today');
    expect(rootOf('block')).toBe('today');
    expect(rootOf('prices')).toBe('more');
    expect(titleOf('hours')).toBe('Opening hours');
    expect(titleOf('players')).toBe('Players');
  });
});
