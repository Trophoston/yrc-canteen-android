import { useCanteen } from '@/src/canteen/useCanteen';
import { color as c, font as f } from '@/src/components/theme';
import WidgetEditor from '@/src/components/WidgetEditor';
import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, BackHandler, Image, KeyboardAvoidingView, Linking, Modal,
  Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadDebugHtml } from '@/src/canteen/storage';
import * as Clipboard from 'expo-clipboard';

const artwork = require('../assets/images/lunch-break.png');
const bowl = require('../assets/images/bowl.png');
const tabs = [
  { id: 'home', name: 'ยอดเงิน', icon: 'home', title: 'YRC CANTEEN' },
  { id: 'editor', name: 'วิดเจ็ต', icon: 'grid', title: 'WIDGETS' },
  { id: 'account', name: 'บัญชี', icon: 'user', title: 'ACCOUNT' },
] as const;
type Tab = typeof tabs[number]['id'];
type Sheet = 'guide' | 'log';
type Canteen = ReturnType<typeof useCanteen>;
type Icon = React.ComponentProps<typeof Feather>['name'];

function Circle({ icon, label, onPress, loading, dark }: {
  icon: Icon; label: string; onPress: () => void; loading?: boolean; dark?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      disabled={loading} style={({ pressed }) => [s.circle, dark && s.dark, pressed && s.pressed]}>
      {loading ? <ActivityIndicator color={dark ? c.paper : c.ink} /> :
        <Feather name={icon} size={21} color={dark ? c.paper : c.ink} />}
    </Pressable>
  );
}

function updated(at: number | null) {
  if (!at) return 'ยังไม่ได้อัปเดต';
  const date = new Date(at);
  const time = date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false });
  const day = date.toDateString() === new Date().toDateString() ? 'วันนี้' :
    date.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
  return 'อัปเดต' + (day === 'วันนี้' ? '' : ' ') + day + ' ' + time + ' น.';
}

function Balance({ model, navigate }: { model: Canteen; navigate: (tab: Tab) => void }) {
  const { width } = useWindowDimensions();
  const { state, sync, busy, username } = model;
  const { extras, balance } = state;
  // Reserve room for long amounts even on small displays without native auto-fit.
  const available = Math.min(width, 500) - 68;
  const amountSize = Math.min(73, Math.floor(available / Math.max(1, (balance?.length ?? 0) * 0.6)));
  const current = state.lastUpdatedAt && new Date(state.lastUpdatedAt).toDateString() === new Date().toDateString();
  const last = extras?.lastTransaction;
  const hasData = extras?.todaySpent != null;
  return (
    <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
      <Text style={s.owner}>{state.ownerName || username}</Text>
      <View style={s.balance}>
        <View style={s.row}>
          <Text style={s.label}>ยอดเงินคงเหลือ</Text>
          <Circle icon="refresh-cw" label="อัปเดตยอดเงิน" dark loading={!!busy} onPress={() => sync('refresh')} />
        </View>
        {balance ? <>
          <Text style={[s.amount, { fontSize: amountSize, lineHeight: Math.ceil(amountSize * 1.25) }]}
            adjustsFontSizeToFit numberOfLines={1}>{balance}</Text>
          <Text style={s.meta} accessibilityLiveRegion="polite">{busy === 'refresh' ? 'กำลังอัปเดต…' : updated(state.lastUpdatedAt)}</Text>
        </> : <>
          <Text style={s.message} accessibilityLiveRegion="polite">{busy ? 'กำลังอัปเดต…' : 'ยังไม่มียอดเงิน'}</Text>
          <Text style={s.meta}>ตรวจสอบอินเทอร์เน็ตแล้วแตะปุ่มรีเฟรช หรือตรวจสอบข้อมูลบัญชีโรงอาหาร</Text>
          <Pressable style={s.fixAccount} onPress={() => navigate('account')} accessibilityRole="button">
            <Text style={s.label}>ตรวจสอบบัญชี</Text><Feather name="arrow-up-right" size={20} />
          </Pressable>
        </>}
      </View>

      <Pressable onPress={() => navigate('editor')} accessibilityRole="button" accessibilityLabel="ปรับแต่งวิดเจ็ต"
        style={({ pressed }) => [s.customize, pressed && s.pressed]}>
        <View style={s.row}>
          <View><Text style={s.blackHeading}>MY WIDGET</Text><Text style={s.label}>ปรับแต่งวิดเจ็ต</Text></View>
          <View style={[s.circle, s.dark]}><Feather name="arrow-up-right" size={22} color={c.paper} /></View>
        </View>
        <View style={s.homeArt}><Image source={artwork} resizeMode="contain" style={s.illustration} /></View>
      </Pressable>

      {balance && <View style={s.summary}>
        <View style={s.row}>
          <Text style={s.heading}>SPENDING</Text>
          <Text style={s.hint}>{current ? 'วันนี้' : updated(state.lastUpdatedAt)}</Text>
        </View>
        {hasData ? <>
          <View style={s.pair}>
            <View style={[s.stat, { backgroundColor: c.yellow }]}>
              <Text style={s.meta}>{current ? 'ใช้วันนี้' : 'ยอดใช้จ่าย'}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={s.value}>{extras.todaySpent}</Text>
            </View>
            <View style={[s.stat, { backgroundColor: c.cyan }]}>
              <Text style={s.meta}>จำนวนรายการ</Text>
              <Text style={s.value}>{extras.transactionCount ?? '—'}</Text>
            </View>
          </View>
          {extras.biggestExpense && <View style={s.line}>
            <Text style={s.body}>จ่ายสูงสุด</Text><Text style={s.body}>{extras.biggestExpense}</Text>
          </View>}
          {last && <View style={s.line}>
            <Text style={s.body}>รายการล่าสุด{last.time ? ' · ' + last.time : ''}</Text><Text style={s.body}>{last.amount}</Text>
          </View>}
        </> : <Text style={s.hint}>ยังไม่มีข้อมูลการใช้จ่าย</Text>}
      </View>}
    </ScrollView>
  );
}

function Account({ model, navigate, show }: {
  model: Canteen; navigate: (tab: Tab) => void; show: (sheet: Sheet) => void;
}) {
  const { username, sync, busy, setError } = model;
  const [user, setUser] = useState(username);
  const [password, setPassword] = useState('');
  const [reveal, setReveal] = useState(false);
  const passwordField = useRef<TextInput>(null);
  const submit = async () => {
    if (Platform.OS === 'web') return setError('เข้าสู่ระบบได้ในแอป Android');
    if (!user.trim() || !password) return setError('กรอกชื่อผู้ใช้และรหัสผ่านให้ครบ');
    if (await sync('login', user, password)) {
      setPassword('');
      navigate('home');
    }
  };
  const confirmLogout = () => Alert.alert('ออกจากระบบ?', 'ลบบัญชี ข้อมูลยอดเงิน และการตั้งค่าวิดเจ็ตในเครื่องนี้', [
    { text: 'ยกเลิก', style: 'cancel' },
    { text: 'ออกจากระบบ', style: 'destructive', onPress: async () => {
      if (await sync('logout')) navigate('home');
    } },
  ]);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.flex}>
      <ScrollView contentContainerStyle={[s.grow, !username && s.sage]} keyboardShouldPersistTaps="handled">
        {!username && <View style={s.school}><Image source={artwork} style={s.illustration} resizeMode="contain" /></View>}
        <View style={s.form}>
          <Text style={s.thaiHeading}>{username ? 'บัญชีโรงอาหาร' : 'เข้าสู่ระบบโรงอาหาร'}</Text>
          <Text style={s.hint}>{username ? 'กรอกรหัสผ่านอีกครั้งเพื่ออัปเดตหรือเปลี่ยนบัญชี' : 'ใช้บัญชีเดียวกับเว็บไซต์โรงอาหารยุพราชวิทยาลัย'}</Text>
          <View style={s.input}>
            <Feather name="user" color={c.muted} size={20} />
            <TextInput style={s.field} placeholderTextColor={c.muted} placeholder="ชื่อผู้ใช้" accessibilityLabel="ชื่อผู้ใช้"
              value={user} autoCapitalize="none" autoCorrect={false} autoComplete="username" returnKeyType="next"
              editable={!busy} onChangeText={setUser} onSubmitEditing={() => passwordField.current?.focus()} />
          </View>
          <View style={s.input}>
            <Feather name="lock" color={c.muted} size={19} />
            <TextInput style={s.field} ref={passwordField} placeholderTextColor={c.muted} placeholder="รหัสผ่าน"
              accessibilityLabel="รหัสผ่าน" secureTextEntry={!reveal} value={password} onChangeText={setPassword}
              autoCapitalize="none" autoComplete="current-password" editable={!busy} onSubmitEditing={submit} returnKeyType="go" />
            <Pressable accessibilityRole="button" accessibilityLabel={reveal ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
              style={s.eye} onPress={() => setReveal(v => !v)}>
              <Feather name={reveal ? 'eye-off' : 'eye'} size={20} color={c.paper} />
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" disabled={!!busy} onPress={submit}
            style={({ pressed }) => [s.primary, pressed && s.pressed]}>
            {busy === 'login' ? <ActivityIndicator color={c.ink} /> : <>
              <Text style={s.label}>{username ? 'บันทึกบัญชี' : 'เข้าสู่ระบบ'}</Text>
              <Feather name="arrow-right" color={c.ink} size={22} />
            </>}
          </Pressable>
          <Text style={[s.hint, s.center]}>แอปบันทึกรหัสผ่านไว้ในเครื่องเพื่ออัปเดตยอดเงิน</Text>
          {!username && <Pressable style={s.link} accessibilityRole="button" onPress={() => navigate('editor')}>
            <Feather name="grid" size={17} color={c.cyan} /><Text style={s.linkText}>ลองแต่งวิดเจ็ตก่อนเข้าสู่ระบบ</Text>
          </Pressable>}
          {username && <>
            <Pressable accessibilityRole="button" onPress={() => show('log')} style={s.listButton}>
              <Text style={s.body}>บันทึกการทำงาน</Text><Feather name="terminal" color={c.muted} size={20} />
            </Pressable>
            <Pressable accessibilityRole="button" disabled={!!busy} onPress={confirmLogout} style={s.listButton}>
              <Text style={s.warn}>ออกจากระบบ</Text><Feather name="log-out" color="#FF998D" size={20} />
            </Pressable>
          </>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Support({ model, sheet, close, show }: {
  model: Canteen; sheet: Sheet; close: () => void; show: (sheet: Sheet) => void;
}) {
  async function copy() {
    try {
      const html = await loadDebugHtml();
      if (!html) return model.log('ยังไม่มีข้อมูล กรุณาอัปเดตยอดเงินก่อน');
      await Clipboard.setStringAsync(html);
      model.log('คัดลอก HTML แล้ว');
    } catch { model.log('คัดลอก HTML ไม่สำเร็จ'); }
  }
  const confirmCopy = () => Alert.alert('คัดลอก HTML?', 'ข้อมูลจากเว็บไซต์อาจมีรายละเอียดบัญชีและรายการใช้จ่าย โปรดตรวจสอบก่อนส่งต่อ', [
    { text: 'ยกเลิก', style: 'cancel' }, { text: 'คัดลอก', onPress: copy },
  ]);
  return <Modal visible animationType="slide" onRequestClose={close}>
    <SafeAreaView style={[s.flex, s.dark]}>
      <View style={s.shell}>
        <View style={s.header}>
          <Text style={s.thaiHeading}>{sheet === 'log' ? 'บันทึกการทำงาน' : 'วิธีเพิ่มวิดเจ็ต'}</Text>
          <Circle icon="x" label="ปิด" onPress={close} />
        </View>
        <ScrollView contentContainerStyle={s.page}>
          {sheet === 'log' ? <>
            <Pressable onPress={confirmCopy} style={s.primary} accessibilityRole="button">
              <Text style={s.label}>คัดลอก HTML</Text><Feather name="copy" size={18} />
            </Pressable>
            {!model.logs.length && <Text style={s.hint}>ยังไม่มีบันทึกในรอบนี้</Text>}
            {model.logs.map((entry, i) => <Text selectable key={i} style={s.hint}>{entry}</Text>)}
          </> : <>
            {['เข้าสู่ระบบด้วยบัญชีโรงอาหารของโรงเรียน', 'แตะพื้นที่ว่างบนหน้าจอหลัก Android ค้างไว้ แล้วเลือก “วิดเจ็ต”', 'ค้นหา YRC Canteen แล้วลากขนาดที่ชอบไปวางบนหน้าจอ', 'กลับมาที่เมนูวิดเจ็ตในแอปเพื่อเปลี่ยนสี ตัวอักษร และข้อมูลที่แสดง'].map((item, i) =>
              <View key={item} style={s.step}>
                <Text style={s.number}>0{i + 1}</Text><Text style={[s.body, s.flex]}>{item}</Text>
              </View>)}
            <Text style={s.body}>แตะยอดเงินเพื่อเปิดแอป หรือแตะลูกศรวงกลมเพื่อดึงยอดล่าสุด</Text>
            <Text style={s.hint}>แอปนี้อาศัยข้อมูลจากเว็บไซต์โรงอาหาร หากเว็บไซต์ของโรงเรียนเปลี่ยนแปลงหรือปิดปรับปรุง อาจอัปเดตยอดเงินไม่ได้ชั่วคราว</Text>
            <Pressable style={s.listButton} accessibilityRole="button" onPress={() => show('log')}>
              <Text style={s.body}>บันทึกการทำงาน</Text><Feather name="terminal" color={c.muted} size={20} />
            </Pressable>
            <View style={s.pair}>
              <Text accessibilityRole="link" onPress={() => Linking.openURL('https://www.instagram.com/trophoston/')} style={s.linkText}>@trophoston</Text>
              <Text accessibilityRole="link" onPress={() => Linking.openURL('https://github.com/Trophoston/yrc-canteen-android')} style={s.linkText}>GitHub ↗</Text>
            </View>
          </>}
        </ScrollView>
      </View>
    </SafeAreaView>
  </Modal>;
}

export default function Index() {
  const model = useCanteen();
  const [tab, setTab] = useState<Tab>('home');
  const [sheet, show] = useState<Sheet | null>(null);
  const welcome = !model.username && tab === 'home';
  const { setError } = model;
  const navigate = (next: Tab) => { setError(''); setTab(next); };
  useEffect(() => {
    if (tab === 'home') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setError('');
      setTab('home');
      return true;
    });
    return () => back.remove();
  }, [tab, setError]);

  if (model.busy === 'loading') return <View style={[s.flex, s.dark, s.loading]}><ActivityIndicator color={c.cyan} /></View>;
  return (
    <SafeAreaView style={[s.flex, s.dark]}>
      <StatusBar style="light" />
      <View style={s.shell}>
        <View style={[s.header, welcome && s.sage]}>
          <View style={s.brand}>
            {tab === 'home' ? <Image source={bowl} style={s.logo} /> :
              <Circle icon="arrow-left" label="กลับหน้าหลัก" onPress={() => navigate('home')} />}
            <Text adjustsFontSizeToFit numberOfLines={1} style={[s.heading, welcome && s.blackHeading]}>{tabs.find(t => t.id === tab)?.title}</Text>
          </View>
          <Circle icon="help-circle" label="วิธีเพิ่มวิดเจ็ต" onPress={() => show('guide')} />
        </View>
        {!!model.error && <Pressable accessibilityRole="button" accessibilityLabel={model.error + ' ปิด'}
          style={s.notice} onPress={() => setError('')}>
          <Text style={[s.meta, s.flex]} accessibilityLiveRegion="assertive">{model.error}</Text><Feather name="x" size={20} />
        </Pressable>}
        {tab === 'editor' ? <WidgetEditor state={model.state} prefs={model.prefs} onChange={model.change}
          refreshing={model.busy === 'refresh'} onRefresh={() => model.sync('refresh')} /> :
          tab === 'account' || welcome ? <Account key={model.username} model={model} navigate={navigate} show={show} /> :
            <Balance model={model} navigate={navigate} />}
        {!!model.username && <View style={s.nav}>
          {tabs.map(({ id, icon, name }) => (
            <Pressable accessibilityRole="tab" key={id} accessibilityState={{ selected: id === tab }}
              onPress={() => navigate(id)} style={[s.tab, id === tab && s.active]}>
              <Feather name={icon} size={18} color={id === tab ? c.ink : c.muted} />
              <Text style={[s.tabText, id === tab && s.selected]}>{name}</Text>
            </Pressable>
          ))}
        </View>}
        {sheet && <Support model={model} sheet={sheet} show={show} close={() => show(null)} />}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  shell: { width: '100%', maxWidth: 500, flex: 1, alignSelf: 'center' },
  loading: { justifyContent: 'center' },
  dark: { backgroundColor: c.ink },
  sage: { backgroundColor: c.sage },
  pressed: { opacity: 0.78 },
  center: { textAlign: 'center' },
  header: { paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11 },
  logo: { width: 44, height: 44 },
  circle: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper },
  heading: { fontFamily: f.display, fontSize: 29, lineHeight: 37, color: c.paper, flexShrink: 1 },
  thaiHeading: { fontFamily: f.bold, fontSize: 25, color: c.paper, flexShrink: 1 },
  blackHeading: { fontFamily: f.display, fontSize: 31, lineHeight: 36, color: c.ink },
  body: { fontFamily: f.body, fontSize: 16, lineHeight: 24, color: c.paper },
  hint: { fontFamily: f.body, fontSize: 14, lineHeight: 21, color: c.muted },
  label: { fontFamily: f.bold, fontSize: 17, color: c.ink },
  meta: { fontFamily: f.body, fontSize: 14, lineHeight: 21, color: c.ink },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  page: { padding: 14, paddingTop: 6, paddingBottom: 22, gap: 12 },
  owner: { fontFamily: f.body, fontSize: 17, color: c.paper, paddingHorizontal: 7 },
  balance: { paddingHorizontal: 20, paddingVertical: 15, backgroundColor: c.coral, borderRadius: 32, gap: 2 },
  amount: { fontFamily: f.bold, letterSpacing: -1.6, color: c.ink, includeFontPadding: false },
  message: { fontFamily: f.bold, fontSize: 26, color: c.ink, marginVertical: 8 },
  fixAccount: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  customize: { backgroundColor: c.sage, borderRadius: 30, padding: 19, paddingBottom: 8 },
  homeArt: { width: '76%', aspectRatio: 2, alignSelf: 'center', marginTop: 1 },
  summary: { backgroundColor: c.panel, padding: 15, borderRadius: 28, gap: 8 },
  pair: { flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  stat: { flex: 1, borderRadius: 18, padding: 12 },
  value: { fontFamily: f.bold, fontSize: 26, color: c.ink },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', paddingHorizontal: 4 },
  school: { width: '96%', aspectRatio: 2, alignSelf: 'center', marginVertical: 16 },
  illustration: { width: '100%', height: '100%' },
  form: { flexGrow: 1, padding: 22, gap: 13, backgroundColor: c.ink, borderTopLeftRadius: 35, borderTopRightRadius: 35 },
  input: { backgroundColor: c.panel, paddingLeft: 18, borderRadius: 28, alignItems: 'center', flexDirection: 'row', gap: 12 },
  field: { fontFamily: f.body, flex: 1, color: c.paper, fontSize: 17, paddingVertical: 12, paddingRight: 8, minHeight: 56 },
  eye: { height: 52, width: 52, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: c.yellow, borderRadius: 30, flexDirection: 'row', gap: 12, minHeight: 56,
    alignItems: 'center', justifyContent: 'center', padding: 12 },
  link: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 48, gap: 8 },
  linkText: { fontFamily: f.bold, fontSize: 15, color: c.cyan },
  listButton: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: c.panel, borderRadius: 18, paddingHorizontal: 18 },
  warn: { fontFamily: f.bold, fontSize: 16, color: '#FF998D' },
  step: { padding: 16, backgroundColor: c.panel, flexDirection: 'row', gap: 16, alignItems: 'center', borderRadius: 22 },
  number: { fontFamily: f.display, fontSize: 34, color: c.yellow },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10, backgroundColor: c.yellow },
  nav: { padding: 10, gap: 5, flexDirection: 'row', backgroundColor: c.ink },
  tab: { minHeight: 48, paddingVertical: 6, flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
    justifyContent: 'center', gap: 7, borderRadius: 18 },
  active: { backgroundColor: c.cyan },
  tabText: { fontFamily: f.body, fontSize: 14, color: c.muted },
  selected: { color: c.ink, fontFamily: f.bold },
});
