import { Pressable, Text, View } from 'react-native';
import { SportIcon } from '@/components/icons/SportIcon';
import { SportType } from '@/models';
import { COLORS, sportAccent } from '@/constants/colors';
import { useAppStore } from '@/store/useAppStore';

interface Props {
  sport: SportType;
  selected: boolean;
  onPress: () => void;
}

/** One of two side-by-side choices: Tennis or Basketball. */
export function SportModeCard({ sport, selected, onPress }: Props) {
  const accent = sportAccent(sport);
  const title = sport === 'basketball' ? 'Basketball' : 'Tennis';
  // S2: use the live admin-set rate from the store, not a hardcoded constant,
  // so the card can't disagree with the price summary after a pricing edit.
  const pricing = useAppStore((s) => s.pricing);
  const offPeak = sport === 'basketball' ? pricing.basketball : pricing.tennis;
  const peak = sport === 'basketball' ? pricing.basketballPeak : pricing.tennisPeak;
  // Show a range when peak differs (peak = bookings starting from 4 PM).
  const priceText = peak > offPeak ? `$${offPeak}–${peak}/hr` : `$${offPeak}/hr`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}
    >
      <View
        style={{
          borderRadius: 18,
          padding: 12,
          backgroundColor: selected ? `${accent}1f` : COLORS.card,
          borderWidth: 1.5,
          borderColor: selected ? accent : COLORS.cardBorder,
          minHeight: 64,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <SportIcon sport={sport} size={24} color={accent} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: COLORS.text, fontWeight: '800', fontSize: 15 }}>
            {title}
          </Text>
          {/* U7: cap to one line so the price never clips on Android. */}
          <Text numberOfLines={1} style={{ color: COLORS.textMuted, fontWeight: '600', fontSize: 12 }}>{priceText}</Text>
        </View>
      </View>
    </Pressable>
  );
}
