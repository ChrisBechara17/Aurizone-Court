import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarRange, Gift, Rocket, Users } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlassCard } from '@/components/GlassCard';
import { SportModeCard } from '@/components/SportModeCard';
import { DateSelector } from '@/components/DateSelector';
import { TimeSlotPicker } from '@/components/TimeSlotPicker';
import { DurationSelector } from '@/components/DurationSelector';
import { PriceSummaryCard } from '@/components/PriceSummaryCard';
import { BookingBar } from '@/components/BookingBar';
import { ConfirmationModal } from '@/components/ConfirmationModal';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Toggle } from '@/components/Toggle';
import { COLORS, sportAccent, sportLabel } from '@/constants/colors';
import { SportType } from '@/models';
import { useAppStore, useThemeName } from '@/store/useAppStore';
import { CreateResult } from '@/services/bookingService';
import {
  calculateEndTime,
  fitsVenueOperatingWindow,
  fmtDate,
  fmtTime,
  formatDuration,
  isPeakStart,
  operatingHoursForDate,
  timeSlotsForOperatingHours,
  venueDateKey,
  tryCombineDateAndTime,
  venueCalendarDateFromParam,
  venueToday,
} from '@/utils/dateUtils';
import { ALLOWED_DURATIONS, courtRate } from '@/constants/prices';
import { availableHalfSide, hasCourtConflict } from '@/utils/conflictUtils';
import { computeLoyalty, computeLoyaltyFromTransactions } from '@/utils/loyalty';
import { computeStanding } from '@/utils/accountStanding';
import { useDayRollover } from '@/hooks/useDayRollover';
import { RefreshNotice } from '@/components/RefreshNotice';
import { formatMoney } from '@/utils/money';
import { useBottomNavigationMetrics } from '@/hooks/useBottomNavigationMetrics';

export default function BookScreen() {
  useThemeName();
  const router = useRouter();
  const { barHeight } = useBottomNavigationMetrics();
  const [bookingBarHeight, setBookingBarHeight] = useState(80);
  const params = useLocalSearchParams<{ sport?: string; date?: string; time?: string; duration?: string; req?: string }>();
  const bookCourt = useAppStore((s) => s.bookCourt);
  const user = useAppStore((s) => s.user);
  const bookings = useAppStore((s) => s.bookings); // the user's own bookings
  const occupancy = useAppStore((s) => s.occupancy); // everyone's busy slots (times only)
  const myBookings = bookings.filter((b) => b.userId === user?.id);
  const courtBlocks = useAppStore((s) => s.courtBlocks);
  const pricing = useAppStore((s) => s.pricing); // admin-set rates
  const loyaltySettings = useAppStore((s) => s.loyaltySettings);
  const loyaltyTransactions = useAppStore((s) => s.loyaltyTransactions);
  const operatingHours = useAppStore((s) => s.operatingHours);
  const supportPhone = useAppStore((s) => s.supportPhone);

  // Primary sport is tennis; basketball only when explicitly requested.
  const initialSport: SportType = params.sport === 'basketball' ? 'basketball' : 'tennis';
  const [sport, setSport] = useState<SportType>(initialSport);

  const [date, setDate] = useState<Date>(() => venueCalendarDateFromParam(params.date));
  // Null after a booking goes through: nothing is chosen until the player picks.
  const [time, setTime] = useState<string | null>(params.time ?? '18:00');
  useDayRollover(date, setDate, true);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [duration, setDuration] = useState<number>(() => durationFromParam(params.duration) ?? 1);
  const [useFree, setUseFree] = useState(false);
  const [ballMachine, setBallMachine] = useState(false);
  const [halfCourt, setHalfCourt] = useState(false);

  const [error, setError] = useState<string | null>(null);

  // B2: this tab stays mounted, so a tap elsewhere (Home, the court schedule)
  // only changes the params. Each tap carries a new `req`; apply its choices.
  // Adjust during render when it changes, instead of in an effect.
  const [prevReq, setPrevReq] = useState(params.req);
  const applyingRequest = params.req !== prevReq;
  if (applyingRequest) {
    setPrevReq(params.req);
    if (params.sport === 'basketball' || params.sport === 'tennis') setSport(params.sport);
    if (params.date) setDate(venueCalendarDateFromParam(params.date));
    if (params.time) setTime(params.time);
    const requested = durationFromParam(params.duration);
    if (requested) setDuration(requested);
  }
  const [result, setResult] = useState<CreateResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // An error is about the choice that caused it, so a new choice clears it.
  const choice = [sport, venueDateKey(date), time, duration, halfCourt, ballMachine, useFree].join('|');
  const [prevChoice, setPrevChoice] = useState(choice);
  if (choice !== prevChoice) {
    setPrevChoice(choice);
    setError(null);
  }

  // Ball machine is a tennis-only paid add-on.
  const machineActive = sport === 'tennis' && ballMachine;
  // Half court is a basketball-only option (leaves the other half free for others).
  const half = sport === 'basketball' && halfCourt;

  const myTransactions = loyaltyTransactions.filter((tx) => tx.userId === user?.id);
  const loyalty = myTransactions.length > 0
    ? computeLoyaltyFromTransactions(myTransactions, myBookings)
    : computeLoyalty(myBookings, loyaltySettings);
  const freeRedeemable = loyalty.availableFree > 0;
  const isFree = useFree && freeRedeemable;
  const dayHours = operatingHoursForDate(operatingHours, date);
  const daySlots = useMemo(() => {
    const slots = timeSlotsForOperatingHours(dayHours);
    if (venueDateKey(date) !== venueDateKey(venueToday())) return slots;
    return slots.filter((slot) => {
      const instant = tryCombineDateAndTime(date, slot);
      return instant !== null && instant.getTime() > nowTick;
    });
  }, [dayHours, date, nowTick]);

  useFocusEffect(useCallback(() => {
    setNowTick(Date.now());
    const timer = setInterval(() => setNowTick(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []));

  // Snap the selected time into the day's valid slots. Adjust during render
  // (converges: after the snap, `time` is one of daySlots).
  if (!applyingRequest && time !== null && daySlots.length > 0 && !daySlots.includes(time)) setTime(daySlots[0]);
  const selectedTime = time === null || daySlots.includes(time) ? time : daySlots[0] ?? null;

  // Booking policy: disabled accounts (3+ no-shows) are blocked here. The server
  // enforces the cap on upcoming bookings (see supabase/booking-limits.sql).
  const standing = computeStanding(myBookings, user?.isAdmin);
  const blockReason = standing.disabled
    ? `Your account is blocked after 3 no-shows. Call the venue on ${supportPhone}.`
    : null;

  const accent = sportAccent(sport);
  // Peak pricing is decided by the START time (≥ 4 PM = peak). The server
  // re-computes this authoritatively; here it drives the live estimate.
  const selectedInstant = selectedTime ? tryCombineDateAndTime(date, selectedTime) : null;
  const peak = selectedInstant ? isPeakStart(selectedInstant) : false;
  const price = courtRate(pricing, sport, half, peak);

  // Compute unavailable start times for the chosen date + duration.
  // Full/tennis needs the whole court free; a half booking just needs one side.
  const unavailable = useMemo(() => {
    return daySlots.filter((slot) => {
      if (!fitsVenueOperatingWindow(date, slot, duration, dayHours)) return true;
      const instant = tryCombineDateAndTime(date, slot);
      if (!instant) return true;
      const start = instant.toISOString();
      const end = calculateEndTime(instant, duration).toISOString();
      if (half) {
        return availableHalfSide(start, end, occupancy, courtBlocks) === null;
      }
      return hasCourtConflict(
        { startTime: start, endTime: end, usesMainCourt: true, courtHalf: 'full' },
        occupancy,
        courtBlocks,
      );
    });
  }, [date, duration, occupancy, courtBlocks, half, dayHours, daySlots]);

  // While saving, the slot turns busy because of this very booking.
  const timeTaken = !submitting && selectedTime !== null && unavailable.includes(selectedTime);
  const start = selectedInstant;
  const end = start ? calculateEndTime(start, duration) : null;
  const machineCost = machineActive ? pricing.ballMachineRate * duration : 0;
  // Free reward covers the court; the ball-machine add-on is still charged.
  const total = Math.round((isFree ? machineCost : price * duration + machineCost) * 100) / 100;

  // State updates land a render later, so a fast double tap needs a ref.
  const inFlight = useRef(false);

  const onConfirm = async () => {
    if (inFlight.current) return;
    setError(null);
    if (!selectedTime || !start) return setError('No times left today. Pick another day.');
    // Policy checks only surface when the user actually tries to book.
    if (blockReason) {
      setError(blockReason);
      return;
    }
    if (!fitsVenueOperatingWindow(date, selectedTime, duration, dayHours)) {
      setError(dayHours.isClosed ? 'The court is closed that day.' : 'That time is outside opening hours.');
      return;
    }
    // B1: no booking a slot that has already started/passed (the server rejects
    // it too — see supabase/harden-booking-integrity.sql — this is the friendly
    // first line of defense that also stops loyalty farming from past bookings).
    // eslint-disable-next-line react-hooks/purity -- intentional current-time read inside a submit handler path guarding against past-start bookings
    if (start.getTime() <= Date.now()) {
      setError('Pick a start time in the future.');
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    try {
      const res = await bookCourt({
        sportType: sport,
        date,
        startTime: selectedTime,
        durationHours: duration,
        repeatWeekly: false,
        repeatCount: 1,
        useFreeSession: isFree,
        ballMachine: machineActive,
        halfCourt: half,
      });
      if (!res.ok && res.created.length === 0) {
        setError(res.error ?? 'That time is taken. Pick another.');
        return;
      }
      // Clear the choice, or the page would warn that the time is taken, by you.
      setTime(null);
      setResult(res);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      {/* No horizontal padding — each section adds its own 20px so the sport cards
          can go edge-to-edge (a negative margin would be clipped on Android). */}
      <ScrollView contentContainerStyle={{ paddingTop: 20, paddingBottom: barHeight + bookingBarHeight + 24, gap: 18 }} showsVerticalScrollIndicator={false}>
        <Text style={{ color: COLORS.text, fontSize: 26, fontWeight: '900', paddingHorizontal: 20 }}>Book the Court</Text>

        <RefreshNotice inset={20} />

        {/* Sport */}
        <View style={{ gap: 12, paddingHorizontal: 20 }}>
          <SportModeCard sport="tennis" selected={sport === 'tennis'} onPress={() => setSport('tennis')} />
          <SportModeCard sport="basketball" selected={sport === 'basketball'} onPress={() => setSport('basketball')} />
        </View>

        {/* Date */}
        <View style={{ gap: 10, paddingHorizontal: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label text="Date" />
            <Pressable
              onPress={() => router.push('/availability')}
              hitSlop={14}
              accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, opacity: pressed ? 0.6 : 1 })}
            >
              <CalendarRange size={15} color={accent} />
              <Text style={{ color: accent, fontSize: 13, fontWeight: '700' }}>View schedule</Text>
            </Pressable>
          </View>
          <DateSelector value={date} onChange={setDate} accent={accent} />
        </View>

        {/* Time */}
        <View style={{ gap: 10, paddingHorizontal: 20 }}>
          <Label text="Start time" />
          {dayHours.isClosed ? (
            <ErrorBanner message="The court is closed that day." />
          ) : daySlots.length === 0 ? (
            <ErrorBanner message="No times left today. Pick another day." />
          ) : (
            <TimeSlotPicker value={time} onChange={setTime} accent={accent} unavailable={unavailable} slots={daySlots} />
          )}
          {timeTaken && selectedTime ? (
            <ErrorBanner
              message={
                !fitsVenueOperatingWindow(date, selectedTime, duration, dayHours)
                  ? 'This duration would run past closing time.'
                  : half
                  ? 'Both halves of the court are booked at this time.'
                  : 'The court is already booked at this time.'
              }
            />
          ) : null}
        </View>

        {/* Duration */}
        <View style={{ gap: 10, paddingHorizontal: 20 }}>
          <Label text="Duration" />
          <DurationSelector value={duration} onChange={setDuration} accent={accent} />
        </View>

        {/* Half court — basketball only (share the court with another group) */}
        {sport === 'basketball' ? (
          <GlassCard accent={half ? COLORS.basketball : undefined} style={{ marginHorizontal: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Users size={20} color={COLORS.basketball} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 15 }}>Half court 🏀</Text>
                  <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                    Share the court — another group can book the other half · {formatMoney(courtRate(pricing, 'basketball', true, peak))}/hr
                  </Text>
                </View>
              </View>
              <Toggle label="Half court" value={halfCourt} onValueChange={setHalfCourt} activeColor={COLORS.basketball} />
            </View>
          </GlassCard>
        ) : null}

        {/* Ball machine — tennis only */}
        {sport === 'tennis' ? (
          <GlassCard accent={machineActive ? COLORS.tennis : undefined} style={{ marginHorizontal: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Rocket size={20} color={COLORS.tennis} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 15 }}>Ball machine 🎾</Text>
                  <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                    Automatic ball launcher · +{formatMoney(pricing.ballMachineRate)}/hr
                  </Text>
                </View>
              </View>
              <Toggle label="Ball machine" value={ballMachine} onValueChange={setBallMachine} activeColor={COLORS.tennis} />
            </View>
          </GlassCard>
        ) : null}

        {/* Redeem a free session (loyalty reward) */}
        {loyalty.availableFree > 0 ? (
          <GlassCard accent={isFree ? COLORS.success : undefined} style={{ marginHorizontal: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Gift size={20} color={COLORS.success} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 15 }}>Use a free session</Text>
                  <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                    {loyalty.availableFree} reward{loyalty.availableFree > 1 ? 's' : ''} available
                  </Text>
                </View>
              </View>
              <Toggle
                label="Use a free session"
                value={isFree}
                onValueChange={setUseFree}
                disabled={!freeRedeemable}
                activeColor={COLORS.success}
              />
            </View>
          </GlassCard>
        ) : null}

        {/* Summary */}
        <View style={{ paddingHorizontal: 20, gap: 18 }}>
        {start && end ? <PriceSummaryCard
          accent={isFree ? COLORS.success : accent}
          rows={[
            { label: 'Sport', value: sport === 'basketball' ? 'Basketball' : 'Tennis', highlight: true },
            { label: 'Court', value: half ? 'Half court (shared)' : 'Main Court', highlight: half },
            { label: 'Date', value: fmtDate(start) },
            { label: 'Start time', value: fmtTime(start) },
            { label: 'End time', value: fmtTime(end) },
            { label: 'Duration', value: formatDuration(duration) },
            { label: 'Rate', value: peak ? 'Peak (from 4 PM)' : 'Off-peak', highlight: peak },
            { label: 'Price per hour', value: formatMoney(price) },
            ...(machineActive
              ? [{ label: 'Ball machine', value: `+${formatMoney(pricing.ballMachineRate)}/hr`, highlight: true }]
              : []),
            ...(isFree ? [{ label: 'Reward applied', value: 'Free court', highlight: true }] : []),
          ]}
          total={isFree && total === 0 ? 'Free' : formatMoney(total)}
        /> : null}

        </View>
      </ScrollView>

      <BookingBar
        bottom={barHeight}
        title={start ? `${fmtDate(start)} · ${fmtTime(start)}` : 'Pick a time'}
        detail={!start ? 'Choose when you want to play' : timeTaken ? 'Not available, pick another time' : `${sportLabel(sport)} · ${formatDuration(duration)}`}
        total={start && !timeTaken ? (isFree && total === 0 ? 'Free' : formatMoney(total)) : null}
        accent={accent}
        error={error}
        loading={submitting}
        disabled={!selectedTime || timeTaken}
        onConfirm={onConfirm}
        onHeight={setBookingBarHeight}
      />

      {/* Success modal */}
      <ConfirmationModal
        visible={!!result}
        accent={accent}
        title="Booking confirmed!"
        message="Your Main Court slot is locked in. See you on court!"
        confirmLabel="See my bookings"
        onClose={() => {
          setResult(null);
          router.push('/(tabs)/bookings');
        }}
      />
    </ScreenContainer>
  );
}

function durationFromParam(value: string | undefined): number | null {
  return ALLOWED_DURATIONS.find((d) => String(d) === value) ?? null;
}

function Label({ text }: { text: string }) {
  return <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>{text}</Text>;
}
