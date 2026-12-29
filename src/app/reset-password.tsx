import { useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { usePreventRemove, useRouter } from 'expo-router';
import { Eye, EyeOff, Lock } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlassCard } from '@/components/GlassCard';
import { PrimaryGradientButton } from '@/components/PrimaryGradientButton';
import { ErrorBanner } from '@/components/ErrorBanner';
import { COLORS } from '@/constants/colors';
import { authService } from '@/services/authService';
import { useAppStore } from '@/store/useAppStore';

/**
 * Final step of the forgot-password flow. The recovery code was already
 * verified on the verify-otp screen, so a recovery session is active here.
 */
export default function ResetPassword() {
  const router = useRouter();
  const inputRow = inputRowFor();
  // Set once this screen deliberately navigates away. The ref stops a repeated
  // Back from starting a second sign-out; the state releases the guard below.
  const leaving = useRef(false);
  const [guarded, setGuarded] = useState(true);

  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Abandoning the flow must end the recovery session; otherwise it stays live
  // and silently signs the account in on the next cold start (hydrate() finds it),
  // even though the password was never changed.
  const abandon = async () => {
    if (leaving.current) return;
    leaving.current = true;
    try {
      await authService.signOut();
    } finally {
      leaveTo('/auth');
    }
  };

  // The system Back button and the iOS back swipe must abandon the flow the
  // same way the “Back to Sign in” link does, or the recovery session survives.
  const releaseGuard = usePreventRemove(guarded, () => void abandon());
  const leaveTo = (href: '/auth' | '/(tabs)/home') => {
    leaving.current = true;
    setGuarded(false);
    releaseGuard();
    router.replace(href);
  };

  // Android Back on the first screen closes the app without removing anything,
  // so the guard above never hears about it.
  const abandonRef = useRef(abandon);
  useEffect(() => {
    abandonRef.current = abandon;
  });
  useEffect(() => {
    const backPress = BackHandler.addEventListener('hardwareBackPress', () => {
      void abandonRef.current();
      return true;
    });
    return () => backPress.remove();
  }, []);

  const onSubmit = async () => {
    setError(null);
    if (pw.length < 8) return setError('Password must be at least 8 characters.');
    if (pw !== confirm) return setError('Passwords do not match.');

    setSaving(true);
    let passwordChanged = false;
    try {
    const updated = await authService.updatePassword(pw);
    if (!updated.ok) {
      return setError(updated.error ?? 'Could not update password. Your reset code may have expired.');
    }
    passwordChanged = true;
    // Signed in via the recovery session — sync the app and go home.
    const user = await authService.getCurrentUser();
    if (!user) throw new Error('Profile unavailable after password update.');
    useAppStore.setState({ user });
    await useAppStore.getState().registerPushToken();
    await useAppStore.getState().refresh();
    leaveTo('/(tabs)/home');
    } catch {
      if (passwordChanged) {
        await authService.signOut().catch(() => undefined);
        Alert.alert('Password updated', 'Your password was changed. Please sign in again.');
        leaveTo('/auth');
      } else setError('Could not update password. Please try again.');
    } finally { setSaving(false); }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingBottom: 60, gap: 22 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeInDown.duration(500)} style={{ alignItems: 'center', gap: 14 }}>
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: `${COLORS.neon}1f`,
                borderWidth: 1.5,
                borderColor: `${COLORS.neon}66`,
              }}
            >
              <Lock size={34} color={COLORS.neon} />
            </View>
            <Text style={{ color: COLORS.text, fontSize: 24, fontWeight: '900' }}>Choose a new password</Text>
            <Text style={{ color: COLORS.textMuted, fontSize: 14, textAlign: 'center' }}>
              Your code was verified. Set a new password to finish.
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(150).duration(500)}>
            <GlassCard>
              <View style={{ gap: 18 }}>
                <Labeled label="New password">
                  <View style={inputRow}>
                    <TextInput
                      value={pw}
                      onChangeText={setPw}
                      placeholder="At least 8 characters"
                      placeholderTextColor={COLORS.textFaint}
                      secureTextEntry={!visible}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={{ flex: 1, paddingVertical: 14, color: COLORS.text, fontSize: 15 }}
                    />
                    <Pressable onPress={() => setVisible((v) => !v)} hitSlop={10} style={{ paddingLeft: 10 }}>
                      {visible ? <EyeOff size={20} color={COLORS.textMuted} /> : <Eye size={20} color={COLORS.textMuted} />}
                    </Pressable>
                  </View>
                </Labeled>

                <Labeled label="Confirm password">
                  <TextInput
                    value={confirm}
                    onChangeText={setConfirm}
                    placeholder="Re-enter your password"
                    placeholderTextColor={COLORS.textFaint}
                    secureTextEntry={!visible}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={inputStyleFor()}
                  />
                </Labeled>

                <ErrorBanner message={error} />

                <PrimaryGradientButton label="Update Password" onPress={onSubmit} loading={saving} />
              </View>
            </GlassCard>
          </Animated.View>

          <Pressable onPress={() => void abandon()}>
            <Text style={{ color: COLORS.textMuted, fontSize: 14, textAlign: 'center' }}>
              Back to <Text style={{ color: COLORS.neon, fontWeight: '800' }}>Sign in</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

// Built at render time so the input colors follow the active light/dark theme.
const inputStyleFor = () =>
  ({
    backgroundColor: COLORS.chip,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: COLORS.text,
    fontSize: 15,
  }) as const;

const inputRowFor = () =>
  ({
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.chip,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 16,
  }) as const;

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: COLORS.textMuted, fontSize: 13, fontWeight: '700' }}>{label}</Text>
      {children}
    </View>
  );
}
