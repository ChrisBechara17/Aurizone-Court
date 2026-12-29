import { AdminAuditLog } from '@/models';

const LABELS: Record<string, string> = {
  'booking.cancel': 'Booking cancelled',
  'booking.complete': 'Session marked completed',
  'booking.no_show': 'No-show recorded',
  'booking.undo_no_show': 'No-show undone',
  'booking.reschedule': 'Booking moved',
  'booking.auto_complete': 'Finished sessions completed',
  'booking.coach.create': 'Coach session booked',
  'court_block.create': 'Court time blocked',
  'court_block.remove': 'Court block removed',
  'user.restore': 'Player unblocked',
  'user.admin_handover': 'Admin access moved to a new account',
  'notification.create': 'Notification sent',
  'coach.create': 'Coach added',
  'coach.update': 'Coach details changed',
  'coach.remove': 'Coach removed',
  'support.phone': 'Support number changed',
  'rule.create': 'Court rule added',
  'rule.update': 'Court rule changed',
  'rule.remove': 'Court rule removed',
  'operating.hours': 'Opening hours changed',
  pricing: 'Prices changed',
  'config.values': 'Rewards settings changed',
};

/** What happened, in the owner's words, with the detail that makes it useful. */
export function describeAudit(log: AdminAuditLog): { title: string; detail: string | null } {
  const text = (key: string) => {
    const value = log.metadata?.[key];
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  };
  const count = log.metadata?.count;
  const detail =
    text('reason') ?? text('name') ?? text('title') ?? text('value') ??
    (typeof count === 'number' ? `${count} ${count === 1 ? 'session' : 'sessions'}` : null) ??
    (log.action === 'notification.create' ? log.summary.replace(/^Sent notification: /, '') : null);
  return { title: LABELS[log.action] ?? log.summary, detail };
}
