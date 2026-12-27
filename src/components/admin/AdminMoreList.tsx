import { Pressable, Text, View } from 'react-native';
import { ChevronRight, LucideIcon } from 'lucide-react-native';
import { COLORS } from '@/constants/colors';
import { AdminPage, titleOf } from '@/components/admin/adminViews';

export interface MoreSection {
  title: string;
  rows: { page: AdminPage; Icon: LucideIcon; detail: string }[];
}

/** Settings-style list: one row per topic, showing its current value. */
export function AdminMoreList({ sections, onOpen }: { sections: MoreSection[]; onOpen: (page: AdminPage) => void }) {
  return (
    <View style={{ gap: 22 }}>
      {sections.map((section) => (
        <View key={section.title} style={{ gap: 8 }}>
          <Text style={{ color: COLORS.textMuted, fontSize: 13, fontWeight: '800' }}>{section.title}</Text>
          <View style={{ borderRadius: 18, borderWidth: 1, borderColor: COLORS.cardBorder, backgroundColor: COLORS.card, overflow: 'hidden' }}>
            {section.rows.map(({ page, Icon, detail }, i) => (
              <Pressable
                key={page}
                onPress={() => onOpen(page)}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  minHeight: 62,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: COLORS.cardBorder,
                  backgroundColor: pressed ? COLORS.cardStrong : 'transparent',
                })}
              >
                <Icon size={20} color={COLORS.warning} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: COLORS.text, fontSize: 15, fontWeight: '800' }}>{titleOf(page)}</Text>
                  <Text numberOfLines={1} style={{ color: COLORS.textMuted, fontSize: 13 }}>{detail}</Text>
                </View>
                <ChevronRight size={18} color={COLORS.textMuted} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}
