import { openNotificationSettings, sendTestNotification } from '@/src/canteen/notifications';
import { androidSync } from '@/src/canteen/nativeSync';
import { SYNC_INTERVALS, formatTime } from '@/src/canteen/syncPolicy';
import type { useNotifications } from '@/src/canteen/useNotifications';
import type { WidgetPreferences } from '@/src/canteen/types';
import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Navigation';
import { color as c, font as f } from './theme';

type Props = {
  prefs: WidgetPreferences;
  onChange: (patch: Partial<WidgetPreferences>) => void;
  alertsState: Pick<ReturnType<typeof useNotifications>, 'allowed' | 'enabled' | 'toggle' | 'pending'>;
  signedIn: boolean;
  close: () => void;
};

const bowl = require('../../assets/images/bowl.png');
const alerts = [
  { key: 'notifySpending', label: 'ใช้จ่าย', icon: 'arrow-up-right', color: c.coral },
  { key: 'notifyTopUp', label: 'เติมเงิน', icon: 'plus', color: c.cyan },
  { key: 'notifyLowBalance', label: 'เงินใกล้หมด', icon: 'alert-circle', color: c.yellow },
] as const;
const reveal = FadeIn.duration(160);

function Threshold({ prefs, onChange }: Pick<Props, 'prefs' | 'onChange'>) {
  const [amount, setAmount] = useState(String(prefs.lowBalanceThreshold));
  function edit(text: string) {
    if (!/^\d{0,4}$/.test(text)) return;
    setAmount(text);
    if (Number(text) > 0) onChange({ lowBalanceThreshold: Number(text) });
  }

  return (
    <View>
      <View style={s.threshold}>
        <Text style={[s.secondary, s.grow]}>เตือนเมื่อต่ำกว่า</Text>
        <TextInput
          accessibilityLabel="ยอดแจ้งเตือนเงินใกล้หมด หน่วยบาท"
          accessibilityHint="ระบุจำนวนเต็มตั้งแต่ 1 ถึง 9,999 บาท"
          value={amount} onChangeText={edit} keyboardType="number-pad" maxLength={4}
          selectTextOnFocus returnKeyType="done" style={s.field} selectionColor={c.sage}
          onBlur={() => setAmount(String(prefs.lowBalanceThreshold))}
        />
        <Text style={s.secondary}>บาท</Text>
      </View>
      {!Number(amount) && <Text accessibilityLiveRegion="polite" style={s.warning}>กรอก 1 ถึง 9,999 บาท</Text>}
    </View>
  );
}

function TimeRange({ prefs, onChange }: Pick<Props, 'prefs' | 'onChange'>) {
  const [error, setError] = useState(false);
  const { notificationStart: start, notificationEnd: end } = prefs;
  const allDay = start === end;
  async function edit(key: 'notificationStart' | 'notificationEnd') {
    setError(false);
    try {
      const next = await androidSync?.pickTime(prefs[key]);
      if (next != null) onChange({ [key]: next });
      if (!androidSync) setError(true);
    } catch { setError(true); }
  }
  return <View style={s.period}>
    <View style={s.row}>
      <Text style={[s.darkLabel, s.grow]} accessibilityRole="header">ช่วงเวลาแจ้งเตือน</Text>
      <Feather name="clock" size={20} color={c.ink} />
    </View>
    <View style={s.row}>
      {(['notificationStart', 'notificationEnd'] as const).map((key, i) => {
        const label = i === 0 ? 'เริ่ม' : (end < start ? 'ถึงวันถัดไป' : 'ถึง');
        const value = formatTime(prefs[key]);
        return <Button key={key} style={s.timeButton} onPress={() => edit(key)}
          accessibilityLabel={`${label} ${value} นาฬิกา แตะเพื่อเปลี่ยนเวลา`}>
          <Text style={s.caption}>{label}</Text>
          <View style={s.row}>
            <Text style={s.timeText} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
            <Feather name="edit-2" color={c.ink} size={15} />
          </View>
        </Button>;
      })}
    </View>
    <View style={s.row}>
      <Text style={[s.caption, s.grow]}>{allDay ? 'ตลอด 24 ชั่วโมง' : 'ทุกวันตามเวลาไทย'}</Text>
      <Button style={s.preset} onPress={() => onChange(allDay
        ? { notificationStart: 420, notificationEnd: 960 }
        : { notificationStart: start, notificationEnd: start })}>
        <Text style={s.presetText}>{allDay ? 'ใช้เวลาเรียน' : 'แจ้งตลอดวัน'}</Text>
      </Button>
    </View>
    <Text style={s.caption}>{error ? 'เปิดตัวเลือกเวลาไม่ได้ กรุณาลองอีกครั้ง' : allDay
      ? 'ตั้งเวลาเริ่มและสิ้นสุดตรงกันเพื่อรับแจ้งเตือนตลอดวัน'
      : 'นอกช่วงนี้ ยอดที่เปลี่ยนจะแสดงในกล่องแจ้งเตือนโดยไม่รบกวนคุณ'}</Text>
  </View>;
}

export default function SyncSettings({ prefs, onChange, alertsState, signedIn, close }: Props) {
  const { allowed, enabled, toggle, pending } = alertsState;
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState('');
  async function test() {
    if (testing || !enabled) return;
    setTesting(true);
    try {
      const sent = await sendTestNotification();
      setFeedback(sent ? 'ส่งตัวอย่างแล้ว ลองเปิดแถบแจ้งเตือนดูนะ' : 'ส่งตัวอย่างไม่ได้ ลองเช็กการตั้งค่าใน Android');
    } catch {
      setFeedback('ส่งตัวอย่างไม่สำเร็จ ลองอีกครั้งนะ');
    } finally { setTesting(false); }
  }

  return (
    <SafeAreaView style={s.root}>
      <View style={s.shell}>
        <View style={s.header}>
          <Text accessibilityRole="header" style={s.title}>การแจ้งเตือนและเช็กยอด</Text>
          <Button accessibilityLabel="ปิดการตั้งค่า" onPress={close} style={s.close}>
            <Feather name="x" size={22} color={c.ink} />
          </Button>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
          <View style={s.schedule}>
            <View style={s.row}>
              <View style={s.grow}>
                <Text accessibilityRole="header" style={s.darkLabel}>เช็กยอดเบื้องหลัง</Text>
                <Text accessibilityLabel="เจ็ดโมงเช้าถึงสี่โมงเย็น" style={s.hours}
                  numberOfLines={1} adjustsFontSizeToFit>07:00 – 16:00</Text>
                <Text style={s.caption}>ทุกวันตามเวลาไทย</Text>
              </View>
              <Image source={bowl} style={s.bowl} resizeMode="contain" accessible={false} />
            </View>
            <View accessibilityRole="radiogroup" accessibilityLabel="ความถี่ในการเช็กยอดเบื้องหลัง" style={s.options}>
              {SYNC_INTERVALS.map(minutes => {
                const label = !minutes ? 'ปิด' : minutes >= 60 ? minutes / 60 + ' ชม.' : minutes + ' นาที';
                const selected = minutes === prefs.autoRefreshMinutes;
                return (
                  <Pressable
                    key={minutes} accessibilityRole="radio" accessibilityState={{ checked: selected }}
                    accessibilityLabel={minutes ? `เช็กทุก ${minutes} นาที` : 'ปิดการเช็กยอดเบื้องหลัง'}
                    onPress={() => onChange({ autoRefreshMinutes: minutes })}
                    style={({ pressed }) => [s.option, selected && s.selected, pressed && s.pressed]}
                  >
                    <Text style={[s.optionLabel, selected && s.selectedLabel]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={s.caption}>{prefs.autoRefreshMinutes
              ? (prefs.autoRefreshMinutes < 15
                ? 'รอบ 1 และ 5 นาทีใช้แบตเพิ่ม และ Android อาจเลื่อนเวลาเช็กยอด'
                : 'Android อาจเช็กยอดช้ากว่ารอบที่เลือกเมื่อประหยัดแบตเตอรี่')
              : 'ปิดการเช็กยอดเบื้องหลังแล้ว'}</Text>
            <View style={s.row}>
              <Feather name="smartphone" color={c.ink} size={19} />
              <Text style={[s.caption, s.grow]}>ขณะเปิดแอป เช็กทุก 60 วินาที แม้นอกเวลาเรียน</Text>
            </View>
          </View>

          <View style={s.panel}>
            <View style={s.row}>
              <Text accessibilityRole="header" style={[s.subtitle, s.grow]}>แจ้งเตือนบนเครื่องนี้</Text>
              <Switch value={enabled} accessibilityLabel="เปิดการแจ้งเตือน" disabled={pending}
                trackColor={{ true: c.cyan, false: '#777475' }} thumbColor={c.paper} onValueChange={toggle} />
            </View>
            {!allowed && <Text style={s.warning}>เปิดสิทธิ์ใน Android เพื่อรับการแจ้งเตือน</Text>}
            <Text style={s.secondary}>เมื่อเช็กพบว่ายอดเปลี่ยน แอปจะอัปเดตวิดเจ็ตและแจ้งเตือนตามที่เลือก</Text>
            {alerts.map(({ key, label, color, icon }) => (
              <Pressable
                key={key} accessibilityRole="switch" accessibilityLabel={label}
                accessibilityState={{ checked: prefs[key], disabled: !prefs.notificationsOn }}
                onPress={() => onChange({ [key]: !prefs[key] })} disabled={!prefs.notificationsOn}
                style={({ pressed }) => [s.alertRow, (!prefs.notificationsOn || pressed) && s.pressed]}
              >
                <View style={[s.disc, { backgroundColor: color }]}>
                  <Feather name={icon} size={20} color={c.ink} />
                </View>
                <Text style={[s.grow, s.label]}>{label}</Text>
                <Switch value={prefs[key]} trackColor={{ true: c.cyan, false: '#777475' }}
                  thumbColor={c.paper} disabled={!prefs.notificationsOn} onValueChange={next => onChange({ [key]: next })}
                  importantForAccessibility="no" />
              </Pressable>
            ))}
            <Threshold prefs={prefs} onChange={onChange} />
          </View>
          <TimeRange prefs={prefs} onChange={onChange} />
          <View style={s.panel}>
            <Button onPress={test} disabled={!enabled || testing} style={[s.test, !enabled && s.pressed]}>
              {testing ? <ActivityIndicator color={c.ink} /> : <Feather name="bell" size={19} color={c.ink} />}
              <Text style={s.darkLabel}>ลองส่งการแจ้งเตือน</Text>
            </Button>
            {!enabled && <Text style={s.warning}>เปิดการแจ้งเตือนก่อนส่งตัวอย่าง</Text>}
            {!!feedback && <Animated.Text entering={reveal} accessibilityLiveRegion="polite" style={s.message}>{feedback}</Animated.Text>}
            <Button style={s.system} onPress={() => openNotificationSettings().catch(() => setFeedback('เปิดการตั้งค่าไม่ได้ ลองเปิดจากเมนูตั้งค่าของโทรศัพท์'))}>
              <Text style={s.link}>ตั้งค่าการแจ้งเตือนใน Android</Text>
              <Feather name="arrow-up-right" size={18} color={c.cyan} />
            </Button>
          </View>
          {!signedIn && <Text style={s.message}>ลองส่งตัวอย่างได้เลย แอปจะเริ่มเช็กยอดหลังเข้าสู่ระบบ</Text>}
          <View style={s.privacy}>
            <Feather name="lock" color={c.muted} size={16} />
            <Text style={s.secondary}>เก็บรหัสผ่านไว้ในเครื่องนี้เท่านั้น</Text>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ink },
  shell: { flex: 1, width: '100%', maxWidth: 500, alignSelf: 'center' },
  header: { paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: f.bold, fontSize: 22, color: c.paper },
  close: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper },
  page: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 22, gap: 12 },
  schedule: { padding: 18, borderRadius: 30, backgroundColor: c.sage, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1 },
  hours: { fontFamily: f.display, color: c.ink, fontSize: 43, lineHeight: 50 },
  bowl: { width: '23%', aspectRatio: 1 },
  darkLabel: { fontFamily: f.bold, color: c.ink, fontSize: 17, flexShrink: 1 },
  caption: { fontFamily: f.body, color: c.ink, fontSize: 14, lineHeight: 21 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  option: { flexGrow: 1, flexBasis: '22%', minHeight: 48, backgroundColor: c.paper, borderRadius: 23,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
  selected: { backgroundColor: c.ink },
  pressed: { opacity: 0.7 },
  optionLabel: { fontFamily: f.bold, fontSize: 14, color: c.ink },
  selectedLabel: { color: c.paper },
  period: { gap: 10, backgroundColor: c.cyan, padding: 18, borderRadius: 30 },
  timeButton: { backgroundColor: c.paper, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 14, flex: 1 },
  timeText: { fontFamily: f.display, fontSize: 30, color: c.ink, flexShrink: 1 },
  preset: { backgroundColor: c.ink, borderRadius: 24, minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 },
  presetText: { color: c.paper, fontFamily: f.bold, fontSize: 14 },
  panel: { padding: 18, paddingBottom: 7, borderRadius: 30, backgroundColor: c.panel, gap: 6 },
  subtitle: { fontFamily: f.bold, color: c.paper, fontSize: 19 },
  secondary: { fontFamily: f.body, color: c.muted, fontSize: 15, lineHeight: 22, flexShrink: 1 },
  alertRow: { flexDirection: 'row', alignItems: 'center', minHeight: 50, gap: 12 },
  disc: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  label: { fontFamily: f.bold, color: c.paper, fontSize: 17 },
  threshold: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 6 },
  field: { minWidth: 86, minHeight: 48, borderRadius: 17, backgroundColor: c.paper, fontFamily: f.bold,
    textAlign: 'center', fontSize: 20, color: c.ink, paddingHorizontal: 8 },
  test: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 14,
    borderRadius: 28, minHeight: 52, marginTop: 4, backgroundColor: c.yellow },
  warning: { fontFamily: f.body, fontSize: 14, lineHeight: 22, color: c.yellow, textAlign: 'center', marginTop: 6 },
  message: { fontFamily: f.body, fontSize: 14, lineHeight: 22, color: c.paper, textAlign: 'center', marginTop: 6 },
  system: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  link: { fontFamily: f.bold, color: c.cyan, fontSize: 15, flexShrink: 1 },
  privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
});
