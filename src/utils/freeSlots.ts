import { Booking, CourtBlock, OperatingHour, SportType } from '@/models';
import { hasCourtConflict } from '@/utils/conflictUtils';
import {
  addVenueDays,
  calculateEndTime,
  fitsVenueOperatingWindow,
  operatingHoursForDate,
  timeSlotsForOperatingHours,
  toTimeStr,
  timeToMinutes,
  tryCombineDateAndTime,
  venueCalendarDate,
  venueDateKey,
} from '@/utils/dateUtils';

interface CourtState {
  occupancy: Booking[];
  courtBlocks: CourtBlock[];
  operatingHours: OperatingHour[];
}

/** Can the whole court be booked from `time` for `hours`, starting in the future? */
function isCourtFree(date: Date, time: string, hours: number, court: CourtState, now: number): boolean {
  if (!fitsVenueOperatingWindow(date, time, hours, operatingHoursForDate(court.operatingHours, date))) return false;
  const start = tryCombineDateAndTime(date, time);
  if (!start || start.getTime() <= now) return false;
  return !hasCourtConflict(
    { startTime: start.toISOString(), endTime: calculateEndTime(start, hours).toISOString(), usesMainCourt: true, courtHalf: 'full' },
    court.occupancy,
    court.courtBlocks,
  );
}

/** First free one-hour start within the days the date picker offers. */
export function nextFreeSlot(
  court: CourtState,
  today: Date,
  now = Date.now(),
  days = 14,
): { date: Date; time: string; start: Date } | null {
  const todayKey = venueDateKey(today);
  for (let i = 0; i < days; i += 1) {
    const date = venueCalendarDate(addVenueDays(todayKey, i));
    const hours = operatingHoursForDate(court.operatingHours, date);
    const time = timeSlotsForOperatingHours(hours).find((slot) => isCourtFree(date, slot, 1, court, now));
    if (time) return { date, time, start: tryCombineDateAndTime(date, time)! };
  }
  return null;
}

export interface FreeGap {
  time: string; // "HH:mm" start to book
  durationHours: 0.5 | 1; // longest of these that fits
  minutes: 30 | 60; // free minutes this gap covers within its hour
}

/** Tappable free gaps for the day schedule: one per clock hour. */
export function freeGaps(date: Date, court: CourtState, now = Date.now()): FreeGap[] {
  const hours = operatingHoursForDate(court.operatingHours, date);
  if (hours.isClosed) return [];
  const free = (minutes: number, length: number) => isCourtFree(date, toTimeStr(minutes), length, court, now);
  const gaps: FreeGap[] = [];
  for (let m = timeToMinutes(hours.openTime); m < timeToMinutes(hours.closeTime); m += 60) {
    if (free(m, 1)) gaps.push({ time: toTimeStr(m), durationHours: 1, minutes: 60 });
    else if (free(m, 0.5)) gaps.push({ time: toTimeStr(m), durationHours: 0.5, minutes: 30 });
    else if (free(m + 30, 0.5)) {
      gaps.push({ time: toTimeStr(m + 30), durationHours: free(m + 30, 1) ? 1 : 0.5, minutes: 30 });
    }
  }
  return gaps;
}

/** Link to the Book tab with choices filled in. The tab stays mounted, so
 * `req` marks each tap as new even when the choices repeat. From a screen on
 * top of the tabs use `router.dismissTo`: `push` would stack a second copy. */
export function bookHref(
  choice: { sport?: SportType; date?: Date; time?: string; durationHours?: number } = {},
  req = Date.now(),
) {
  return {
    pathname: '/(tabs)/book' as const,
    params: {
      req: String(req),
      ...(choice.sport ? { sport: choice.sport } : {}),
      ...(choice.date ? { date: venueDateKey(choice.date) } : {}),
      ...(choice.time ? { time: choice.time } : {}),
      ...(choice.durationHours ? { duration: String(choice.durationHours) } : {}),
    },
  };
}
