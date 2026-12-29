import { useCallback, useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  BackHandler,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GlassCard } from '@/components/GlassCard';
import { PrimaryGradientButton } from '@/components/PrimaryGradientButton';
import { ErrorBanner } from '@/components/ErrorBanner';
import { COLORS } from '@/constants/colors';
import { PRIVACY_URL, SUPPORT_URL } from '@/constants/links';
import { openLink } from '@/utils/openLink';
import { useAppStore } from '@/store/useAppStore';

interface FormValues {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export default function Auth() {
  const router = useRouter();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const signUp = useAppStore((s) => s.signUp);
  const login = useAppStore((s) => s.login);
  const resetPassword = useAppStore((s) => s.resetPassword);

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [error, setError] = useState<string | null>(null);
  const [sendingReset, setSendingReset] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));

    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  // Sign up is a mode of this screen, not its own route, so Android Back would
  // close the app. Treat Back as “return to Sign in” while signing up. Only
  // while focused: verify-otp is pushed on top and must keep its own Back.
  useFocusEffect(useCallback(() => {
    if (mode !== 'signup') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMode('login');
      setError(null);
      return true;
    });
    return () => sub.remove();
  }, [mode]));

  const revealPasswordFields = () => {
    if (Platform.OS !== 'android') return;
    // Edge-to-edge Android windows may not shrink their React view when the
    // keyboard opens. The measured bottom padding below creates enough scroll
    // range, and this delayed scroll runs after that padding is laid out.
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350);
  };

  const {
    control,
    handleSubmit,
    getValues,
    formState: { isSubmitting },
  } = useForm<FormValues>({ defaultValues: { name: '', email: '', password: '', confirmPassword: '' } });

  const onSubmit = async (values: FormValues) => {
    setError(null);

    if (!values.email.includes('@')) return setError('Enter a valid email address.');
    // Only new passwords: older accounts may have a shorter one.
    if (!values.password) return setError('Enter your password.');
    if (mode === 'signup' && values.password.length < 8) return setError('Password must be at least 8 characters.');
    if (mode === 'signup' && values.name.trim().length < 2) return setError('Please enter your name.');
    if (mode === 'signup' && values.password !== values.confirmPassword) {
      return setError('Passwords do not match.');
    }

    if (mode === 'signup') {
      const res = await signUp(values.name, values.email, values.password);
      if (!res.ok) return setError(res.error ?? 'Sign up failed.');
      if (res.needsVerification) {
        // Email confirmation is on — go verify the emailed 6-digit code.
        router.push(
          `/verify-otp?flow=signup&email=${encodeURIComponent(values.email.trim())}&name=${encodeURIComponent(
            values.name.trim(),
          )}`,
        );
      } else {
        router.replace('/(tabs)/home');
      }
    } else {
      const res = await login(values.email, values.password);
      if (!res.ok) return setError(res.error ?? 'Login failed.');
      router.replace('/(tabs)/home');
    }
  };

  const onForgotPassword = async () => {
    if (sendingReset) return;
    setError(null);
    const email = getValues('email');
    if (!email.includes('@')) return setError('Enter your email above first, then tap “Forgot password”.');
    setSendingReset(true);
    const res = await resetPassword(email).finally(() => setSendingReset(false));
    if (!res.ok) return setError(res.error ?? 'Could not send reset email.');
    router.push(`/verify-otp?flow=recovery&email=${encodeURIComponent(email.trim())}`);
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            padding: 24,
            paddingBottom: Platform.OS === 'android' && keyboardHeight > 0 ? keyboardHeight + 40 : 60,
            gap: 22,
          }}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeInDown.duration(500)} style={{ alignItems: 'center', gap: 14 }}>
            <Image
              source={require('../../assets/images/rizeon-mark.png')}
              style={{ width: 88, height: 88 }}
              resizeMode="contain"
            />
            <Text style={{ color: COLORS.text, fontSize: 26, fontWeight: '900' }}>
              {mode === 'signup' ? 'Create your account' : 'Welcome to RizeON'}
            </Text>
            <Text style={{ color: COLORS.textMuted, fontSize: 14, textAlign: 'center' }}>
              {mode === 'signup' ? 'Sign up to book the Main Court.' : 'Sign in to book the Main Court.'}
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(150).duration(500)}>
            <GlassCard>
              <View style={{ gap: 18 }}>
                {mode === 'signup' ? (
                  <Field label="Full Name" placeholder="e.g. Alex Rivera" control={control} name="name" autoCapitalize="words" />
                ) : null}
                <Field label="Email" placeholder="you@email.com" control={control} name="email" keyboardType="email-address" />
                <Field
                  label="Password"
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                  control={control}
                  name="password"
                  isPassword
                  onFocus={revealPasswordFields}
                />
                {mode === 'signup' ? (
                  <Field
                    label="Confirm Password"
                    placeholder="Enter your password again"
                    control={control}
                    name="confirmPassword"
                    isPassword
                    onFocus={revealPasswordFields}
                  />
                ) : null}

                {mode === 'login' ? (
                  <Pressable
                    onPress={onForgotPassword}
                    disabled={sendingReset}
                    hitSlop={8}
                    style={{ alignSelf: 'flex-end', opacity: sendingReset ? 0.6 : 1 }}
                  >
                    <Text style={{ color: COLORS.neon, fontSize: 13, fontWeight: '700' }}>
                      {sendingReset ? 'Sending reset code...' : 'Forgot password?'}
                    </Text>
                  </Pressable>
                ) : null}

                <ErrorBanner message={error} />
                <PrimaryGradientButton
                  label={mode === 'signup' ? 'Create Account' : 'Sign In'}
                  onPress={handleSubmit(onSubmit)}
                  loading={isSubmitting}
                />
              </View>
            </GlassCard>
          </Animated.View>

          <Pressable
            onPress={() => {
              setMode(mode === 'signup' ? 'login' : 'signup');
              setError(null);
            }}
          >
            <Text style={{ color: COLORS.textMuted, fontSize: 14, textAlign: 'center' }}>
              {mode === 'signup' ? 'Already have an account? ' : "Don't have an account? "}
              <Text style={{ color: COLORS.neon, fontWeight: '800' }}>
                {mode === 'signup' ? 'Sign in' : 'Sign up'}
              </Text>
            </Text>
          </Pressable>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 24 }}>
            {[{ label: 'Privacy policy', url: PRIVACY_URL }, { label: 'Help', url: SUPPORT_URL }].map((l) => (
              <Pressable key={l.url} onPress={() => openLink(l.url)} accessibilityRole="link" hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: COLORS.textMuted, fontSize: 13, textDecorationLine: 'underline' }}>{l.label}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

function Field({
  label,
  placeholder,
  control,
  name,
  keyboardType,
  isPassword,
  onFocus,
  autoCapitalize = 'none',
}: {
  label: string;
  placeholder: string;
  control: any;
  name: keyof FormValues;
  keyboardType?: 'default' | 'email-address';
  isPassword?: boolean;
  onFocus?: () => void;
  autoCapitalize?: 'none' | 'words';
}) {
  const [visible, setVisible] = useState(false);
  const secure = !!isPassword && !visible;

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: COLORS.textMuted, fontSize: 13, fontWeight: '700' }}>{label}</Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: COLORS.chip,
          borderWidth: 1,
          borderColor: COLORS.cardBorder,
          borderRadius: 14,
          paddingHorizontal: 16,
        }}
      >
        <Controller
          control={control}
          name={name}
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInput
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              onFocus={onFocus}
              placeholder={placeholder}
              placeholderTextColor={COLORS.textFaint}
              keyboardType={keyboardType}
              secureTextEntry={secure}
              autoCapitalize={autoCapitalize}
              autoCorrect={false}
              style={{
                flex: 1,
                minHeight: 52,
                paddingVertical: 0,
                color: COLORS.text,
                fontSize: 15,
                lineHeight: 20,
                textAlignVertical: 'center',
              }}
            />
          )}
        />
        {isPassword ? (
          <Pressable onPress={() => setVisible((v) => !v)} hitSlop={10} style={{ paddingLeft: 10 }}>
            {visible ? (
              <EyeOff size={20} color={COLORS.textMuted} />
            ) : (
              <Eye size={20} color={COLORS.textMuted} />
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
