import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, ChevronRight, RotateCcw, UserX, X } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlassCard } from '@/components/GlassCard';
import { BookingCard } from '@/components/BookingCard';
import { ErrorBanner } from '@/components/ErrorBanner';
import { DateSelector } from '@/components/DateSelector';
import { DurationSelector } from '@/components/DurationSelector';
import { TimeSlotPicker } from '@/components/TimeSlotPicker';
import { COLORS } from '@/constants/colors';
import { useAppStore } from '@/store/useAppStore';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { hasCourtConflict } from '@/utils/conflictUtils';
import { formatMoney } from '@/utils/money';
import { confirmAction } from '@/utils/confirmAction';
import { calculateEndTime, operatingHoursForDate, timeSlots, timeSlotsForOperatingHours, tryCombineDateAndTime, fmtDateLong, fmtTime, formatDuration, isPeakStart, parseISO, venueCalendarDate, venueDateKey, venueDateKeyForInstant, venueTimeForInstant } from '@/utils/dateUtils';

/**
 * Admin booking detail. Shows the full booking, who made it (tap through to the
 * user), and every field at a glance. More info can be layered on here later.
 */
export default function AdminBookingScreen() {
  const ADMIN = COLORS.warning;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const user = useAppStore((s) => s.user);
  const users = useAppStore((s) => s.users);
  const bookings = useAppStore((s) => s.bookings);
  const cancelBooking = useAppStore((s) => s.cancelBooking);
  const markBookingCompleted = useAppStore((s) => s.markBookingCompleted);
  const markBookingNoShow = useAppStore((s) => s.markBookingNoShow);
  const keyboardInset = useKeyboardInset();
  const occupancy = useAppStore((s) => s.occupancy);
  const courtBlocks = useAppStore((s) => s.courtBlocks);
  const operatingHours = useAppStore((s) => s.operatingHours);
  const undoBookingNoShow = useAppStore((s) => s.undoBookingNoShow);
  const rescheduleBooking = useAppStore((s) => s.rescheduleBooking);
  const [cancelReason, setCancelReason] = useState('');
  const [noShowReason, setNoShowReason] = useState('');
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState(new Date());
  const [rescheduleTime, setRescheduleTime] = useState('12:00');
  const [rescheduleDuration, setRescheduleDuration] = useState(1);
  const [overrideHours, setOverrideHours] = useState(false);

  const booking = bookings.find((b) => b.id === id);

  // Seed the reschedule draft from the booking, re-seeding when the booking id
  // changes. Adjust during render instead of in an effect; the undefined sentinel
  // forces the initial seed on the first render that has a booking.
  const [prevBookingId, setPrevBookingId] = useState<string | undefined>(undefined);
  if (booking && booking.id !== prevBookingId) {
    setPrevBookingId(booking.id);
    const startDate = parseISO(booking.startTime);
    setRescheduleDate(venueCalendarDate(venueDateKeyForInstant(startDate)));
    setRescheduleTime(venueTimeForInstant(startDate));
    setRescheduleDuration(booking.durationMinutes / 60);
  }

  if (!user?.isAdmin) return <Redirect href="/(tabs)/profile" />;
  if (!booking) return <Redirect href="/admin" />;

  const bookedBy = users.find((u) => u.id === booking.userId);
  const start = parseISO(booking.startTime);
  const peak = booking.bookingType === 'court' ? isPeakStart(start) : false;
  // eslint-disable-next-line react-hooks/purity -- intentional current-time read to show whether the booking has started; re-reads each render as intended
  const hasStarted = start.getTime() <= Date.now();
  // eslint-disable-next-line react-hooks/purity -- same current-time read, for the end
  const hasEnded = parseISO(booking.endTime).getTime() <= Date.now();

  // The form starts on the booking's current time; saving that would only send
  // the customer a pointless "rescheduled" notification.
  const rescheduleUnchanged =
    venueDateKey(rescheduleDate) === venueDateKeyForInstant(start) &&
    rescheduleTime === venueTimeForInstant(start) &&
    rescheduleDuration * 60 === booking.durationMinutes;

  const runCancel = async (reason: string) => {
    if (submitting) return;
    setActionErr(null);
    setSubmitting(true);
    const res = await cancelBooking(booking.id, true, reason).finally(() => setSubmitting(false));
    if (!res.ok) setActionErr(res.error ?? 'Could not cancel booking.');
  };

  const onCancel = () => {
    const reason = cancelReason.trim();
    if (!reason) return setActionErr('A cancellation reason is required.');
    confirmAction('Cancel this booking?', `The player will be notified. Reason: ${reason}`, 'Cancel booking', () => void runCancel(reason));
  };

  const runComplete = async () => {
    if (submitting) return;
    setActionErr(null);
    setSubmitting(true);
    const res = await markBookingCompleted(booking.id).finally(() => setSubmitting(false));
    if (!res.ok) setActionErr(res.error ?? 'Could not complete booking.');
  };
  const onComplete = () => confirmAction('Mark completed?', 'This adds the completion points to the player’s rewards.', 'Mark completed', () => void runComplete(), false);

  const runUndoNoShow = async () => {
    if (submitting) return;
    setActionErr(null);
    setSubmitting(true);
    const res = await undoBookingNoShow(booking.id).finally(() => setSubmitting(false));
    if (!res.ok) setActionErr(res.error ?? 'Could not undo the no-show.');
  };
  const onUndoNoShow = () => confirmAction(
    'Undo no-show?',
    'This removes the strike and returns the points. The customer will be notified.',
    'Undo No-show',
    () => void runUndoNoShow(),
    false,
  );

  const runNoShow = async (reason: string) => {
    if (submitting) return;
    setActionErr(null);
    setSubmitting(true);
    const res = await markBookingNoShow(booking.id, reason).finally(() => setSubmitting(false));
    if (!res.ok) setActionErr(res.error ?? 'Could not mark no-show.');
  };
  const onNoShow = () => {
    const reason = noShowReason.trim();
    if (!reason) return setActionErr('A no-show reason is required.');
    confirmAction('Record no-show?', `This adds a strike to the player’s account. Reason: ${reason}`, 'Record no-show', () => void runNoShow(reason));
  };

  const runReschedule = async () => {
    if (submitting) return;
    setActionErr(null);
    setSubmitting(true);
    const res = await rescheduleBooking(booking.id, {
      date: rescheduleDate,
      startTime: rescheduleTime,
      durationHours: rescheduleDuration,
      overrideOperatingHours: overrideHours,
    }).finally(() => setSubmitting(false));
    if (!res.ok) setActionErr(res.error ?? 'Could not reschedule booking.');
  };
  const onReschedule = () => {
    const next = tryCombineDateAndTime(rescheduleDate, rescheduleTime);
    if (!next) return setActionErr('That local start time does not exist. Choose another time.');
    confirmAction(
      'Move this booking?',
      `From ${fmtDateLong(booking.startTime)}, ${fmtTime(booking.startTime)} to ${fmtDateLong(next)}, ${fmtTime(next)}${overrideHours ? ', ignoring opening hours' : ''}. The player will be notified.`,
      'Move booking',
      () => void runReschedule(),
      false,
    );
  };

  // Offer the day's opening hours, with times that are taken greyed out.
  const dayHours = operatingHoursForDate(operatingHours, rescheduleDate);
  const rescheduleSlots = overrideHours || dayHours.isClosed ? undefined : timeSlotsForOperatingHours(dayHours);
  const takenSlots = (rescheduleSlots ?? timeSlots()).filter((slot) => {
    const from = tryCombineDateAndTime(rescheduleDate, slot);
    if (!from) return true;
    // eslint-disable-next-line react-hooks/purity -- current-time read to grey out past times
    if (from.getTime() <= Date.now()) return true;
    return booking.usesMainCourt && hasCourtConflict(
      { startTime: from.toISOString(), endTime: calculateEndTime(from, rescheduleDuration).toISOString(), usesMainCourt: true, courtHalf: booking.courtHalf ?? 'full' },
      occupancy.filter((o) => o.id !== booking.id),
      courtBlocks,
    );
  });

  const rows: { label: string; value: string }[] = [
    { label: 'Type', value: booking.bookingType === 'court' ? 'Court' : 'Coach' },
    { label: 'Sport', value: booking.sportType === 'basketball' ? 'Basketball' : 'Tennis' },
    ...(booking.bookingType === 'court'
      ? [{ label: 'Court', value: booking.courtHalf && booking.courtHalf !== 'full' ? 'Half court (shared)' : 'Main Court' }]
      : []),
    { label: 'Date', value: fmtDateLong(booking.startTime) },
    { label: 'Time', value: `${fmtTime(booking.startTime)} – ${fmtTime(booking.endTime)}` },
    { label: 'Duration', value: formatDuration(booking.durationMinutes / 60) },
    ...(booking.bookingType === 'court' ? [{ label: 'Rate', value: peak ? 'Peak (from 4 PM)' : 'Off-peak' }] : []),
    { label: 'Ball machine', value: booking.ballMachine ? 'Yes' : 'No' },
    { label: 'Free reward', value: booking.isFreeReward ? 'Yes' : 'No' },
    { label: 'No-show', value: booking.noShow ? 'Yes' : 'No' },
    { label: 'Booked on', value: booking.createdAt ? fmtDateLong(booking.createdAt) : '—' },
  ];

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 50 + keyboardInset, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin'))} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: COLORS.card,
                borderWidth: 1,
                borderColor: COLORS.cardBorder,
              }}
            >
              <ArrowLeft size={20} color={COLORS.text} />
            </View>
          </Pressable>
          <Text style={{ color: COLORS.text, fontSize: 22, fontWeight: '900' }}>Booking details</Text>
        </View>

        {/* The booking itself, with admin actions. */}
        <Animated.View entering={FadeInDown.duration(350)}>
          <BookingCard
            booking={booking}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(40).duration(350)} style={{ gap: 10 }}>
          <SectionTitle text="Admin Actions" />
          <GlassCard accent={ADMIN}>
            <View style={{ gap: 12 }}>
              <ErrorBanner message={actionErr} />
              {booking.status === 'cancelled' ? (
                <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>
                  This booking is cancelled{booking.cancelReason ? `: ${booking.cancelReason}` : '.'}
                </Text>
              ) : (
                <>
                  <TextInput
                    value={cancelReason}
                    onChangeText={setCancelReason}
                    maxLength={500}
                    placeholder="Cancellation reason"
                    placeholderTextColor={COLORS.textFaint}
                    style={actionInputStyle()}
                  />
                  <ActionButton
                    label="Cancel Booking"
                    color={COLORS.danger}
                    icon={<X size={16} color={COLORS.danger} />}
                    disabled={submitting || booking.status !== 'confirmed'}
                    onPress={onCancel}
                  />

                  <View style={{ height: 1, backgroundColor: COLORS.cardBorder, marginVertical: 4 }} />
                  <SectionTitle text="Reschedule" />
                  <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                    Move the booking without cancelling it. Conflicts are checked before saving.
                  </Text>
                  <DateSelector value={rescheduleDate} onChange={setRescheduleDate} accent={ADMIN} days={21} />
                  <TimeSlotPicker value={rescheduleTime} onChange={setRescheduleTime} accent={ADMIN} slots={rescheduleSlots} unavailable={takenSlots} />
                  <DurationSelector value={rescheduleDuration} onChange={setRescheduleDuration} accent={ADMIN} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 14 }}>Override Hours</Text>
                      <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>Use only for special admin cases.</Text>
                    </View>
                    <Switch
                      value={overrideHours}
                      onValueChange={setOverrideHours}
                      trackColor={{ false: COLORS.cardBorder, true: `${ADMIN}88` }}
                      thumbColor={overrideHours ? ADMIN : COLORS.textMuted}
                    />
                  </View>
                  <ActionButton
                    label="Reschedule Booking"
                    color={ADMIN}
                    icon={<ChevronRight size={16} color={ADMIN} />}
                    disabled={submitting || booking.status !== 'confirmed' || !!booking.noShow || rescheduleUnchanged}
                    onPress={onReschedule}
                  />
                  {rescheduleUnchanged ? (
                    <Text style={{ color: COLORS.textFaint, fontSize: 12 }}>Pick a different date, time or duration to reschedule.</Text>
                  ) : null}

                  {hasStarted ? (
                    <>
                      <ActionButton
                        label="Mark Completed"
                        color={COLORS.success}
                        icon={<CheckCircle2 size={16} color={COLORS.success} />}
                        disabled={submitting || booking.status === 'completed' || !hasEnded}
                        onPress={onComplete}
                      />
                      {booking.noShow ? (
                        <ActionButton
                          label="Undo No-show"
                          color={ADMIN}
                          icon={<RotateCcw size={16} color={ADMIN} />}
                          disabled={submitting || booking.status !== 'confirmed'}
                          onPress={onUndoNoShow}
                        />
                      ) : (
                        <>
                          <TextInput
                            value={noShowReason}
                            onChangeText={setNoShowReason}
                            maxLength={500}
                            placeholder="No-show reason"
                            placeholderTextColor={COLORS.textFaint}
                            style={actionInputStyle()}
                          />
                          <ActionButton
                            label="Mark No-show"
                            color={COLORS.danger}
                            icon={<UserX size={16} color={COLORS.danger} />}
                            disabled={submitting}
                            onPress={onNoShow}
                          />
                        </>
                      )}
                      <Text style={{ color: COLORS.textFaint, fontSize: 12 }}>
                        Sessions complete on their own a day after they end. If the player didn’t come, mark a no-show.
                      </Text>
                    </>
                  ) : (
                    <Text style={{ color: COLORS.textFaint, fontSize: 12 }}>You can mark a no-show once the session has started.</Text>
                  )}
                </>
              )}
            </View>
          </GlassCard>
        </Animated.View>

        {/* Who booked it → tap through to their profile. */}
        <Animated.View entering={FadeInDown.delay(60).duration(350)} style={{ gap: 10 }}>
          <SectionTitle text="Player" />
          <Pressable
            onPress={() => bookedBy && router.push(`/admin-user?id=${bookedBy.id}`)}
            disabled={!bookedBy}
            style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.99 : 1 }] })}
          >
            <GlassCard accent={ADMIN}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ color: COLORS.text, fontWeight: '800', fontSize: 16 }}>
                    {bookedBy?.name ?? 'Unknown user'}
                  </Text>
                  <Text numberOfLines={1} style={{ color: COLORS.textMuted, fontSize: 13 }}>
                    {bookedBy?.phoneOrEmail ?? '—'}
                  </Text>
                </View>
                {bookedBy ? <ChevronRight size={20} color={COLORS.textMuted} /> : null}
              </View>
            </GlassCard>
          </Pressable>
        </Animated.View>

        {/* Full details. */}
        <Animated.View entering={FadeInDown.delay(120).duration(350)} style={{ gap: 10 }}>
          <SectionTitle text="Details" />
          <GlassCard>
            <View style={{ gap: 12 }}>
              {rows.map((r) => (
                <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ flex: 1, color: COLORS.textMuted, fontSize: 13, paddingRight: 12 }}>{r.label}</Text>
                  <Text style={{ flex: 1, color: COLORS.text, fontSize: 14, fontWeight: '700', textAlign: 'right' }}>
                    {r.value}
                  </Text>
                </View>
              ))}
              <View style={{ height: 1, backgroundColor: COLORS.cardBorder, marginVertical: 4 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1, color: COLORS.text, fontSize: 15, fontWeight: '800' }}>Total</Text>
                <Text style={{ flex: 1, color: ADMIN, fontSize: 20, fontWeight: '900', textAlign: 'right' }}>
                  {booking.isFreeReward && booking.totalPrice === 0 ? 'Free' : formatMoney(booking.totalPrice)}
                </Text>
              </View>
            </View>
          </GlassCard>
        </Animated.View>
      </ScrollView>
    </ScreenContainer>
  );
}

function SectionTitle({ text }: { text: string }) {
  const ADMIN = COLORS.warning;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 4, height: 16, borderRadius: 2, backgroundColor: ADMIN }} />
      <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' }}>
        {text}
      </Text>
    </View>
  );
}

function actionInputStyle() {
  return {
    backgroundColor: COLORS.chip,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
  } as const;
}

function ActionButton({
  label,
  color,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  color: string;
  icon: React.ReactNode;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: `${color}66`,
        backgroundColor: `${color}18`,
      })}
    >
      {icon}
      <Text style={{ color, fontWeight: '900', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}
