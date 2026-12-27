import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ban, ChevronRight, GraduationCap } from 'lucide-react-native';
import { GlassCard } from '@/components/GlassCard';
import { COLORS, sportAccent, sportLabel } from '@/constants/colors';
import { Booking } from '@/models';
import { TodayItem, todayStatus, TodaySummary } from '@/utils/adminToday';
import { fmtDate, fmtTime } from '@/utils/dateUtils';

interface Props {
  summary: TodaySummary;
  nameOf: (userId: string) => string;
  coachNameOf: (coachId: string | null | undefined) => string;
  onBlockTime: () => void;
  onBookCoach: () => void;
  onOpenBooking: (id: string) => void;
}

/** The owner's first screen: who is coming today, and the two daily actions. */
export function AdminToday({ summary, nameOf, coachNameOf, onBlockTime, onBookCoach, onOpenBooking }: Props) {
  const { items, bookingCount, expected, next } = summary;
  const money = Number.isInteger(expected) ? String(expected) : expected.toFixed(2);
  const titleFor = (b: Booking) =>
    b.bookingType === 'coach'
      ? `Coaching · ${coachNameOf(b.coachId)}`
      : `${sportLabel(b.sportType)}${b.courtHalf && b.courtHalf !== 'full' ? ' · half court' : ''}`;

  return (
    <View style={{ gap: 18 }}>
      <GlassCard>
        <View style={{ flexDirection: 'row' }}>
          <Figure value={String(bookingCount)} label={bookingCount === 1 ? 'booking today' : 'bookings today'} />
          <View style={{ width: 1, backgroundColor: COLORS.cardBorder }} />
          <Figure value={`$${money}`} label="expected today" />
        </View>
      </GlassCard>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <BigAction label="Block time" color={COLORS.warning} icon={<Ban size={22} color={COLORS.warning} />} onPress={onBlockTime} />
        <BigAction label="Book coach session" color={COLORS.coach} icon={<GraduationCap size={22} color={COLORS.coach} />} onPress={onBookCoach} />
      </View>

      <View style={{ gap: 10 }}>
        <Text style={{ color: COLORS.text, fontSize: 17, fontWeight: '800' }}>On the court today</Text>
        {items.length === 0 ? (
          <GlassCard>
            <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '700' }}>Nothing booked today</Text>
            <Text style={{ color: COLORS.textMuted, fontSize: 13, marginTop: 4 }}>New bookings appear here in time order.</Text>
          </GlassCard>
        ) : (
          items.map((item) =>
            item.kind === 'block' ? (
              <Row key={`block-${item.id}`} item={item} color={COLORS.warning} title={item.block.reason} detail="Blocked" />
            ) : (
              <Row
                key={item.id}
                item={item}
                color={item.booking.bookingType === 'coach' ? COLORS.coach : sportAccent(item.booking.sportType)}
                title={nameOf(item.booking.userId)}
                detail={titleFor(item.booking)}
                price={item.booking.isFreeReward && item.booking.totalPrice === 0 ? 'Free' : `$${item.booking.totalPrice}`}
                status={todayStatus(item.booking)}
                onPress={() => onOpenBooking(item.id)}
              />
            ),
          )
        )}
      </View>

      {next && !items.some((i) => i.id === next.id) ? (
        <View style={{ gap: 10 }}>
          <Text style={{ color: COLORS.text, fontSize: 17, fontWeight: '800' }}>Next booking</Text>
          <Row
            item={{ kind: 'booking', id: next.id, startTime: next.startTime, endTime: next.endTime, booking: next }}
            color={next.bookingType === 'coach' ? COLORS.coach : sportAccent(next.sportType)}
            title={nameOf(next.userId)}
            detail={`${fmtDate(next.startTime)} · ${titleFor(next)}`}
            price={`$${next.totalPrice}`}
            onPress={() => onOpenBooking(next.id)}
          />
        </View>
      ) : null}
    </View>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: COLORS.text, fontSize: 28, fontWeight: '900' }}>{value}</Text>
      <Text style={{ color: COLORS.textMuted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

function BigAction({ label, color, icon, onPress }: { label: string; color: string; icon: ReactNode; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 84,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 12,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: `${color}88`,
        backgroundColor: pressed ? `${color}33` : `${color}1a`,
      })}
    >
      {icon}
      <Text style={{ color: COLORS.text, fontSize: 14, fontWeight: '800', textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

function Row({
  item,
  color,
  title,
  detail,
  price,
  status,
  onPress,
}: {
  item: TodayItem;
  color: string;
  title: string;
  detail: string;
  price?: string;
  status?: ReturnType<typeof todayStatus>;
  onPress?: () => void;
}) {
  const statusColor = status === 'Now' ? COLORS.success : status === 'No-show' ? COLORS.danger : COLORS.textMuted;
  // A block can run past midnight, so name the day when it isn't a same-day end.
  const sameDay = fmtDate(item.startTime) === fmtDate(item.endTime);
  const end = item.kind === 'block' && !sameDay ? `${fmtDate(item.endTime)}, ${fmtTime(item.endTime)}` : fmtTime(item.endTime);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: status === 'Now' ? COLORS.success : COLORS.cardBorder,
        backgroundColor: COLORS.card,
        opacity: pressed ? 0.7 : status === 'Finished' || status === 'No-show' ? 0.65 : 1,
      })}
    >
      <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: color }} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ color: COLORS.textMuted, fontSize: 13, fontWeight: '700' }}>{fmtTime(item.startTime)} – {end}</Text>
        <Text numberOfLines={1} style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>{title}</Text>
        <Text numberOfLines={1} style={{ color: COLORS.textMuted, fontSize: 13 }}>{detail}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        {price ? <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '800' }}>{price}</Text> : null}
        {status ? <Text style={{ color: statusColor, fontSize: 12, fontWeight: '800' }}>{status}</Text> : null}
      </View>
      {onPress ? <ChevronRight size={18} color={COLORS.textMuted} /> : null}
    </Pressable>
  );
}
