import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import { User } from '@/models';
import { friendlyAuthError } from '@/utils/friendlyError';

type Result = { ok: boolean; error?: string };
/** 'unreachable' means the device may well be signed in, but the server could not
 *  be asked. It must never be treated as signed out. */
export type SessionState =
  | { status: 'signedIn'; user: User }
  | { status: 'signedOut' }
  | { status: 'unreachable'; fallbackUser: User | null };

const PROFILE_TIMEOUT_MS = 20_000;

type SignUpResult = Result & { needsVerification?: boolean };

function mapProfile(row: {
  id: string;
  name: string;
  phone_or_email: string;
  is_admin: boolean;
}): User {
  return {
    id: row.id,
    name: row.name,
    phoneOrEmail: row.phone_or_email,
    isAdmin: !!row.is_admin,
  };
}

export const authService = {
  /**
   * Create an auth account. When Supabase "Confirm email" is ON, no session is
   * returned yet — we return { needsVerification: true } and DEFER creating the
   * public.users profile row until the emailed 6-digit code is verified (the
   * RLS insert policy needs auth.uid(), which only exists once a session does).
   * When confirmation is OFF, a session comes back immediately, so we create the
   * profile right away.
   */
  async signUp(name: string, email: string, password: string): Promise<SignUpResult> {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) return { ok: false, error: friendlyAuthError(error.message) };
    if (!data.user) return { ok: false, error: 'Sign up failed — please try again.' };

    // A2: Supabase's anti-enumeration behavior returns a "fake" user with an
    // empty identities array (and no session) when the email is already
    // registered — no confirmation email is ever sent. Detect that and tell the
    // user to sign in, instead of routing them to an OTP screen for a code that
    // will never arrive.
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { ok: false, error: 'An account with this email already exists. Please sign in instead.' };
    }

    // Email confirmation on → verify the OTP first (see verifySignupCode).
    if (!data.session) return { ok: true, needsVerification: true };

    // Confirmation off → session already active, create the profile now.
    const res = await authService.ensureProfile(name, email);
    return res.ok ? { ok: true, needsVerification: false } : res;
  },

  /**
   * Insert the public.users profile row for the currently-signed-in user.
   * Idempotent: a duplicate (row already exists) is treated as success so it's
   * safe to call after re-verifying. Requires an active session.
   */
  async ensureProfile(name: string, email: string): Promise<Result> {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const uid = session?.user?.id;
    if (!uid) return { ok: false, error: 'Your session expired — please sign up again.' };

    const { error } = await supabase.from('users').insert({
      id: uid,
      name: name.trim(),
      phone_or_email: email.trim(),
      // is_admin is deliberately NOT set here. The column defaults to false and a
      // BEFORE INSERT trigger (harden-security.sql) forces it false for any client
      // insert, so admin can only be granted server-side (service role / SQL
      // editor). Never trust a client-supplied admin flag.
    });
    if (error && !/duplicate|already exists/i.test(error.message)) {
      return { ok: false, error: friendlyAuthError(error.message) };
    }
    return { ok: true };
  },

  /** Verify the 6-digit signup code, confirming the email and signing the user in. */
  async verifySignupCode(email: string, token: string): Promise<Result> {
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'signup',
    });
    return error ? { ok: false, error: friendlyAuthError(error.message) } : { ok: true };
  },

  /** Re-send the signup confirmation code to the same email. */
  async resendSignupCode(email: string): Promise<Result> {
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
    return error ? { ok: false, error: friendlyAuthError(error.message) } : { ok: true };
  },

  async signIn(email: string, password: string): Promise<Result> {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return error ? { ok: false, error: friendlyAuthError(error.message) } : { ok: true };
  },

  async signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    // Offline, the SDK keeps the saved session. Logging out must always clear it.
    if (error) await supabase.auth.signOut({ scope: 'local' });
  },

  /** Run `onSignedOut` when the session ends for any reason, e.g. it was revoked. */
  watchSignOut(onSignedOut: () => void): () => void {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') onSignedOut();
    });
    return () => data.subscription.unsubscribe();
  },

  async deleteAccount(): Promise<Result> {
    const { error } = await supabase.rpc('delete_own_account');
    if (error) return { ok: false, error: friendlyAuthError(error.message) };
    await authService.signOut();
    return { ok: true };
  },

  /** Send a password-reset email with a 6-digit code (needs SMTP configured). */
  async resetPassword(email: string): Promise<Result> {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    return error ? { ok: false, error: friendlyAuthError(error.message) } : { ok: true };
  },

  /** Verify the emailed recovery code, establishing a session to set a new password. */
  async verifyRecoveryCode(email: string, token: string): Promise<Result> {
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'recovery',
    });
    return error ? { ok: false, error: friendlyAuthError(error.message) } : { ok: true };
  },

  /** Update the signed-in user's password (after recovery verification). */
  async updatePassword(password: string): Promise<Result> {
    const { error } = await supabase.auth.updateUser({ password });
    return error ? { ok: false, error: friendlyAuthError(error.message) } : { ok: true };
  },

  /** Current signed-in user's profile, or null if not logged in. */
  async getCurrentUser(): Promise<User | null> {
    const state = await authService.loadSession();
    if (state.status === 'signedIn') return state.user;
    return state.status === 'unreachable' ? state.fallbackUser : null;
  },

  /** Who is signed in on this device, telling "signed out" apart from "no connection". */
  async loadSession(): Promise<SessionState> {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    if (!session) {
      // An expired sign-in that could not be renewed for lack of a connection is
      // still stored. Only a real rejection from the server signs the user out.
      return isAuthRetryableFetchError(sessionError)
        ? { status: 'unreachable', fallbackUser: null }
        : { status: 'signedOut' };
    }

    const uid = session.user.id;
    const email = session.user.email ?? '';
    const fallbackName = email.split('@')[0] || 'Player';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROFILE_TIMEOUT_MS);
    const { data, error, status } = await supabase
      .from('users')
      .select('id, name, phone_or_email, is_admin')
      .eq('id', uid)
      .abortSignal(controller.signal)
      .maybeSingle();
    clearTimeout(timer);

    if (data) return { status: 'signedIn', user: mapProfile(data) };

    // A4: distinguish a real query failure (offline / RLS) from a genuinely
    // missing row. On error we must NOT fabricate a profile whose admin flag is
    // guessed from the email — that can wrongly show/hide admin UI. Return a
    // safe, non-admin fallback so the session survives without elevating access.
    if (error) {
      const fallbackUser = { id: uid, name: fallbackName, phoneOrEmail: email, isAdmin: false };
      // Status 0 is a request that never got an answer.
      return !status || status >= 500
        ? { status: 'unreachable', fallbackUser }
        : { status: 'signedIn', user: fallbackUser };
    }

    // A1: session is valid but the profile row is missing — typically the
    // post-OTP profile insert failed, which strands the account (bookings FK to
    // public.users would fail). Self-heal by creating the row now so the account
    // becomes fully usable, then return the authoritative stored profile.
    const healed = await authService.ensureProfile(fallbackName, email);
    if (healed.ok) {
      const { data: created } = await supabase
        .from('users')
        .select('id, name, phone_or_email, is_admin')
        .eq('id', uid)
        .maybeSingle();
      if (created) return { status: 'signedIn', user: mapProfile(created) };
    }

    // Couldn't create the row (e.g. transient failure) — minimal fallback so the
    // user isn't logged out; the next launch will retry the self-heal.
    // Never infer admin from a client-side string. Admin is a server grant only
    // (public.users.is_admin, re-checked by is_admin() in RLS); default to false
    // on this heal-failure path so we can't render admin UI we can't back up.
    return { status: 'signedIn', user: { id: uid, name: fallbackName, phoneOrEmail: email, isAdmin: false } };
  },
};
