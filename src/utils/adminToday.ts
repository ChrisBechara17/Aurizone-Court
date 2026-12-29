import { Booking, CourtBlock } from '@/models';
import { intervalOverlapsVenueDate, sameVenueDate } from '@/utils/dateUtils';
import { bookingDisplayState, bookingHasStarted } from '@/utils/bookingLifecycle';

/** Does this booking bring in money? Shared by Today and the revenue report. */
export const countsAsRevenue = (b: Booking): boolean =>
  // A free session can still include a paid ball machine.
  !(b.isFreeReward && b.totalPrice === 0) && !b.noShow && b.status !== 'cancelled';

export type TodayItem =
  | { kind: 'booking'; id: string; startTime: string; endTime: string; booking: Booking }
  | { kind: 'block'; id: string; startTime: string; endTime: string; block: CourtBlock };

export interface TodaySummary {
  /** Today's bookings (without cancelled ones) and court blocks, in time order. */
  items: TodayItem[];
  bookingCount: number;
  expected: number;
  /** The next booking still to start, today or later. */
  next: Booking | null;
}

export function summarizeToday(
  bookings: Booking[],
  blocks: CourtBlock[],
  today: Date,
  now = Date.now(),
): TodaySummary {
  const todays = bookings.filter((b) => b.status !== 'cancelled' && sameVenueDate(b.startTime, today));
  const items: TodayItem[] = [
    ...todays.map((b) => ({ kind: 'booking' as const, id: b.id, startTime: b.startTime, endTime: b.endTime, booking: b })),
    ...blocks
      .filter((b) => intervalOverlapsVenueDate(b.startTime, b.endTime, today))
      .map((b) => ({ kind: 'block' as const, id: b.id, startTime: b.startTime, endTime: b.endTime, block: b })),
  ].sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const next = bookings
    .filter((b) => b.status === 'confirmed' && !b.noShow && !bookingHasStarted(b, now))
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())[0];

  return {
    items,
    bookingCount: todays.length,
    expected: todays.filter(countsAsRevenue).reduce((sum, b) => sum + b.totalPrice, 0),
    next: next ?? null,
  };
}

/** Plain-language status for the owner's list; null when nothing needs saying. */
export function todayStatus(booking: Booking, now = Date.now()): 'Now' | 'Finished' | 'No-show' | null {
  const state = bookingDisplayState(booking, now);
  if (state === 'no_show') return 'No-show';
  if (state === 'completed' || state === 'awaiting_review') return 'Finished';
  return state === 'confirmed' && bookingHasStarted(booking, now) ? 'Now' : null;
}
