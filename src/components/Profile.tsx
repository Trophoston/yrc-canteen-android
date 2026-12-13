import { showAlert } from '@/src/components/AppAlert';
import { formatTime } from '@/src/canteen/syncPolicy';
import type { WidgetPreferences } from '@/src/canteen/types';
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Image, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Button } from './Navigation';
import { color as c, font as f } from './theme';

type Props = {
  username: string;
  ownerName: string | null;
  enabled: boolean;
  onToggle: () => void;
  onSettings: () => void;
  onInbox: () => void;
  onLog: () => void;
  onLogout: () => void;
  busy: boolean;
  unread: number;
  prefs: WidgetPreferences;
};

const bowl = require('../../assets/images/bowl.png');

function status(enabled: boolean, prefs: WidgetPreferences) {
  if (!enabled) return prefs.notificationsOn ? 'ปิดอยู่ใน Android' : 'ปิดอยู่';
  if (!prefs.notifyLowBalance && !prefs.notifySpending && !prefs.notifyTopUp) return 'เปิดอยู่ · ยังไม่ได้เลือกประเภท';
  const { notificationStart: start, notificationEnd: end } = prefs;
  return start === end ? 'เปิดตลอดวัน' : `เปิดอยู่ · ${formatTime(start)}–${formatTime(end)} น.`;
}

export default function Profile({
  username, ownerName, enabled, onToggle, onSettings, onInbox, onLog, onLogout, busy, unread, prefs,
}: Props) {
  const name = ownerName?.trim() || username;
  const confirmLogout = () => showAlert(
    'ออกจากระบบไหม?',
    'แอปจะหยุดเช็กยอดและลบข้อมูลบัญชี ยอดเงิน ประวัติการแจ้งเตือน และการตั้งค่าในเครื่องนี้',
    [
      { text: 'ยกเลิก', style: 'cancel' },
      { text: 'ออกจากระบบ', style: 'destructive', onPress: onLogout },
    ],
  );

  return (
    <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
      <View style={s.identity}>
        <View style={s.grow}>
          <Text style={s.brand}>YRC CANTEEN</Text>
          <Text style={s.name} accessibilityRole="header">{name}</Text>
          {name !== username && <Text style={s.username}>ชื่อผู้ใช้ {username}</Text>}
        </View>
        <Image source={bowl} resizeMode="contain" style={s.avatar} />
      </View>

      <View style={s.panel}>
        <View style={s.row}>
          <View style={[s.disc, { backgroundColor: enabled ? c.cyan : c.muted }]}>
            <Feather name={enabled ? 'bell' : 'bell-off'} color={c.ink} size={21} />
          </View>
          <View style={s.grow}>
            <Text style={s.title}>การแจ้งเตือน</Text>
            <Text style={[s.hint, enabled && s.active]} accessibilityLiveRegion="polite">{status(enabled, prefs)}</Text>
          </View>
          <Switch accessibilityLabel="การแจ้งเตือน" value={enabled} onValueChange={onToggle}
            disabled={busy} hitSlop={8} trackColor={{ true: c.cyan, false: '#777475' }} thumbColor={c.paper} />
        </View>
        <Button style={[s.row, s.divider]} onPress={onInbox}
          accessibilityLabel={unread ? `ประวัติการแจ้งเตือน ยังไม่ได้อ่าน ${unread} รายการ` : 'ประวัติการแจ้งเตือน'}>
          <Feather name="inbox" size={20} color={c.paper} style={s.icon} />
          <Text style={s.action}>ประวัติการแจ้งเตือน</Text>
          {unread > 0 && <Text style={s.badge}>{unread > 99 ? '99+' : unread}</Text>}
          <Feather name="chevron-right" size={19} color={c.muted} />
        </Button>
        <Button style={[s.row, s.divider]} onPress={onSettings}>
          <Feather name="sliders" size={20} color={c.paper} style={s.icon} />
          <View style={s.grow}>
            <Text style={s.action}>ตั้งค่าแจ้งเตือนและเช็กยอด</Text>
            <Text style={s.hint}>ช่วงเวลา ประเภท และความถี่</Text>
          </View>
          <Feather name="chevron-right" size={19} color={c.muted} />
        </Button>
      </View>

      <Button style={[s.panel, s.row]} onPress={onLog}>
        <Feather name="terminal" size={20} color={c.paper} style={s.icon} />
        <Text style={s.action}>บันทึกการทำงาน</Text>
        <Feather name="chevron-right" size={19} color={c.muted} />
      </Button>
      <Button onPress={confirmLogout} disabled={busy} style={[s.logout, busy && s.disabled]}>
        <Feather name="log-out" color={c.ink} size={19} />
        <Text style={s.logoutText}>ออกจากระบบ</Text>
      </Button>
      <Text style={[s.hint, s.center]}>หากต้องการเปลี่ยนบัญชี ให้ออกจากระบบก่อน</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: 14, paddingTop: 6, paddingBottom: 22, gap: 12 },
  grow: { flex: 1 },
  identity: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.sage, borderRadius: 30, padding: 20, gap: 10 },
  brand: { fontFamily: f.display, fontSize: 19, color: c.ink, marginBottom: 6 },
  name: { fontFamily: f.bold, fontSize: 24, color: c.ink },
  username: { fontFamily: f.body, fontSize: 14, color: c.ink },
  avatar: { width: '28%', maxWidth: 105, aspectRatio: 1 },
  panel: { backgroundColor: c.panel, borderRadius: 26, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 58, gap: 10, paddingVertical: 15 },
  divider: { borderTopColor: '#545151', borderTopWidth: StyleSheet.hairlineWidth },
  disc: { alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 20 },
  icon: { width: 40, textAlign: 'center' },
  title: { fontFamily: f.bold, fontSize: 18, color: c.paper },
  action: { flexShrink: 1, flexGrow: 1, fontFamily: f.body, fontSize: 16, color: c.paper },
  hint: { fontFamily: f.body, fontSize: 14, color: c.muted },
  active: { color: c.cyan },
  badge: { fontFamily: f.bold, fontSize: 14, textAlign: 'center', color: c.ink, backgroundColor: c.yellow,
    minWidth: 26, paddingVertical: 2, paddingHorizontal: 7, borderRadius: 15 },
  logout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 54,
    marginTop: 8, padding: 12, borderRadius: 27, backgroundColor: c.coral },
  logoutText: { fontFamily: f.bold, fontSize: 16, color: c.ink },
  disabled: { opacity: 0.55 },
  center: { textAlign: 'center' },
});
