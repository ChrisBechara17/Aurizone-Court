import { Pressable, Text, View } from 'react-native';
import { format, parseISO } from 'date-fns';
import { Booking, Coach, CourtBlock } from '@/models';
import { COLORS, sportAccent, sportLabel } from '@/constants/colors';
import { FreeGap } from '@/utils/freeSlots';
import { OPEN_HOUR, CLOSE_HOUR, fmtTime, sameVenueDate, timeToMinutes, venueMinutesForInstant, tryVenueOperatingWindow } from '@/utils/dateUtils';

const HOUR_HEIGHT = 64;
const GUTTER = 56;

const hourLabel = (h: number) => format(new Date(2000, 0, 1, h % 24), 'h a');

interface Props {
  date: Date;
  bookings: Booking[];
  courtBlocks: CourtBlock[];
  coaches: Coach[];
  openTime?: string;
  closeTime?: string;
  /** Free times to offer as tappable gaps. */
  gaps?: FreeGap[];
  onPickGap?: (gap: FreeGap) => void;
}

/** Vertical day timeline of Main Court occupancy (the one shared court). */
export function CourtTimeline({ date, bookings, courtBlocks, coaches, openTime, closeTime, gaps = [], onPickGap }: Props) {
  const coachName = (id: string | null) => coaches.find((c) => c.id === id)?.name ?? 'Coach';
  const openHour = openTime ? timeToMinutes(openTime) / 60 : OPEN_HOUR;
  const closeHour = closeTime ? timeToMinutes(closeTime) / 60 : CLOSE_HOUR;
  const totalHours = closeHour - openHour;
  const dayWindow = tryVenueOperatingWindow(date, {
    dayOfWeek: date.getDay(),
    openTime: openTime ?? `${String(OPEN_HOUR).padStart(2, '0')}:00`,
    closeTime: closeTime ?? `${String(CLOSE_HOUR).padStart(2, '0')}:00`,
    isClosed: false,
  });
  // Confirmed/completed court-occupying bookings on this calendar day.
  const occupants = bookings.filter(
    (b) =>
      b.usesMainCourt &&
      (b.status === 'confirmed' || b.status === 'completed') &&
      sameVenueDate(b.startTime, date),
  );

  const blocks = dayWindow
    ? courtBlocks.filter(
        (blk) =>
          parseISO(blk.startTime).getTime() < dayWindow.close.getTime() &&
          parseISO(blk.endTime).getTime() > dayWindow.open.getTime(),
      )
    : [];

  const minutesFromOpen = (iso: string) => {
    return venueMinutesForInstant(iso) - openHour * 60;
  };

  const now = new Date();
  const showNow = sameVenueDate(now, date);
  const nowTop = (venueMinutesForInstant(now) - openHour * 60) / 60 * HOUR_HEIGHT;

  return (
    <View style={{ flexDirection: 'row', height: totalHours * HOUR_HEIGHT }}>
      {/* Hour gutter + grid */}
      <View style={{ width: GUTTER }}>
        {Array.from({ length: Math.floor(totalHours) + 1 }, (_, i) => (
          <Text
            key={i}
            style={{
              position: 'absolute',
              top: i * HOUR_HEIGHT - 7,
              right: 8,
              color: COLORS.textFaint,
              fontSize: 11,
              fontWeight: '600',
            }}
          >
            {hourLabel(openHour + i)}
          </Text>
        ))}
      </View>

      {/* Track */}
      <View style={{ flex: 1, position: 'relative' }}>
        {/* Grid lines */}
        {Array.from({ length: Math.floor(totalHours) + 1 }, (_, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              top: i * HOUR_HEIGHT,
              left: 0,
              right: 0,
              height: 1,
              backgroundColor: COLORS.chip,
            }}
          />
        ))}

        {/* Free gaps */}
        {onPickGap ? gaps.map((gap) => (
          <Pressable
            key={gap.time}
            onPress={() => onPickGap(gap)}
            accessibilityRole="button"
            accessibilityLabel={`Book ${format(new Date(2000, 0, 1, 0, timeToMinutes(gap.time)), 'h:mm a')}`}
            style={({ pressed }) => ({
              position: 'absolute',
              top: ((timeToMinutes(gap.time) - openHour * 60) / 60) * HOUR_HEIGHT + 3,
              left: 6,
              right: 6,
              height: (gap.minutes / 60) * HOUR_HEIGHT - 5,
              borderRadius: 12,
              alignItems: 'flex-end',
              justifyContent: 'center',
              paddingHorizontal: 12,
              backgroundColor: pressed ? `${COLORS.neon}26` : 'transparent',
            })}
          >
            <Text style={{ color: COLORS.neon, fontSize: 12, fontWeight: '700' }}>Book</Text>
          </Pressable>
        )) : null}

        {/* Blocked slots (maintenance/admin) */}
        {blocks.map((blk) => {
          const clippedStart = Math.max(parseISO(blk.startTime).getTime(), dayWindow?.open.getTime() ?? 0);
          const clippedEnd = Math.min(parseISO(blk.endTime).getTime(), dayWindow?.close.getTime() ?? 0);
          const top = ((clippedStart - (dayWindow?.open.getTime() ?? clippedStart)) / 3_600_000) * HOUR_HEIGHT;
          const dur = (clippedEnd - clippedStart) / 60000;
          const height = (dur / 60) * HOUR_HEIGHT;
          return (
            <View
              key={blk.id}
              style={{
                position: 'absolute',
                top,
                left: 6,
                right: 6,
                height: Math.max(height - 4, 22),
                borderRadius: 12,
                backgroundColor: COLORS.chip,
                borderWidth: 1,
                borderColor: COLORS.cardBorder,
                borderStyle: 'dashed',
                justifyContent: 'center',
                paddingHorizontal: 12,
              }}
            >
              <Text style={{ color: COLORS.textMuted, fontSize: 12, fontWeight: '700' }}>
                Blocked · {blk.reason}
              </Text>
            </View>
          );
        })}

        {/* Booking blocks */}
        {occupants.map((b) => {
          const accent = sportAccent(b.sportType);
          const top = (minutesFromOpen(b.startTime) / 60) * HOUR_HEIGHT;
          const height = (b.durationMinutes / 60) * HOUR_HEIGHT;
          const isCoach = b.bookingType === 'coach';
          // Half-court bookings only occupy their side so two can sit side by side.
          const isHalf = b.courtHalf === 'a' || b.courtHalf === 'b';
          const left = b.courtHalf === 'b' ? '50%' : 6;
          const right = b.courtHalf === 'a' ? '50%' : 6;
          return (
            <View
              key={b.id}
              style={{
                position: 'absolute',
                top: top + 2,
                left,
                right,
                height: Math.max(height - 4, 26),
                borderRadius: 14,
                backgroundColor: `${accent}24`,
                borderWidth: 1.5,
                borderColor: `${accent}aa`,
                borderLeftWidth: 4,
                borderLeftColor: isCoach ? COLORS.coach : accent,
                paddingHorizontal: 12,
                paddingVertical: 6,
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: accent }} />
                <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
                  {sportLabel(b.sportType)}
                  {isHalf ? ' ½' : ''}
                  {isCoach ? ` · ${coachName(b.coachId)}` : ''}
                </Text>
                {isCoach ? (
                  <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: `${COLORS.coach}33` }}>
                    <Text style={{ color: COLORS.coach, fontSize: 9, fontWeight: '800' }}>COACH</Text>
                  </View>
                ) : null}
              </View>
              {height > 40 ? (
                <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 2 }}>
                  {fmtTime(b.startTime)} – {fmtTime(b.endTime)}
                </Text>
              ) : null}
            </View>
          );
        })}

        {/* Now indicator */}
        {showNow && nowTop >= 0 && nowTop <= totalHours * HOUR_HEIGHT ? (
          <View style={{ position: 'absolute', top: nowTop, left: 0, right: 0, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: COLORS.neon }} />
            <View style={{ flex: 1, height: 2, backgroundColor: COLORS.neon }} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
