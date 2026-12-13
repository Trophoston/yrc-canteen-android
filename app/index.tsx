import { showAlert } from '@/src/components/AppAlert';
import { useCanteen } from '@/src/canteen/useCanteen';
import { useNotifications } from '@/src/canteen/useNotifications';
import MenuRandomizer, { MenuCard } from '@/src/components/MenuRandomizer';
import Profile from '@/src/components/Profile';
import NotificationInbox from '@/src/components/NotificationInbox';
import { color as c, font as f } from '@/src/components/theme';
import WidgetEditor from '@/src/components/WidgetEditor';
import WidgetGuide from '@/src/components/WidgetGuide';
import SyncSettings from '@/src/components/SyncSettings';
import Navigation, { Button, type Tab } from '@/src/components/Navigation';
import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, Image, Keyboard, KeyboardAvoidingView, Modal,
  Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadDebugHtml } from '@/src/canteen/storage';
import * as Clipboard from 'expo-clipboard';

const artwork = require('../assets/images/lunch-break.png');
const bowl = require('../assets/images/bowl.png');
const titles = { home: 'YRC CANTEEN', editor: 'WIDGETS', account: 'PROFILE' };
const enter = FadeInDown.duration(230).easing(Easing.out(Easing.cubic))
  .withInitialValues({ transform: [{ translateY: 10 }] });
const reveal = FadeIn.duration(190);
const leave = FadeOut.duration(125);
type Sheet = 'guide' | 'log' | 'settings' | 'inbox' | 'menu';
type Canteen = ReturnType<typeof useCanteen>;
type Icon = React.ComponentProps<typeof Feather>['name'];

function Circle({ icon, label, onPress, loading, dark }: {
  icon: Icon; label: string; onPress: () => void; loading?: boolean; dark?: boolean;
}) {
  return (
    <Button accessibilityLabel={label} onPress={onPress}
      disabled={loading} style={[s.circle, dark && s.dark]}>
      {loading ? <ActivityIndicator color={dark ? c.paper : c.ink} /> :
        <Feather name={icon} size={21} color={dark ? c.paper : c.ink} />}
    </Button>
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

function Balance({ model, navigate, onMenu }: { model: Canteen; onMenu: () => void; navigate: (tab: Tab) => void }) {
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
          <Animated.Text key={balance} entering={reveal} style={[s.amount, { fontSize: amountSize, lineHeight: Math.ceil(amountSize * 1.25) }]}
            adjustsFontSizeToFit numberOfLines={1}>{balance}</Animated.Text>
          <Text style={s.meta} accessibilityLiveRegion="polite">{busy === 'refresh' ? 'กำลังอัปเดต…' : updated(state.lastUpdatedAt)}</Text>
        </> : <>
          <Text style={s.message} accessibilityLiveRegion="polite">{busy ? 'กำลังอัปเดต…' : 'ยังไม่มียอดเงิน'}</Text>
          <Text style={s.meta}>ตรวจสอบอินเทอร์เน็ตแล้วแตะปุ่มรีเฟรช หรือตรวจสอบข้อมูลบัญชีโรงอาหาร</Text>
          <Pressable style={s.fixAccount} onPress={() => navigate('account')} accessibilityRole="button">
            <Text style={s.label}>ตรวจสอบบัญชี</Text><Feather name="arrow-up-right" size={20} />
          </Pressable>
        </>}
      </View>

      <MenuCard onPress={onMenu} />
      <Button onPress={() => navigate('editor')} accessibilityLabel="ปรับแต่งวิดเจ็ต" style={s.customize}>
        <View style={s.row}>
          <View><Text style={s.blackHeading}>MY WIDGET</Text><Text style={s.label}>ปรับแต่งวิดเจ็ต</Text></View>
          <View style={[s.circle, s.dark]}><Feather name="arrow-up-right" size={22} color={c.paper} /></View>
        </View>
        <View style={s.homeArt}><Image source={artwork} resizeMode="contain" style={s.illustration} /></View>
      </Button>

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

function Login({ model, navigate, show }: {
  model: Canteen; navigate: (tab: Tab) => void; show: (sheet: Sheet) => void;
}) {
  const { sync, busy, setError } = model;
  const [user, setUser] = useState('');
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
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.flex}>
      <ScrollView contentContainerStyle={[s.grow, s.sage]} keyboardShouldPersistTaps="handled">
        <View style={s.school}><Image source={artwork} style={s.illustration} resizeMode="contain" /></View>
        <View style={s.form}>
          <Text style={s.thaiHeading}>เข้าสู่ระบบโรงอาหาร</Text>
          <Text style={s.hint}>ใช้บัญชีเดียวกับเว็บไซต์โรงอาหารยุพราชวิทยาลัย</Text>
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
          <Button disabled={!!busy} onPress={submit} style={s.primary}>
            {busy === 'login' ? <ActivityIndicator color={c.ink} /> : <>
              <Text style={s.label}>เข้าสู่ระบบ</Text>
              <Feather name="arrow-right" color={c.ink} size={22} />
            </>}
          </Button>
          <Text style={[s.hint, s.center]}>แอปบันทึกรหัสผ่านไว้ในเครื่องเพื่ออัปเดตยอดเงิน</Text>
          <Pressable style={s.link} accessibilityRole="button" onPress={() => navigate('editor')}>
            <Feather name="grid" size={17} color={c.cyan} /><Text style={s.linkText}>ลองแต่งวิดเจ็ตก่อนเข้าสู่ระบบ</Text>
          </Pressable>
          <Pressable style={s.link} accessibilityRole="button" onPress={() => { Keyboard.dismiss(); show('menu'); }}>
            <Feather name="shuffle" size={17} color={c.yellow} /><Text style={[s.linkText, { color: c.yellow }]}>สุ่มเมนูวันนี้</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Support({ model, sheet, close, show, openEditor, alerts }: {
  alerts: ReturnType<typeof useNotifications>;
  model: Canteen; sheet: Sheet; close: () => void; show: (sheet: Sheet) => void; openEditor: () => void;
}) {
  const reduced = useReducedMotion();
  const previous = useRef<Sheet | null>(null);
  const back = () => {
    if (previous.current) show(previous.current);
    else close();
    previous.current = null;
  };
  const forward = (next: Sheet) => { previous.current = sheet; show(next); };
  async function copy() {
    try {
      const html = await loadDebugHtml();
      if (!html) return model.log('ยังไม่มีข้อมูล กรุณาอัปเดตยอดเงินก่อน');
      await Clipboard.setStringAsync(html);
      model.log('คัดลอก HTML แล้ว');
    } catch { model.log('คัดลอก HTML ไม่สำเร็จ'); }
  }
  const confirmCopy = () => showAlert('คัดลอก HTML?', 'ข้อมูลจากเว็บไซต์อาจมีรายละเอียดบัญชีและรายการใช้จ่าย โปรดตรวจสอบก่อนส่งต่อ', [
    { text: 'ยกเลิก', style: 'cancel' }, { text: 'คัดลอก', onPress: copy },
  ]);
  return <Modal visible animationType={reduced ? 'none' : 'fade'} onRequestClose={back}>
    {sheet === 'menu' ? <MenuRandomizer username={model.username} close={back} /> :
    sheet === 'inbox' ? <NotificationInbox items={alerts.items} enabled={alerts.enabled}
      loading={alerts.loading} failed={alerts.failed}
      onSettings={() => forward('settings')} close={back} onClear={alerts.clear} /> :
    sheet === 'settings' ? <SyncSettings prefs={model.prefs} onChange={model.change} signedIn={!!model.username}
      alertsState={alerts} close={back} /> :
    sheet === 'guide' ? <WidgetGuide close={back} showLog={() => forward('log')} openEditor={openEditor} /> :
    <SafeAreaView style={[s.flex, s.dark]}>
      <View style={s.shell}>
        <View style={s.header}>
          <Text style={s.thaiHeading}>บันทึกการทำงาน</Text>
          <Circle icon="x" label="ปิด" onPress={back} />
        </View>
        <ScrollView contentContainerStyle={s.page}>
            <Pressable onPress={confirmCopy} style={s.primary} accessibilityRole="button">
              <Text style={s.label}>คัดลอก HTML</Text><Feather name="copy" size={18} />
            </Pressable>
            {!model.logs.length && <Text style={s.hint}>ยังไม่มีบันทึกในรอบนี้</Text>}
            {model.logs.map((entry, i) => <Text selectable key={i} style={s.hint}>{entry}</Text>)}
        </ScrollView>
      </View>
    </SafeAreaView>}
  </Modal>;
}

export default function Index() {
  const model = useCanteen();
  const [tab, setTab] = useState<Tab>('home');
  const [sheet, show] = useState<Sheet | null>(null);
  const alerts = useNotifications(model.busy !== 'loading', sheet === 'inbox', model.prefs, model.change);
  const welcome = !model.username && tab === 'home';
  const { setError } = model;
  const navigate = (next: Tab) => {
    Keyboard.dismiss();
    setError('');
    setTab(next);
  };
  const help = () => { Keyboard.dismiss(); show('guide'); };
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
            <Animated.Text key={tab} entering={reveal} adjustsFontSizeToFit numberOfLines={1}
              style={[s.heading, welcome && s.blackHeading]}>{titles[tab]}</Animated.Text>
          </View>
          <View style={s.actions}>
            {tab === 'home' && Platform.OS === 'android' &&
              <View>
                <Circle icon="bell" label={alerts.unread ? `การแจ้งเตือน ยังไม่ได้อ่าน ${alerts.unread} รายการ` : 'การแจ้งเตือน'}
                  onPress={() => { Keyboard.dismiss(); show('inbox'); }} />
                {alerts.unread > 0 && <View pointerEvents="none" style={s.badge}>
                  <Text style={s.badgeText}>{alerts.unread > 99 ? '99+' : alerts.unread}</Text>
                </View>}
              </View>}
            <Circle icon="help-circle" label="วิธีเพิ่มวิดเจ็ต" onPress={help} />
          </View>
        </View>
        {!!model.error && <Pressable accessibilityRole="button" accessibilityLabel={model.error + ' ปิด'}
          style={s.notice} onPress={() => setError('')}>
          <Text style={[s.meta, s.flex]} accessibilityLiveRegion="assertive">{model.error}</Text><Feather name="x" size={20} />
        </Pressable>}
        <View style={s.viewport}>
          <Animated.View key={welcome ? 'welcome' : tab} style={StyleSheet.absoluteFill} entering={enter} exiting={leave}>
            {tab === 'editor' ? <WidgetEditor state={model.state} prefs={model.prefs} onChange={model.change}
              refreshing={model.busy === 'refresh'} onRefresh={() => model.sync('refresh')} /> :
              !model.username ? <Login model={model} navigate={navigate} show={show} /> :
              tab === 'account' ? <Profile username={model.username} ownerName={model.state.ownerName}
                prefs={model.prefs} enabled={alerts.enabled} onToggle={alerts.toggle} unread={alerts.unread}
                busy={!!model.busy || alerts.pending} onSettings={() => show('settings')} onInbox={() => show('inbox')}
                onLog={() => show('log')} onLogout={async () => { if (await model.sync('logout')) navigate('home'); }} /> :
              <Balance model={model} navigate={navigate} onMenu={() => show('menu')} />}
          </Animated.View>
        </View>
        {!!model.username && <Navigation tab={tab} navigate={navigate} />}
        {sheet && <Support model={model} alerts={alerts} sheet={sheet} show={show} close={() => show(null)}
          openEditor={() => { show(null); navigate('editor'); }} />}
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
  viewport: { flex: 1, overflow: 'hidden' },
  center: { textAlign: 'center' },
  header: { paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11 },
  actions: { flexDirection: 'row', gap: 8, marginLeft: 6 },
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
  link: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 48, gap: 8 },
  linkText: { fontFamily: f.bold, fontSize: 15, color: c.cyan },
  primary: { backgroundColor: c.yellow, borderRadius: 30, flexDirection: 'row', gap: 12, minHeight: 56,
    alignItems: 'center', justifyContent: 'center', padding: 12 },
  badge: { position: 'absolute', top: -3, right: -4, minWidth: 20, paddingHorizontal: 5, height: 20,
    borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.coral },
  badgeText: { fontFamily: f.bold, fontSize: 12, color: c.ink },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10, backgroundColor: c.yellow },
});
