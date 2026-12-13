import { showAlert } from '@/src/components/AppAlert';
import type { NotificationItem } from '@/src/canteen/inbox';
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Navigation';
import { color as c, font as f } from './theme';

type Props = {
  items: NotificationItem[];
  close: () => void;
  onSettings: () => void;
  onClear: () => void;
  enabled: boolean;
  loading: boolean;
  failed: boolean;
};

const bowl = require('../../assets/images/bowl.png');
const kinds = {
  spending: { icon: 'arrow-up-right', color: c.coral, label: 'ใช้จ่าย' },
  topup: { icon: 'plus', color: c.cyan, label: 'เติมเงิน' },
  low: { icon: 'alert-circle', color: c.yellow, label: 'เงินใกล้หมด' },
  test: { icon: 'bell', color: c.sage, label: 'ทดสอบ' },
} as const;
const timestamp = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function renderItem({ item }: { item: NotificationItem }) {
  const { icon, color, label } = kinds[item.kind];
  return (
    <View accessible style={s.item}>
      <View style={[s.disc, { backgroundColor: color }]}>
        <Feather name={icon} size={22} color={c.ink} />
      </View>
      <View style={s.grow}>
        <View style={s.meta}>
          <Text style={[s.category, { color }]}>{label}</Text>
          <Text style={s.time}>{timestamp.format(item.createdAt)} น.</Text>
        </View>
        <Text style={s.title}>{item.title}</Text>
        <Text style={s.body}>{item.body}</Text>
      </View>
    </View>
  );
}

export default function NotificationInbox({ items, close, onSettings, onClear, enabled, loading, failed }: Props) {
  const confirmClear = () => showAlert(
    'ล้างการแจ้งเตือนทั้งหมดไหม?',
    'ประวัติการแจ้งเตือนในแอปจะหายไป แต่ยอดเงินและการตั้งค่าจะยังเหมือนเดิม',
    [
      { text: 'ยกเลิก', style: 'cancel' },
      { text: 'ล้างทั้งหมด', style: 'destructive', onPress: onClear },
    ],
  );

  return (
    <SafeAreaView style={s.root}>
      <View style={s.shell}>
        <View style={s.header}>
          <View style={s.grow}>
            <Text style={s.eyebrow}>INBOX</Text>
            <Text accessibilityRole="header" style={s.heading}>การแจ้งเตือน</Text>
          </View>
          <Button style={s.close} accessibilityLabel="ปิดประวัติการแจ้งเตือน" onPress={close}>
            <Feather name="x" size={22} color={c.ink} />
          </Button>
        </View>
        <FlatList
          data={items} keyExtractor={item => item.id} renderItem={renderItem}
          contentContainerStyle={s.list}
          ListHeaderComponent={
            <>
              <Button onPress={onSettings} style={[s.settings, !enabled && s.off]}>
                <Feather name={enabled ? 'bell' : 'bell-off'} size={21} color={c.ink} />
                <Text style={s.status}>{enabled ? 'เปิดแจ้งเตือนอยู่' : 'ปิดแจ้งเตือนอยู่'}</Text>
                <Text style={s.link}>ตั้งค่า</Text>
                <Feather name="sliders" size={18} color={c.ink} />
              </Button>
              {items.length > 0 && <View style={s.toolbar}>
                <Text style={s.count}>ทั้งหมด {items.length} รายการ</Text>
                <Button onPress={confirmClear} style={s.clear}>
                  <Feather name="trash-2" size={16} color={c.muted} />
                  <Text style={s.body}>ล้างทั้งหมด</Text>
                </Button>
              </View>}
            </>
          }
          ListEmptyComponent={
            loading ? <ActivityIndicator style={s.empty} color={c.cyan} accessibilityLabel="กำลังอ่านประวัติ" /> :
            failed ? <Text style={[s.body, s.description]}>อ่านประวัติไม่ได้ ลองปิดแล้วเปิดอีกครั้ง</Text> :
            <View style={s.empty}>
              <Image source={bowl} resizeMode="contain" style={s.art} />
              <Text style={s.emptyTitle}>ยังไม่มีการแจ้งเตือน</Text>
              <Text style={[s.body, s.description]}>
                {enabled ? 'เมื่อมีการแจ้งเตือนเรื่องยอดเงิน ย้อนดูได้ที่นี่เลย' :
                  'แตะตั้งค่าด้านบนเพื่อเปิดการแจ้งเตือนเมื่อใช้จ่าย เติมเงิน หรือเงินใกล้หมด'}
              </Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ink },
  shell: { flex: 1, width: '100%', maxWidth: 500, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 18 },
  grow: { flex: 1 },
  eyebrow: { fontFamily: f.display, fontSize: 18, color: c.cyan },
  heading: { fontFamily: f.bold, fontSize: 25, color: c.paper },
  close: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.paper, justifyContent: 'center', alignItems: 'center' },
  list: { flexGrow: 1, paddingHorizontal: 14, paddingBottom: 18 },
  settings: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.cyan, borderRadius: 26,
    minHeight: 56, paddingHorizontal: 18, paddingVertical: 12 },
  off: { backgroundColor: c.yellow },
  status: { flex: 1, fontFamily: f.bold, fontSize: 16, color: c.ink },
  link: { fontFamily: f.body, fontSize: 15, color: c.ink },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap',
    paddingHorizontal: 6, marginTop: 8 },
  count: { fontFamily: f.bold, fontSize: 15, color: c.paper },
  clear: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 6 },
  item: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 24, backgroundColor: c.panel, marginBottom: 10 },
  disc: { width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center' },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', columnGap: 8, flexWrap: 'wrap' },
  category: { fontFamily: f.bold, fontSize: 14 },
  time: { fontFamily: f.body, fontSize: 13, color: c.muted },
  title: { fontFamily: f.bold, fontSize: 18, color: c.paper, marginVertical: 3 },
  body: { fontFamily: f.body, fontSize: 14, color: c.muted },
  empty: { alignItems: 'center', paddingHorizontal: 22, paddingVertical: 64 },
  art: { width: 126, height: 120, marginBottom: 20 },
  emptyTitle: { fontFamily: f.bold, fontSize: 21, color: c.paper, textAlign: 'center' },
  description: { textAlign: 'center', maxWidth: 270, marginTop: 6 },
});
