export const NO_CONNECTION = 'No connection. Check your internet and try again.';

/** True for the wording browsers, Android and iOS use when a request never got an answer. */
export function isNetworkMessage(message: string): boolean {
  return /network request failed|failed to fetch|failed to send a request|load failed|network error|timed? ?out|aborted/i.test(message);
}

/** Turn a Supabase Auth message into something a player can act on. */
export function friendlyAuthError(message: string): string {
  if (isNetworkMessage(message)) return NO_CONNECTION;
  if (/invalid login credentials/i.test(message)) return 'Wrong email or password.';
  if (/email not confirmed/i.test(message)) return 'Please confirm your email first. Sign up again with the same email to get a new code.';
  if (/expired or is invalid|invalid.*(otp|token)|otp.*expired/i.test(message)) return 'That code is wrong or has expired. Ask for a new one.';
  if (/already registered|already exists/i.test(message)) return 'That email already has an account. Sign in instead.';
  if (/rate limit|too many|only request this after/i.test(message)) return 'Too many tries. Wait a minute and try again.';
  if (/should be different/i.test(message)) return 'Choose a password you have not used here before.';
  if (/invalid format|validate email|email address .* invalid/i.test(message)) return 'That email address does not look right.';
  return message;
}
