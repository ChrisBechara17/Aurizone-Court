import { Booking, LoyaltySettings, LoyaltyTierPerks, LoyaltyTransaction } from '@/models';
import { COLORS } from '@/constants/colors';

// ---------------------------------------------------------------------------
// RizeON Rewards calculations used to present the server-backed loyalty state.
// Booking-history calculations remain as an offline fallback when the ledger
// has not loaded yet.
// ---------------------------------------------------------------------------

/** The bright tier colours vanish on the light theme, so it gets darker ones. */
const themed = (dark: string, light: string) => (COLORS.statusBar === 'dark' ? light : dark);

export interface LoyaltyTier {
  key: 'bronze' | 'silver' | 'gold' | 'platinum';
  name: string;
  min: number; // points needed to reach this tier
  color: string;
  perks: string[];
}

export const TIERS: LoyaltyTier[] = [
  {
    key: 'bronze',
    name: 'Bronze',
    min: 0,
    get color() {
      return themed('#cd7f32', '#8a5520');
    },
    perks: ['Earn points on every booking', 'Birthday surprise session'],
  },
  {
    key: 'silver',
    name: 'Silver',
    min: 200,
    get color() {
      return themed('#c8d0e0', '#5b6478');
    },
    perks: ['Everything in Bronze', '5% off display prices', 'Early access to new slots'],
  },
  {
    key: 'gold',
    name: 'Gold',
    min: 500,
    get color() {
      return themed('#ffd24a', '#8a6500');
    },
    perks: ['Everything in Silver', '1 free coaching add-on / month', 'Priority Main Court booking'],
  },
  {
    key: 'platinum',
    name: 'Platinum',
    min: 1000,
    get color() {
      return themed('#7ad7ff', '#1b6f93');
    },
    perks: ['Everything in Gold', 'Free monthly court hour', 'Dedicated concierge booking'],
  },
];

export const DEFAULT_TIER_PERKS: LoyaltyTierPerks = {
  bronze: TIERS.find((t) => t.key === 'bronze')?.perks ?? [],
  silver: TIERS.find((t) => t.key === 'silver')?.perks ?? [],
  gold: TIERS.find((t) => t.key === 'gold')?.perks ?? [],
  platinum: TIERS.find((t) => t.key === 'platinum')?.perks ?? [],
};

export const DEFAULT_LOYALTY_SETTINGS: LoyaltySettings = {
  firstBookingBonus: 50,
  pointsPerBooking: 10,
  completionBonus: 5,
  noShowPenalty: 20,
};

export const FIRST_BOOKING_BONUS = DEFAULT_LOYALTY_SETTINGS.firstBookingBonus;
export const POINTS_PER_BOOKING = DEFAULT_LOYALTY_SETTINGS.pointsPerBooking;
export const COMPLETION_BONUS = DEFAULT_LOYALTY_SETTINGS.completionBonus;
export const NO_SHOW_POINT_PENALTY = DEFAULT_LOYALTY_SETTINGS.noShowPenalty;

/** Complete this many "good" (finished, non-cancelled) bookings to earn a free session. */
export const GOOD_BOOKINGS_PER_FREE = 10;

/**
 * Does this booking count toward earning a free session?
 *
 * A session counts as soon as it is past its end time — an admin does not have
 * to mark it completed first. Only an explicit admin action removes it: a
 * cancellation, or a no-show flag. Free sessions are redemptions, so they never
 * generate progress toward another one.
 *
 * Mirrors public.free_reward_balance() (supabase/auto-complete-rewards.sql).
 * Keep the two in sync — the server decides whether a redemption is honoured,
 * so a stricter client silently hides rewards the user has actually earned.
 */
export function countsTowardFreeSession(booking: Booking, now = Date.now()): boolean {
  return (
    (booking.status === 'confirmed' || booking.status === 'completed') &&
    !booking.noShow &&
    !booking.isFreeReward &&
    new Date(booking.endTime).getTime() <= now
  );
}

export interface LoyaltyState {
  points: number;
  sessions: number;
  tier: LoyaltyTier;
  nextTier: LoyaltyTier | null;
  pointsToNext: number;
  progress: number; // 0..1 within the current tier band

  // Free-session rewards ("every 10 good bookings = 1 free").
  goodBookings: number; // completed sessions
  earnedFree: number; // total free sessions earned
  redeemedFree: number; // free sessions already used (non-cancelled)
  availableFree: number; // ready to redeem now
  toNextFree: number; // good bookings still needed for the next free
  freeProgress: number; // 0..1 toward the next free session
}

export function computeLoyalty(
  bookings: Booking[],
  settings: LoyaltySettings = DEFAULT_LOYALTY_SETTINGS,
): LoyaltyState {
  const active = bookings
    .filter((b) => (b.status === 'confirmed' || b.status === 'completed') && !b.noShow)
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  const earnedPoints = active.reduce((sum, b, index) => {
    const base = index === 0 ? settings.firstBookingBonus : settings.pointsPerBooking;
    const completion = b.status === 'completed' ? settings.completionBonus : 0;
    return sum + base + completion;
  }, 0);
  const noShowPenalty = bookings.filter((b) => b.noShow && b.status !== 'cancelled').length * settings.noShowPenalty;
  const points = Math.max(0, earnedPoints - noShowPenalty);

  // Highest tier whose threshold we've reached.
  let tier = TIERS[0];
  for (const t of TIERS) if (points >= t.min) tier = t;

  const idx = TIERS.findIndex((t) => t.key === tier.key);
  const nextTier = idx < TIERS.length - 1 ? TIERS[idx + 1] : null;

  const pointsToNext = nextTier ? Math.max(0, nextTier.min - points) : 0;
  const progress = nextTier
    ? Math.min(1, (points - tier.min) / (nextTier.min - tier.min))
    : 1;

  // --- Free-session rewards --------------------------------------------
  const now = Date.now();
  const goodBookings = bookings.filter((b) => countsTowardFreeSession(b, now)).length;
  const earnedFree = Math.floor(goodBookings / GOOD_BOOKINGS_PER_FREE);
  // Redemption is derived from bookings flagged as free (cancelled ones refund automatically).
  const redeemedFree = bookings.filter((b) => b.isFreeReward && b.status !== 'cancelled').length;
  const availableFree = Math.max(0, earnedFree - redeemedFree);
  const towardNext = goodBookings % GOOD_BOOKINGS_PER_FREE;
  const toNextFree = GOOD_BOOKINGS_PER_FREE - towardNext;
  const freeProgress = towardNext / GOOD_BOOKINGS_PER_FREE;

  return {
    points,
    sessions: active.length,
    tier,
    nextTier,
    pointsToNext,
    progress,
    goodBookings,
    earnedFree,
    redeemedFree,
    availableFree,
    toNextFree,
    freeProgress,
  };
}

export function computeLoyaltyFromTransactions(
  transactions: LoyaltyTransaction[],
  bookings: Booking[] = [],
): LoyaltyState {
  const points = Math.max(0, transactions.reduce((sum, tx) => sum + tx.points, 0));

  let tier = TIERS[0];
  for (const t of TIERS) if (points >= t.min) tier = t;

  const idx = TIERS.findIndex((t) => t.key === tier.key);
  const nextTier = idx < TIERS.length - 1 ? TIERS[idx + 1] : null;
  const pointsToNext = nextTier ? Math.max(0, nextTier.min - points) : 0;
  const progress = nextTier
    ? Math.min(1, (points - tier.min) / (nextTier.min - tier.min))
    : 1;

  const now = Date.now();
  const goodBookings = bookings.filter((b) => countsTowardFreeSession(b, now)).length;
  const earnedFree = Math.floor(goodBookings / GOOD_BOOKINGS_PER_FREE);
  const redeemedFree = bookings.filter((b) => b.isFreeReward && b.status !== 'cancelled').length;
  const availableFree = Math.max(0, earnedFree - redeemedFree);
  const towardNext = goodBookings % GOOD_BOOKINGS_PER_FREE;

  return {
    points,
    sessions: bookings.filter((b) => b.status !== 'cancelled' && !b.noShow).length,
    tier,
    nextTier,
    pointsToNext,
    progress,
    goodBookings,
    earnedFree,
    redeemedFree,
    availableFree,
    toNextFree: GOOD_BOOKINGS_PER_FREE - towardNext,
    freeProgress: towardNext / GOOD_BOOKINGS_PER_FREE,
  };
}
