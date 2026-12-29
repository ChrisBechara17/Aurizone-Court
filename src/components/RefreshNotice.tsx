import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { WifiOff } from 'lucide-react-native';
import { COLORS } from '@/constants/colors';
import { useAppStore } from '@/store/useAppStore';

/** Shown when loading failed, so missing data isn't mistaken for an empty account. */
export function RefreshNotice({ inset = 0 }: { inset?: number }) {
  const failed = useAppStore((s) => !!s.refreshError);
  const refresh = useAppStore((s) => s.refresh);
  const [busy, setBusy] = useState(false);
  if (!failed) return null;
  const retry = async () => {
    setBusy(true);
    await refresh().finally(() => setBusy(false));
  };
  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginHorizontal: inset,
        paddingLeft: 14,
        paddingRight: 6,
        paddingVertical: 6,
        borderRadius: 16,
        backgroundColor: `${COLORS.warning}1a`,
        borderWidth: 1,
        borderColor: `${COLORS.warning}55`,
      }}
    >
      <WifiOff size={18} color={COLORS.warning} />
      <Text style={{ flex: 1, color: COLORS.text, fontSize: 13, lineHeight: 18 }}>
        Some information couldn’t load. Check your connection.
      </Text>
      <Pressable
        onPress={() => void retry()}
        disabled={busy}
        accessibilityRole="button"
        style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', opacity: busy ? 0.6 : 1 }}
      >
        <Text style={{ color: COLORS.warning, fontWeight: '800', fontSize: 13 }}>{busy ? 'Loading…' : 'Try again'}</Text>
      </Pressable>
    </View>
  );
}
