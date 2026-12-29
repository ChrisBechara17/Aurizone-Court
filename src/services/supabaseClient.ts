import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY. Check your .env file.',
  );
}

const REFRESH_TIMEOUT_MS = 20_000;

/** React Native's fetch never times out. Renewing the saved sign-in runs at every
 *  start and other calls wait for it, so a dead connection must fail, not hang. */
const fetchWithRefreshTimeout: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!url.includes('/auth/v1/token?grant_type=refresh_token')) return fetch(input, init);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

// Only the anon/public key belongs here. It's safe to bundle: RLS policies
// (see supabase/policies.sql) enforce what each signed-in user can access.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: fetchWithRefreshTimeout },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Default (implicit) flow — PKCE needs WebCrypto, which React Native lacks.
    // Password reset uses an emailed OTP code (verifyOtp), not a code-challenge.
    detectSessionInUrl: false,
  },
});
