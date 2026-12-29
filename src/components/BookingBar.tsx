import { Text, View } from 'react-native';
import { CalendarCheck } from 'lucide-react-native';
import { ErrorBanner } from '@/components/ErrorBanner';
import { PrimaryGradientButton } from '@/components/PrimaryGradientButton';
import { COLORS, onAccent } from '@/constants/colors';

interface Props {
  /** Distance from the screen bottom, i.e. the tab bar height. */
  bottom: number;
  title: string;
  detail: string;
  total: string | null;
  accent: string;
  error: string | null;
  loading: boolean;
  disabled: boolean;
  onConfirm: () => void;
  onHeight: (height: number) => void;
}

/** Pinned above the tab bar so the choice, price and Confirm never scroll away. */
export function BookingBar({ bottom, title, detail, total, accent, error, loading, disabled, onConfirm, onHeight }: Props) {
  return (
    <View
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom,
        gap: 10,
        paddingHorizontal: 20,
        paddingVertical: 12,
        backgroundColor: COLORS.navBg,
        borderTopWidth: 1,
        borderTopColor: COLORS.cardBorder,
      }}
    >
      <ErrorBanner message={error} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={2} style={{ color: COLORS.text, fontSize: 15, fontWeight: '800' }}>{title}</Text>
          <Text numberOfLines={2} style={{ color: COLORS.textMuted, fontSize: 13 }}>
            {detail}
            {total ? <Text style={{ color: COLORS.text, fontWeight: '800' }}> · {total}</Text> : null}
          </Text>
        </View>
        <PrimaryGradientButton
          label="Confirm"
          icon={<CalendarCheck size={18} color={onAccent(accent)} />}
          colors={[accent, accent]}
          onPress={onConfirm}
          loading={loading}
          disabled={disabled}
        />
      </View>
    </View>
  );
}
