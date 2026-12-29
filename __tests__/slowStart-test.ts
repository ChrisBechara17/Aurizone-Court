import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';

const mockGetSession = jest.fn();
const mockProfile = jest.fn();
const mockInsert = jest.fn();

jest.mock('@/services/supabaseClient', () => {
  const query: any = {
    select: () => query,
    eq: () => query,
    abortSignal: () => query,
    maybeSingle: () => mockProfile(),
    insert: () => mockInsert(),
  };
  return { supabase: { auth: { getSession: () => mockGetSession() }, from: () => query } };
});

import { authService } from '@/services/authService';

const session = { user: { id: 'u1', email: 'pat@example.test' } };
const signedInDevice = () => mockGetSession.mockResolvedValue({ data: { session }, error: null });
const profile = { id: 'u1', name: 'Pat', phone_or_email: 'pat@example.test', is_admin: true };

beforeEach(() => jest.resetAllMocks());

test('a saved sign-in with a profile is signed in', async () => {
  signedInDevice();
  mockProfile.mockResolvedValue({ data: profile, error: null, status: 200 });
  expect(await authService.loadSession()).toMatchObject({ status: 'signedIn', user: { name: 'Pat', isAdmin: true } });
});

test('no saved sign-in is signed out', async () => {
  mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
  expect(await authService.loadSession()).toEqual({ status: 'signedOut' });
});

test('an expired sign-in that cannot be renewed offline is not signed out', async () => {
  mockGetSession.mockResolvedValue({ data: { session: null }, error: new AuthRetryableFetchError('Network request failed', 0) });
  expect((await authService.loadSession()).status).toBe('unreachable');
});

test('a sign-in the server rejects is signed out', async () => {
  mockGetSession.mockResolvedValue({ data: { session: null }, error: new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found') });
  expect(await authService.loadSession()).toEqual({ status: 'signedOut' });
});

test.each([0, 500, 503])('a profile check with no usable answer (status %s) is unreachable', async (status) => {
  signedInDevice();
  mockProfile.mockResolvedValue({ data: null, error: { message: 'x' }, status });
  expect((await authService.loadSession()).status).toBe('unreachable');
});

test('a refused profile check keeps the session, never as admin', async () => {
  signedInDevice();
  mockProfile.mockResolvedValue({ data: null, error: { message: 'denied' }, status: 403 });
  expect(await authService.loadSession()).toMatchObject({ status: 'signedIn', user: { isAdmin: false } });
});

test('signing in on a poor connection still returns a non-admin user', async () => {
  signedInDevice();
  mockProfile.mockResolvedValue({ data: null, error: { message: 'x' }, status: 0 });
  expect(await authService.getCurrentUser()).toMatchObject({ id: 'u1', isAdmin: false });
});
