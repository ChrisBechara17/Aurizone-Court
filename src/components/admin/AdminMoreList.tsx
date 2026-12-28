import { Text, View } from 'react-native';
import { LucideIcon } from 'lucide-react-native';
import { MenuRow } from '@/components/MenuRow';
import { COLORS } from '@/constants/colors';
import { AdminPage, titleOf } from '@/components/admin/adminViews';

export interface MoreSection {
  title: string;
  rows: { page: AdminPage; Icon: LucideIcon; detail: string }[];
}

/** Settings-style list: one row per topic, showing its current value. */
export function AdminMoreList({ sections, onOpen }: { sections: MoreSection[]; onOpen: (page: AdminPage) => void }) {
  return (
    <View style={{ gap: 24 }}>
      {sections.map((section) => (
        <View key={section.title} style={{ gap: 10 }}>
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>{section.title}</Text>
          {section.rows.map(({ page, Icon, detail }) => (
            <MenuRow key={page} Icon={Icon} color={COLORS.warning} label={titleOf(page)} sub={detail} onPress={() => onOpen(page)} />
          ))}
        </View>
      ))}
    </View>
  );
}
