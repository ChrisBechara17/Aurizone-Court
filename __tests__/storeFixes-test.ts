import { useAppStore } from '@/store/useAppStore';
import { authService } from '@/services/authService';
import { supabaseService } from '@/services/supabaseService';

const mockSignOut = jest.fn();
jest.mock('@/services/supabaseClient', () => ({ supabase: { auth: { signOut: (o?: unknown) => mockSignOut(o) } } }));
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: jest.fn(async () => null), setItem: jest.fn(), removeItem: jest.fn() } }));
jest.mock('@/services/notificationService', () => ({
  getPushSupportStatus: () => ({ supported: false, reason: '' }), configureNotifications: jest.fn(),
  cancelAllReminders: jest.fn(), scheduleBookingReminder: jest.fn(async () => null), registerForPushToken: jest.fn(async () => ({ token: null })),
}));

afterEach(() => jest.restoreAllMocks());

test('signing out offline still clears the saved session', async () => {
  mockSignOut.mockResolvedValueOnce({ error: { message: 'Network request failed' } }).mockResolvedValueOnce({ error: null });
  await authService.signOut();
  expect(mockSignOut).toHaveBeenLastCalledWith({ scope: 'local' });
});

const start = new Date(Date.now() + 3 * 86_400_000);
start.setUTCHours(12, 0, 0, 0);

function setUp() {
  const refresh = jest.fn(async () => undefined);
  useAppStore.setState({
    user: { id: 'u1', name: 'Pat', phoneOrEmail: 'p@example.test', isAdmin: false },
    court: { id: 'c1', name: 'Main Court', supportedSports: ['basketball', 'tennis'], isActive: true },
    bookings: [], occupancy: [], courtBlocks: [], refresh,
  });
  return refresh;
}
const conflict = Object.assign(new Error('That time is taken. Pick another.'), { code: 'BOOKING_CONFLICT' });
const input = { date: start, startTime: '14:00', durationHours: 1, repeatWeekly: false, repeatCount: 1 };

test('a slot conflict reloads the schedule', async () => {
  const refresh = setUp();
  jest.spyOn(supabaseService, 'insertBookings').mockRejectedValue(conflict);
  const res = await useAppStore.getState().bookCourt({ ...input, sportType: 'tennis' });
  expect(res.ok).toBe(false);
  expect(refresh).toHaveBeenCalledTimes(1);
});

test('a half-court conflict retries on the other half', async () => {
  setUp();
  const insert = jest.spyOn(supabaseService, 'insertBookings');
  insert.mockImplementationOnce(async (rows) => {
    useAppStore.setState({ occupancy: [{ ...rows[0], id: 'other', userId: '' }] });
    throw conflict;
  }).mockImplementationOnce(async (rows) => rows);
  const res = await useAppStore.getState().bookCourt({ ...input, sportType: 'basketball', halfCourt: true });
  expect(res.ok).toBe(true);
  expect(insert.mock.calls.map(([rows]) => rows[0].courtHalf)).toEqual(['a', 'b']);
});

test('a slow old refresh never replaces newer data', async () => {
  useAppStore.setState(useAppStore.getInitialState());
  useAppStore.setState({ user: { id: 'u1', name: 'Pat', phoneOrEmail: '', isAdmin: false } });
  let finishOld: (rows: any[]) => void = () => undefined;
  for (const key of Object.keys(supabaseService) as (keyof typeof supabaseService)[]) {
    if (/^(get|list)/.test(key)) jest.spyOn(supabaseService, key as any).mockResolvedValue([] as never);
  }
  jest.spyOn(supabaseService, 'listBookings')
    .mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }))
    .mockResolvedValueOnce([{ id: 'new' }] as never);
  const old = useAppStore.getState().refresh();
  await useAppStore.getState().refresh();
  finishOld([]);
  await old;
  expect(useAppStore.getState().bookings).toEqual([{ id: 'new' }]);
});
