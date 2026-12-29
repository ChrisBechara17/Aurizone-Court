import { useEffect } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { onNotificationTap } from '@/services/notificationService';
import { useAppStore } from '@/store/useAppStore';

let pendingTap = false;

/** Tapping a notification opens the notifications list once the app is ready. */
export function useNotificationTaps() {
  const router = useRouter();
  const pathname = usePathname();
  const ready = useAppStore((s) => s.hydrated && !!s.user) && pathname !== '/';

  useEffect(() => {
    if (ready && pendingTap) {
      pendingTap = false;
      router.push('/notifications');
    }
    return onNotificationTap(() => {
      if (ready) router.push('/notifications');
      else pendingTap = true;
    });
  }, [ready, router]);
}
