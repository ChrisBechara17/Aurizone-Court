import { Booking, CourtBlock } from '@/models';
import { DEFAULT_OPERATING_HOURS, venueCalendarDate, venueDateKey, venueWallTimeToInstant } from '@/utils/dateUtils';
import { bookHref, freeGaps, nextFreeSlot } from '@/utils/freeSlots';

const DAY = '2026-12-27';
const today = venueCalendarDate(DAY);
const at = (time: string, day = DAY) => venueWallTimeToInstant(day, time);
const now = at('12:10').getTime();
const span = (from: string, to: Date | string, day = DAY) => ({
  startTime: at(from, day).toISOString(),
  endTime: (typeof to === 'string' ? at(to, day) : to).toISOString(),
});
const booked = (from: string, to: Date | string, over: Partial<Booking> = {}, day = DAY) =>
  ({ id: `${day}${from}`, status: 'confirmed', usesMainCourt: true, courtHalf: 'full', ...span(from, to, day), ...over }) as Booking;
const blocked = (from: string, to: Date | string, day = DAY) => ({ id: `x${day}${from}`, reason: 'x', ...span(from, to, day) }) as CourtBlock;
const court = (occupancy: Booking[] = [], courtBlocks: CourtBlock[] = [], operatingHours = DEFAULT_OPERATING_HOURS) => ({ occupancy, courtBlocks, operatingHours });
const midnight = at('00:00', '2026-12-28');

describe('nextFreeSlot', () => {
  it('skips times that have passed', () => {
    expect(nextFreeSlot(court(), today, now)?.time).toBe('12:30');
  });
  it('skips bookings and blocks, and needs a full free hour', () => {
    const c = court([booked('13:00', '14:00'), booked('14:30', '15:00')], [blocked('15:00', '16:00')]);
    expect(nextFreeSlot(c, today, now)?.time).toBe('16:00');
  });
  it('moves to the next open day', () => {
    const closedMonday = DEFAULT_OPERATING_HOURS.map((h) => (h.dayOfWeek === 1 ? { ...h, isClosed: true } : h));
    const slot = nextFreeSlot(court([], [blocked('12:00', midnight)], closedMonday), today, now)!;
    expect([venueDateKey(slot.date), slot.time]).toEqual(['2026-12-29', '08:00']);
  });
  it('returns null when nothing is open', () => {
    expect(nextFreeSlot(court([], [], DEFAULT_OPERATING_HOURS.map((h) => ({ ...h, isClosed: true }))), today, now)).toBeNull();
  });
});

describe('freeGaps', () => {
  const find = (gaps: ReturnType<typeof freeGaps>, time: string) => gaps.find((g) => g.time === time);
  it('offers only what can really be booked', () => {
    const gaps = freeGaps(today, court([booked('14:30', '15:30'), booked('17:00', '18:00', { courtHalf: 'a' })], [blocked('20:00', '21:00')]), now);
    expect(gaps[0]).toEqual({ time: '12:30', durationHours: 1, minutes: 30 }); // 12:00 has passed
    expect(find(gaps, '13:00')).toEqual({ time: '13:00', durationHours: 1, minutes: 60 });
    expect(find(gaps, '14:00')).toEqual({ time: '14:00', durationHours: 0.5, minutes: 30 });
    expect(find(gaps, '15:30')).toEqual({ time: '15:30', durationHours: 1, minutes: 30 });
    expect(find(gaps, '17:00')).toBeUndefined(); // half taken: not a full-court gap
    expect(find(gaps, '20:00')).toBeUndefined();
    expect(gaps[gaps.length - 1]).toEqual({ time: '23:00', durationHours: 1, minutes: 60 });
  });
  it('is empty on a closed day', () => {
    expect(freeGaps(today, court([], [], DEFAULT_OPERATING_HOURS.map((h) => ({ ...h, isClosed: true }))), now)).toEqual([]);
  });
});

it('bookHref carries only the choices made', () => {
  expect(bookHref({ sport: 'tennis' }, 1).params).toEqual({ req: '1', sport: 'tennis' });
  expect(bookHref({ date: today, time: '16:00', durationHours: 0.5 }, 2).params).toEqual({ req: '2', date: DAY, time: '16:00', duration: '0.5' });
});
