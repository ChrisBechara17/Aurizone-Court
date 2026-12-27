import { Pressable, Text, View } from 'react-native';
import { GlassCard } from '@/components/GlassCard';
import { PrimaryGradientButton } from '@/components/PrimaryGradientButton';
import { SportIcon } from '@/components/icons/SportIcon';
import { COLORS, sportAccent, sportLabel } from '@/constants/colors';
import { SportType } from '@/models';

interface Props {
  /** e.g. "Today at 6:00 PM"; null when nothing is free soon. */
  when: string | null;
  prices: Record<SportType, number>;
  onBook: () => void;
  onPickSport: (sport: SportType) => void;
}

/** Home's main action: the next time the court is free, one tap from booking. */
export function NextFreeCard({ when, prices, onBook, onPickSport }: Props) {
  return (
    <GlassCard>
      <View style={{ gap: 14 }}>
        <View style={{ gap: 2 }}>
          <Text style={{ color: COLORS.textMuted, fontSize: 13, fontWeight: '700' }}>{when ? 'Court is free' : 'Book the court'}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: COLORS.text, fontSize: 22, fontWeight: '900' }}>
            {when ?? 'No free hour in the next 2 weeks'}
          </Text>
        </View>
        {when ? <PrimaryGradientButton label="Book this time" onPress={onBook} /> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {(['tennis', 'basketball'] as const).map((sport) => (
            <Pressable
              key={sport}
              onPress={() => onPickSport(sport)}
              accessibilityRole="button"
              accessibilityLabel={`Book ${sportLabel(sport)}, from $${prices[sport]} an hour`}
              style={({ pressed }) => ({
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                minHeight: 56,
                paddingHorizontal: 12,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: COLORS.cardBorder,
                backgroundColor: pressed ? COLORS.cardStrong : COLORS.chip,
              })}
            >
              <SportIcon sport={sport} size={22} color={sportAccent(sport)} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ color: COLORS.text, fontSize: 14, fontWeight: '800' }}>{sportLabel(sport)}</Text>
                <Text numberOfLines={1} style={{ color: COLORS.textMuted, fontSize: 12 }}>from ${prices[sport]}/hr</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </GlassCard>
  );
}
