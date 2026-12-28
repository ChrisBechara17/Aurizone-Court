import { ArrowLeft, RefreshCw, X } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { COLORS } from '@/constants/colors';

interface Props {
  title: string;
  subtitle?: string;
  /** On a bottom-bar screen the left button leaves the admin area. */
  isRoot: boolean;
  onBack: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}

/** One-line header that stays put while the page scrolls. */
export function AdminHeader({ title, subtitle, isRoot, onBack, onRefresh, refreshing }: Props) {
  const ADMIN = COLORS.warning;
  const LeftIcon = isRoot ? X : ArrowLeft;
  const button = {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.chip,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  } as const;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.cardBorder,
      }}
    >
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel={isRoot ? 'Leave admin' : 'Back'}
        style={({ pressed }) => [button, { opacity: pressed ? 0.6 : 1 }]}
      >
        <LeftIcon size={20} color={COLORS.text} />
      </Pressable>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} accessibilityRole="header" style={{ color: COLORS.text, fontSize: 20, fontWeight: '900' }}>
          {title}
        </Text>
        <Text numberOfLines={1} style={{ color: ADMIN, fontSize: 12, fontWeight: '700' }}>
          {subtitle ?? 'Admin'}
        </Text>
      </View>
      <Pressable
        onPress={onRefresh}
        disabled={refreshing}
        accessibilityRole="button"
        accessibilityLabel="Refresh"
        style={({ pressed }) => [button, { opacity: refreshing || pressed ? 0.5 : 1 }]}
      >
        <RefreshCw size={19} color={COLORS.text} />
      </Pressable>
    </View>
  );
}
