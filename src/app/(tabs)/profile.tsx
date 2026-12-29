import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  BookOpen,
  ChevronRight,
  Eye,
  EyeOff,
  Gift,
  FileText,
  LifeBuoy,
  LogOut,
  Phone,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Ticket,
} from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ScreenContainer } from '@/components/ScreenContainer';
import { PRIVACY_URL, SUPPORT_URL } from '@/constants/links';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { callNumber, openLink } from '@/utils/openLink';
import { MenuRow } from '@/components/MenuRow';
import { GlassCard } from '@/components/GlassCard';
import { LoyaltyCard } from '@/components/LoyaltyCard';
import { Toggle } from '@/components/Toggle';
import { ErrorBanner } from '@/components/ErrorBanner';
import { COLORS, onAccent } from '@/constants/colors';
import { useAppStore, useThemeName } from '@/store/useAppStore';
import { computeLoyalty, computeLoyaltyFromTransactions } from '@/utils/loyalty';
import { computeStanding } from '@/utils/accountStanding';
import { REMINDER_LEAD_MINUTES } from '@/services/notificationService';
import { useBottomNavigationMetrics } from '@/hooks/useBottomNavigationMetrics';

export default function ProfileScreen() {
  const router = useRouter();
  const { contentBottomPadding } = useBottomNavigationMetrics();
  const user = useAppStore((s) => s.user);
  const allBookings = useAppStore((s) => s.bookings);
  const logout = useAppStore((s) => s.logout);
  const deleteAccount = useAppStore((s) => s.deleteAccount);
  const notifications = useAppStore((s) => s.notifications);
  const loyaltyTransactions = useAppStore((s) => s.loyaltyTransactions);
  const remindersEnabled = useAppStore((s) => s.remindersEnabled);
  const setRemindersEnabled = useAppStore((s) => s.setRemindersEnabled);
  const loyaltySettings = useAppStore((s) => s.loyaltySettings);
  const theme = useThemeName();
  const setTheme = useAppStore((s) => s.setTheme);
  const isLight = theme === 'light';
  const [showEmail, setShowEmail] = useState(false);
  const [accountErr, setAccountErr] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const pushStatus = useAppStore((s) => s.pushStatus);
  const loggingOut = useRef(false);
  const keyboardInset = useKeyboardInset();
  const supportPhone = useAppStore((s) => s.supportPhone);
  const [deleteText, setDeleteText] = useState('');
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const bookings = allBookings.filter((b) => b.userId === user?.id);
  const myTransactions = loyaltyTransactions.filter((tx) => tx.userId === user?.id);
  const loyalty = myTransactions.length > 0
    ? computeLoyaltyFromTransactions(myTransactions, bookings)
    : computeLoyalty(bookings, loyaltySettings);
  const standing = computeStanding(bookings, user?.isAdmin);

  const initials = (user?.name ?? 'P')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const onLogout = async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    await logout().finally(() => { loggingOut.current = false; });
    router.replace('/auth');
  };

  const onDeleteAccount = () => {
    setDeleteText('');
    setAccountErr(null);
    setDeleteOpen(true);
  };

  const confirmDeleteAccount = async () => {
    if (deleteText !== 'DELETE') return;
    setDeletingAccount(true);
    const res = await deleteAccount();
    setDeletingAccount(false);
    if (!res.ok) {
      setAccountErr(res.error ?? 'Could not delete account.');
      return;
    }
    setDeleteOpen(false);
    router.replace('/auth');
  };

  const unreadNotifications = notifications.filter((n) => !n.readAt).length;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: contentBottomPadding, gap: 18 }} showsVerticalScrollIndicator={false}>
        <Text style={{ color: COLORS.text, fontSize: 26, fontWeight: '900' }}>Profile</Text>

        <Animated.View entering={FadeInDown.duration(400)}>
          <GlassCard>
            <View style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <LinearGradient
                  colors={[COLORS.neon, COLORS.coach]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: onAccent(COLORS.neon), fontWeight: '900', fontSize: 24 }}>{initials}</Text>
                </LinearGradient>
                <View style={{ flex: 1, gap: 7 }}>
                  <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 20 }}>{user?.name ?? 'Player'}</Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      alignSelf: 'flex-start',
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 999,
                      backgroundColor: `${loyalty.tier.color}1f`,
                      borderWidth: 1,
                      borderColor: `${loyalty.tier.color}55`,
                    }}
                  >
                    <Sparkles size={12} color={loyalty.tier.color} />
                    <Text style={{ color: loyalty.tier.color, fontSize: 12, fontWeight: '800' }}>
                      {loyalty.tier.name} Member
                    </Text>
                  </View>
                </View>
              </View>

              {/* Email is hidden by default — tap to reveal. */}
              <Pressable
                onPress={() => setShowEmail((v) => !v)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderRadius: 14,
                  backgroundColor: COLORS.chip,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Mail size={15} color={COLORS.textMuted} />
                  <Text style={{ color: COLORS.textMuted, fontSize: 13 }} numberOfLines={1}>
                    {showEmail ? user?.phoneOrEmail ?? '—' : maskEmail(user?.phoneOrEmail)}
                  </Text>
                </View>
                {showEmail ? (
                  <EyeOff size={16} color={COLORS.textFaint} />
                ) : (
                  <Eye size={16} color={COLORS.textFaint} />
                )}
              </Pressable>
            </View>
          </GlassCard>
        </Animated.View>

        {/* Account standing (no-show strikes). Admins don't collect strikes. */}
        {!user?.isAdmin ? <Animated.View entering={FadeInDown.delay(60).duration(400)} style={{ gap: 10 }}>
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>Account Standing</Text>
          <GlassCard accent={standing.disabled ? COLORS.danger : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ color: standing.disabled ? COLORS.danger : COLORS.text, fontWeight: '800', fontSize: 15 }}>
                  {standing.disabled ? 'Account blocked' : standing.strikes === 0 ? 'Good standing' : 'Warnings active'}
                </Text>
                <Text style={{ color: COLORS.textMuted, fontSize: 12, marginTop: 2 }}>
                  {standing.disabled
                    ? 'Blocked after 3 no-shows. Call the venue to book again.'
                    : `${standing.strikes} of ${standing.maxStrikes} no-show strikes. 3 block your account.`}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {Array.from({ length: standing.maxStrikes }, (_, i) => {
                  const filled = i < standing.strikes;
                  return (
                    <View
                      key={i}
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 999,
                        backgroundColor: filled ? '#000' : 'transparent',
                        borderWidth: 1.5,
                        borderColor: filled ? COLORS.text : COLORS.cardBorder,
                      }}
                    />
                  );
                })}
              </View>
            </View>
          </GlassCard>
        </Animated.View> : null}

        {/* Loyalty / rewards section */}
        <Animated.View entering={FadeInDown.delay(80).duration(400)} style={{ gap: 10 }}>
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>RizeON Rewards</Text>
          <LoyaltyCard loyalty={loyalty} onPress={() => router.push('/loyalty')} />
        </Animated.View>

        {user?.isAdmin ? (
          <Animated.View entering={FadeInDown.delay(110).duration(400)}>
            <Pressable onPress={() => router.push('/admin')} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.99 : 1 }] })}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  padding: 16,
                  borderRadius: 20,
                  backgroundColor: `${COLORS.warning}1f`,
                  borderWidth: 1,
                  borderColor: `${COLORS.warning}66`,
                }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: `${COLORS.warning}33`,
                  }}
                >
                  <ShieldCheck size={22} color={COLORS.warning} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 15 }}>Admin Dashboard</Text>
                  <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>Manage bookings & block court time</Text>
                </View>
                <ChevronRight size={20} color={COLORS.warning} />
              </View>
            </Pressable>
          </Animated.View>
        ) : null}

        <View style={{ gap: 12 }}>
          <MenuRow
            Icon={Gift}
            color={loyalty.tier.color}
            label="Rewards & Loyalty"
            sub={`${loyalty.tier.name} · ${loyalty.points} pts`}
            onPress={() => router.push('/loyalty')}
          />
          <MenuRow
            Icon={Ticket}
            color={COLORS.neon}
            label="My Bookings"
            onPress={() => router.push('/(tabs)/bookings')}
          />
          <MenuRow
            Icon={Bell}
            color={unreadNotifications > 0 ? COLORS.neon : COLORS.textMuted}
            label="Notifications"
            sub={unreadNotifications > 0 ? `${unreadNotifications} unread` : 'All caught up'}
            onPress={() => router.push('/notifications' as any)}
          />
          <MenuRow
            Icon={BookOpen}
            color={COLORS.tennis}
            label="Court Rules"
            onPress={() => router.push('/rules')}
          />
          <MenuRow Icon={Phone} color={COLORS.success} label="Call the Venue" sub={supportPhone} onPress={() => callNumber(supportPhone)} />
          <MenuRow Icon={LifeBuoy} color={COLORS.neon} label="Help & Support" onPress={() => openLink(SUPPORT_URL)} />
          <MenuRow Icon={FileText} color={COLORS.textMuted} label="Privacy Policy" onPress={() => openLink(PRIVACY_URL)} />
        </View>

        {/* Settings */}
        <Animated.View entering={FadeInDown.delay(160).duration(400)} style={{ gap: 10 }}>
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>Settings</Text>
          <GlassCard>
            <View style={{ gap: 18 }}>
              {/* Appearance — light / dark theme */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isLight ? `${COLORS.warning}26` : `${COLORS.neon}1f`,
                    }}
                  >
                    {isLight ? <Sun size={20} color={COLORS.warning} /> : <Moon size={20} color={COLORS.neon} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 15 }}>Appearance</Text>
                    <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                      {isLight ? 'Light mode' : 'Dark mode'}
                    </Text>
                  </View>
                </View>
                <Toggle
                  label="Light mode"
                  value={isLight}
                  onValueChange={(v) => void setTheme(v ? 'light' : 'dark')}
                  activeColor={COLORS.warning}
                />
              </View>

              <View style={{ height: 1, backgroundColor: COLORS.cardBorder }} />

              {/* Booking reminders */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: COLORS.chip,
                    }}
                  >
                    <Bell size={20} color={COLORS.neon} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: COLORS.text, fontWeight: '700', fontSize: 15 }}>Booking Reminders</Text>
                    <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                      {remindersEnabled && pushStatus.supported && !pushStatus.token && /permission|denied/i.test(pushStatus.reason)
                        ? 'Turn on notifications for RizeON in your phone settings'
                        : `Notify me ${REMINDER_LEAD_MINUTES} min before each session`}
                    </Text>
                  </View>
                </View>
                <Toggle
                  label="Booking reminders"
                  value={remindersEnabled}
                  onValueChange={(v) => void setRemindersEnabled(v)}
                  activeColor={COLORS.neon}
                />
              </View>
            </View>
          </GlassCard>
        </Animated.View>

        <View style={{ gap: 10 }}>
          <ErrorBanner message={accountErr} />

          <Pressable
            onPress={onDeleteAccount}
            disabled={deletingAccount}
            style={({ pressed }) => ({ opacity: pressed || deletingAccount ? 0.7 : 1 })}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                paddingVertical: 16,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: `${COLORS.danger}66`,
                backgroundColor: `${COLORS.danger}14`,
                overflow: 'hidden',
              }}
            >
              <Trash2 size={18} color={COLORS.danger} />
              <Text style={{ color: COLORS.danger, fontWeight: '800', fontSize: 15 }}>
                {deletingAccount ? 'Deleting Account...' : 'Delete Account'}
              </Text>
            </View>
          </Pressable>

          <Pressable onPress={onLogout} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                paddingVertical: 16,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: `${COLORS.cardBorder}`,
                backgroundColor: COLORS.chip,
                overflow: 'hidden',
              }}
            >
              <LogOut size={18} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, fontWeight: '800', fontSize: 15 }}>Log Out</Text>
            </View>
          </Pressable>
        </View>

        <Text style={{ color: COLORS.textFaint, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
          RizeON · v{appVersion}
        </Text>
      </ScrollView>

      <Modal visible={deleteOpen} transparent animationType="fade" onRequestClose={() => setDeleteOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 22, paddingBottom: 22 + keyboardInset, backgroundColor: 'rgba(0,0,0,0.78)' }}>
          <View
            style={{
              borderRadius: 20,
              padding: 18,
              backgroundColor: COLORS.bg700,
              borderWidth: 1,
              borderColor: `${COLORS.danger}66`,
              gap: 14,
              shadowColor: '#000',
              shadowOpacity: 0.45,
              shadowRadius: 24,
              shadowOffset: { width: 0, height: 12 },
              elevation: 16,
            }}
          >
            <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: '900' }}>Delete account?</Text>
            <Text style={{ color: COLORS.textMuted, fontSize: 13, lineHeight: 19 }}>
              This permanently deletes your account, bookings, points and free sessions. Type DELETE to confirm.
            </Text>
            <TextInput
              value={deleteText}
              onChangeText={(value) => {
                setDeleteText(value);
                if (accountErr) setAccountErr(null);
              }}
              autoCapitalize="characters"
              placeholder="DELETE"
              placeholderTextColor={COLORS.textFaint}
              style={{
                backgroundColor: COLORS.bg800,
                borderWidth: 1,
                borderColor: deleteText === 'DELETE' ? COLORS.danger : COLORS.cardBorder,
                borderRadius: 14,
                paddingHorizontal: 14,
                paddingVertical: 12,
                color: COLORS.text,
                fontSize: 15,
                fontWeight: '800',
              }}
            />
            <ErrorBanner message={accountErr} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => setDeleteOpen(false)}
                disabled={deletingAccount}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 14, backgroundColor: COLORS.bg800 }}
              >
                <Text style={{ color: COLORS.text, fontWeight: '800' }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={confirmDeleteAccount}
                disabled={deleteText !== 'DELETE' || deletingAccount}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  paddingVertical: 13,
                  borderRadius: 14,
                  backgroundColor: deleteText === 'DELETE' ? `${COLORS.danger}2b` : COLORS.bg800,
                  borderWidth: 1,
                  borderColor: deleteText === 'DELETE' ? `${COLORS.danger}66` : COLORS.cardBorder,
                  opacity: deleteText === 'DELETE' && !deletingAccount ? 1 : 0.45,
                }}
              >
                <Text style={{ color: COLORS.danger, fontWeight: '900' }}>
                  {deletingAccount ? 'Deleting...' : 'Delete'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

/** Obscure the email until the user taps to reveal it (e.g. "ch•••••@gmail.com"). */
function maskEmail(email?: string): string {
  if (!email) return '—';
  const [userPart, domain] = email.split('@');
  if (!domain) return '•'.repeat(Math.max(4, email.length));
  const head = userPart.slice(0, Math.min(2, userPart.length));
  return `${head}${'•'.repeat(Math.max(3, userPart.length - head.length))}@${domain}`;
}
