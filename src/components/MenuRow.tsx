import { Pressable, Text, View } from 'react-native';
import { ChevronRight, LucideIcon } from 'lucide-react-native';
import { GlassCard } from '@/components/GlassCard';
import { COLORS } from '@/constants/colors';

interface Props {
  Icon: LucideIcon;
  color: string;
  label: string;
  sub?: string;
  onPress: () => void;
}

/** The one row used by every menu (Home, Profile, Admin) so they all match. */
export function MenuRow({ Icon, color, label, sub, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <GlassCard padded={false} style={{ borderRadius: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: `${color}1f`,
            }}
          >
            <Icon size={21} color={color} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text numberOfLines={1} style={{ color: COLORS.text, fontWeight: '700', fontSize: 15 }}>{label}</Text>
            {sub ? <Text numberOfLines={1} style={{ color: COLORS.textMuted, fontSize: 13 }}>{sub}</Text> : null}
          </View>
          <ChevronRight size={20} color={COLORS.textMuted} />
        </View>
      </GlassCard>
    </Pressable>
  );
}
