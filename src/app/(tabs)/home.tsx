import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BookOpen,
  CalendarRange,
  ChevronRight,
  GraduationCap,
  Info,
  LucideIcon,
  MapPin,
  ShieldCheck,
} from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ScreenContainer } from '@/components/ScreenContainer';
import { NextFreeCard } from '@/components/NextFreeCard';
import { BookingCard } from '@/components/BookingCard';
import { LoyaltyCard } from '@/components/LoyaltyCard';
import { COLORS } from '@/constants/colors';
import { useAppStore, useThemeName } from '@/store/useAppStore';
import { computeLoyalty, computeLoyaltyFromTransactions } from '@/utils/loyalty';
import { parseISO } from 'date-fns';
import { useBottomNavigationMetrics } from '@/hooks/useBottomNavigationMetrics';
import { bookHref, nextFreeSlot } from '@/utils/freeSlots';
import { fmtCalendarDate, fmtTime, isSameDay, venueToday } from '@/utils/dateUtils';
import { VenueLocationSheet } from '@/components/VenueLocationSheet';

export default function HomeScreen() {
  useThemeName();
  const router = useRouter();
  const { contentBottomPadding } = useBottomNavigationMetrics();
  const user = useAppStore((s) => s.user);
  const allBookings = useAppStore((s) => s.bookings);
  const pricing = useAppStore((s) => s.pricing);
  const loyaltySettings = useAppStore((s) => s.loyaltySettings);
  const loyaltyTransactions = useAppStore((s) => s.loyaltyTransactions);
  const venueLocation = useAppStore((s) => s.venueLocation);
  const occupancy = useAppStore((s) => s.occupancy);
  const courtBlocks = useAppStore((s) => s.courtBlocks);
  const operatingHours = useAppStore((s) => s.operatingHours);
  const [locationOpen, setLocationOpen] = useState(false);

  // Keep the next free time honest while the screen is open.
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []));
  const freeSlot = useMemo(
    () => nextFreeSlot({ occupancy, courtBlocks, operatingHours }, venueToday(), now),
    [occupancy, courtBlocks, operatingHours, now],
  );
  const freeWhen = freeSlot
    ? `${isSameDay(freeSlot.date, venueToday()) ? 'Today' : fmtCalendarDate(freeSlot.date)} at ${fmtTime(freeSlot.start)}`
    : null;
  const bookings = user ? allBookings.filter((b) => b.userId === user.id) : [];
  const myTransactions = loyaltyTransactions.filter((tx) => tx.userId === user?.id);
  const loyalty = myTransactions.length > 0
    ? computeLoyaltyFromTransactions(myTransactions, bookings)
    : computeLoyalty(bookings, loyaltySettings);

  const upcoming = bookings
    // eslint-disable-next-line react-hooks/purity -- current-time read to filter upcoming bookings; re-reads each render as intended
    .filter((b) => b.status === 'confirmed' && !b.noShow && parseISO(b.endTime).getTime() > Date.now())
    .sort((a, b) => parseISO(a.startTime).getTime() - parseISO(b.startTime).getTime());
  // Show the next few upcoming bookings, not just one.
  const nextBookings = upcoming.slice(0, 3);

  return (
    <ScreenContainer>
      {/* No horizontal padding here — sections add their own 20px so the Quick
          Actions cards can go edge-to-edge without a (clipped-on-Android) negative margin. */}
      <ScrollView contentContainerStyle={{ paddingTop: 20, paddingBottom: contentBottomPadding, gap: 18 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <Animated.View entering={FadeInDown.duration(400)} style={{ paddingHorizontal: 20 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
              <Text style={{ color: COLORS.textMuted, fontSize: 14 }}>Welcome back,</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: COLORS.text, fontSize: 26, fontWeight: '900' }}>
                {user?.name ?? 'Player'} 👋
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${venueLocation.name} location`}
              onPress={() => setLocationOpen(true)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: COLORS.card,
                borderWidth: 1,
                borderColor: COLORS.cardBorder,
                maxWidth: 132,
                flexShrink: 1,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <MapPin size={14} color={COLORS.neon} />
              <Text numberOfLines={1} style={{ color: COLORS.text, fontSize: 12, fontWeight: '700', flexShrink: 1 }}>
                {venueLocation.name}
              </Text>
            </Pressable>
          </View>
        </Animated.View>

        {/* Admin banner (admins only) */}
        {user?.isAdmin ? (
          <Animated.View entering={FadeInDown.delay(40).duration(400)} style={{ paddingHorizontal: 20 }}>
            <Pressable onPress={() => router.push('/admin-mfa')} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.99 : 1 }] })}>
              <LinearGradient
                colors={[COLORS.warning, '#ff9d2f']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  borderRadius: 18,
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <ShieldCheck size={22} color="#1b1405" />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#1b1405', fontWeight: '900', fontSize: 15 }}>Admin</Text>
                  <Text style={{ color: 'rgba(27,20,5,0.75)', fontSize: 12, fontWeight: '600' }}>
                    Manage the court
                  </Text>
                </View>
                <ChevronRight size={20} color="#1b1405" />
              </LinearGradient>
            </Pressable>
          </Animated.View>
        ) : null}

        {/* Upcoming bookings (next 3) */}
        {nextBookings.length > 0 ? (
          <Animated.View entering={FadeInDown.delay(80).duration(400)} style={{ gap: 10, paddingHorizontal: 20 }}>
            <SectionTitle title="Your next bookings" />
            {nextBookings.map((b) => <BookingCard key={b.id} booking={b} />)}
          </Animated.View>
        ) : null}

        {/* Book */}
        <Animated.View entering={FadeInDown.delay(110).duration(400)} style={{ paddingHorizontal: 20 }}>
          <NextFreeCard
            when={freeWhen}
            prices={{ tennis: pricing.tennis, basketball: pricing.basketball }}
            onBook={() => freeSlot && router.push(bookHref({ date: freeSlot.date, time: freeSlot.time, durationHours: 1 }))}
            onPickSport={(sport) => router.push(bookHref({ sport }))}
          />
        </Animated.View>

        {/* Loyalty / rewards */}
        <Animated.View entering={FadeInDown.delay(140).duration(400)} style={{ gap: 10, paddingHorizontal: 20 }}>
          <SectionTitle title="Rewards" />
          <LoyaltyCard loyalty={loyalty} onPress={() => router.push('/loyalty')} />
        </Animated.View>

        {/* Links */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)} style={{ paddingHorizontal: 20 }}>
          <View style={{ borderRadius: 18, borderWidth: 1, borderColor: COLORS.cardBorder, backgroundColor: COLORS.card, overflow: 'hidden' }}>
            <LinkRow Icon={CalendarRange} label="Court schedule" sub="See what's free this week" onPress={() => router.push('/availability')} first />
            <LinkRow Icon={GraduationCap} label="Coaches" sub="Private sessions" onPress={() => router.push('/coaches')} />
            <LinkRow Icon={BookOpen} label="Court rules" sub="Good to know before you play" onPress={() => router.push('/rules')} />
          </View>
        </Animated.View>

        {/* Shared court info */}
        <Animated.View entering={FadeInDown.delay(260).duration(400)} style={{ paddingHorizontal: 20 }}>
          <View
            style={{
              flexDirection: 'row',
              gap: 10,
              alignItems: 'flex-start',
              backgroundColor: `${COLORS.neon}14`,
              borderColor: `${COLORS.neon}44`,
              borderWidth: 1,
              borderRadius: 18,
              padding: 14,
            }}
          >
            <Info size={18} color={COLORS.neon} />
            <Text style={{ color: COLORS.text, flex: 1, fontSize: 13, lineHeight: 19 }}>
              Tennis and basketball share one court, so a booked time is taken for both.
            </Text>
          </View>
        </Animated.View>

      </ScrollView>
      <VenueLocationSheet
        visible={locationOpen}
        location={venueLocation}
        onClose={() => setLocationOpen(false)}
      />
    </ScreenContainer>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <Text style={{ color: COLORS.text, fontSize: 17, fontWeight: '800' }}>{title}</Text>;
}

function LinkRow({
  Icon,
  label,
  sub,
  onPress,
  first = false,
}: {
  Icon: LucideIcon;
  label: string;
  sub: string;
  onPress: () => void;
  first?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 62,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: COLORS.cardBorder,
        backgroundColor: pressed ? COLORS.cardStrong : 'transparent',
      })}
    >
      <Icon size={20} color={COLORS.neon} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: COLORS.text, fontWeight: '800', fontSize: 15 }}>{label}</Text>
        <Text numberOfLines={1} style={{ color: COLORS.textMuted, fontSize: 13 }}>{sub}</Text>
      </View>
      <ChevronRight size={18} color={COLORS.textMuted} />
    </Pressable>
  );
}
