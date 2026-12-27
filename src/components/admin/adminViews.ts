import { CalendarDays, LayoutGrid, Sun, Users } from 'lucide-react-native';
import { AdminTabDef } from '@/components/admin/AdminTabBar';

/** The four bottom-bar destinations. They never change. */
export type AdminRoot = 'today' | 'bookings' | 'players' | 'more';

/** Pages opened from a root, each with a back arrow to it. */
export type AdminPage =
  | 'block' | 'coachSession'
  | 'prices' | 'hours' | 'coaches' | 'rules' | 'support'
  | 'rewards' | 'reports' | 'activity' | 'status';

export type AdminView = AdminRoot | AdminPage;

export const ADMIN_ROOTS: AdminTabDef<AdminRoot>[] = [
  { key: 'today', label: 'Today', Icon: Sun },
  { key: 'bookings', label: 'Bookings', Icon: CalendarDays },
  { key: 'players', label: 'Players', Icon: Users },
  { key: 'more', label: 'More', Icon: LayoutGrid },
];

const PAGES: Record<AdminPage, { title: string; parent: AdminRoot }> = {
  block: { title: 'Block time', parent: 'today' },
  coachSession: { title: 'Book coach session', parent: 'today' },
  prices: { title: 'Prices', parent: 'more' },
  hours: { title: 'Opening hours', parent: 'more' },
  coaches: { title: 'Coaches', parent: 'more' },
  rules: { title: 'Court rules', parent: 'more' },
  support: { title: 'Support number', parent: 'more' },
  rewards: { title: 'Rewards', parent: 'more' },
  reports: { title: 'Reports', parent: 'more' },
  activity: { title: 'Activity log', parent: 'more' },
  status: { title: 'System status', parent: 'more' },
};

const isPage = (view: AdminView): view is AdminPage => view in PAGES;

/** The bottom-bar tab a view belongs to. */
export const rootOf = (view: AdminView): AdminRoot => (isPage(view) ? PAGES[view].parent : view);

export const titleOf = (view: AdminView): string =>
  isPage(view) ? PAGES[view].title : ADMIN_ROOTS.find((r) => r.key === view)!.label;
