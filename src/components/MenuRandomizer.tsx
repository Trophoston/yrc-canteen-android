import { MENU_CATEGORIES, MENU_DATA, drawMenu, filterMenu, type MenuItem } from '@/assets/menu-data';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing, FadeInUp, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Navigation';
import { color as c, font as f } from './theme';

const bowl = require('../../assets/images/bowl.png');
const accents = [c.coral, c.blue, c.paper, c.ink];
const spinTime = 880;
const reveal = FadeInUp.duration(220).easing(Easing.out(Easing.cubic));

export function MenuCard({ onPress }: { onPress: () => void }) {
  return (
    <Button style={s.card} onPress={onPress} accessibilityLabel="สุ่มเมนู วันนี้กินอะไรดี">
      <Image source={bowl} resizeMode="contain" style={s.icon} />
      <View style={s.fill}>
        <Text style={s.cardTitle}>วันนี้กินอะไรดี?</Text>
        <Text style={s.cardHint}>สุ่มจาก {MENU_DATA.length} เมนู</Text>
      </View>
      <View style={[s.circle, s.dark]}><Feather name="shuffle" size={22} color={c.yellow} /></View>
    </Button>
  );
}

function toggle(items: string[], value: string) {
  return items.includes(value) ? items.filter(item => item !== value) : [...items, value];
}

// Keep rapid name changes local to this label, away from the list and search field.
function RollingName({ choices }: { choices: MenuItem[] }) {
  const [dish, setDish] = useState(choices[0]);
  useEffect(() => {
    const ticks = [65, 145, 230, 330, 450, 585, 730].map(delay => setTimeout(() => {
      setDish(last => drawMenu(choices, last.name) ?? last);
    }, delay));
    return () => ticks.forEach(clearTimeout);
  }, [choices]);
  return (
    <Text accessible={false} importantForAccessibility="no" style={s.result}
      numberOfLines={1} adjustsFontSizeToFit>{dish.name}</Text>
  );
}

function Confetti({ progress, index }: { progress: SharedValue<number>; index: number }) {
  const angle = Math.PI * 2 * index / 14;
  const x = Math.cos(angle) * (index % 2 ? 110 : 142);
  const y = Math.sin(angle) * 84;
  const flight = useAnimatedStyle(() => {
    const t = progress.value;
    return {
      opacity: Math.min(1, (1 - t) * 4),
      transform: [
        { translateX: x * t }, { translateY: y * t + 35 * t * (t - 1) },
        { rotate: `${index * 36 + 240 * t}deg` },
      ],
    };
  });
  return <Animated.View style={[s.piece, { backgroundColor: accents[index % accents.length] }, flight]} />;
}

type Props = { close: () => void; username: string };

export default function MenuRandomizer({ close, username }: Props) {
  // Scope the session to the active account without storing any account details or preferences.
  return <Picker key={username} close={close} />;
}

function Picker({ close }: Pick<Props, 'close'>) {
  const [categories, setCategories] = useState<string[]>([]);
  const [names, setNames] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [winner, setWinner] = useState<MenuItem | null>(null);
  const [rolling, setRolling] = useState<MenuItem[] | null>(null);
  const lastName = useRef<string>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const list = useRef<FlatList<MenuItem>>(null);
  const reduced = useReducedMotion();
  const spin = useSharedValue(1);
  const burst = useSharedValue(1);
  const pool = filterMenu(categories, names);
  const rows = filterMenu(categories).filter(item => item.name.includes(query.trim()));
  const hasFilters = !!(categories.length || names.length || query);

  useEffect(() => () => clearTimeout(timer.current), []);

  const mascot = useAnimatedStyle(() => {
    const tilt = Math.sin(spin.value * Math.PI * 8);
    const pop = Math.sin(burst.value * Math.PI);
    return {
      transform: [
        { translateY: -Math.abs(tilt) * 9 - pop * 8 },
        { rotate: `${tilt * 16}deg` },
        { scale: 1 + pop * 0.14 },
      ],
    };
  });

  function reset() {
    setQuery('');
    setCategories([]);
    setNames([]);
    setWinner(null);
    Keyboard.dismiss();
    list.current?.scrollToOffset({ offset: 0, animated: !reduced });
  }

  function changeCategories(next: string[]) {
    setCategories(next);
    // A checked dish must stay visible within the active categories.
    if (names.length) setNames(filterMenu(next, names).map(item => item.name));
    setWinner(null);
  }

  function draw() {
    if (rolling) return;
    const choice = drawMenu(pool, lastName.current);
    if (!choice) return;
    Keyboard.dismiss();
    list.current?.scrollToOffset({ offset: 0, animated: !reduced });
    function finish(item: MenuItem) {
      lastName.current = item.name;
      setRolling(null);
      setWinner(item);
      if (reduced) return;
      burst.value = 0;
      burst.value = withTiming(1, { duration: 510, easing: Easing.out(Easing.quad) });
      if (Platform.OS === 'android') {
        Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
      }
    }
    if (reduced || pool.length === 1) return finish(choice);
    setRolling(pool);
    spin.value = 0;
    spin.value = withTiming(1, { duration: spinTime, easing: Easing.out(Easing.quad) });
    timer.current = setTimeout(() => finish(choice), spinTime);
  }

  return (
    <SafeAreaView style={s.root}>
      <View style={s.shell}>
        <View style={s.header}>
          <Text accessibilityRole="header" style={s.title}>สุ่มเมนู</Text>
          {hasFilters && <Button style={s.reset} disabled={!!rolling} onPress={reset}>
            <Feather name="rotate-ccw" size={16} color={c.cyan} />
            <Text style={s.resetText}>ล้างทั้งหมด</Text>
          </Button>}
          <Button style={s.circle} accessibilityLabel="ปิดหน้าสุ่มเมนู" onPress={close}>
            <Feather name="x" size={23} color={c.ink} />
          </Button>
        </View>
        <FlatList
          ref={list} data={rows} keyExtractor={item => item.name}
          scrollEnabled={!rolling} showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          contentContainerStyle={s.content} initialNumToRender={8}
          ListHeaderComponent={<>
            <View style={s.ticket}>
              <View style={s.ticketHead}>
                <Text style={s.display}>LUNCH DRAW</Text>
                <Text style={s.badge}>{rolling ? 'กำลังสุ่ม…' : winner?.category ?? 'มื้อนี้'}</Text>
              </View>
              <View style={s.stage} pointerEvents="none" importantForAccessibility="no-hide-descendants">
                {!reduced && Array.from({ length: 14 }, (_, i) => <Confetti key={i} progress={burst} index={i} />)}
                <Animated.Image style={[s.bowl, mascot]} source={bowl} resizeMode="contain" />
              </View>
              <View accessibilityLiveRegion="polite" accessible
                accessibilityLabel={rolling ? 'กำลังสุ่ม' : winner?.name ?? 'วันนี้กินอะไรดี?'}>
                {rolling ? <RollingName choices={rolling} /> :
                  <Animated.Text key={winner?.name} entering={winner && !reduced ? reveal : undefined}
                    style={s.result}>{winner?.name ?? 'วันนี้กินอะไรดี?'}</Animated.Text>}
              </View>
              <Text style={s.finePrint}>ไอเดียสำหรับมื้อนี้ เมนูที่ร้านอาจเปลี่ยนได้</Text>
            </View>
            <Text style={s.section}>เลือกหมวดที่ชอบ</Text>
            <View style={s.chips}>
              {['ทุกหมวด', ...MENU_CATEGORIES].map((category, index) => {
                const checked = index === 0 ? !categories.length : categories.includes(category);
                return (
                  <Button key={category} accessibilityRole="checkbox" accessibilityState={{ checked }}
                    disabled={!!rolling} style={[s.chip, checked && s.on]}
                    onPress={() => changeCategories(index === 0 ? [] : toggle(categories, category))}>
                    <Feather name={checked ? 'check' : 'plus'} size={15} color={checked ? c.ink : c.muted} />
                    <Text style={[s.chipText, checked && s.ink]}>{category}</Text>
                  </Button>
                );
              })}
            </View>
            <View style={s.sectionRow}>
              <Text style={s.section}>เลือกเฉพาะเมนู</Text>
              {!!names.length && <Button style={s.clear} disabled={!!rolling}
                onPress={() => { setNames([]); setWinner(null); }}>
                <Text style={s.resetText}>ล้าง {names.length} รายการ</Text>
              </Button>}
            </View>
            <Text style={s.hint}>แตะชื่อได้หลายเมนู ถ้าไม่เลือกจะสุ่มทั้งหมวด</Text>
            <View style={s.search}>
              <Feather name="search" size={19} color={c.muted} />
              <TextInput accessibilityLabel="ค้นหาเมนู" placeholder="ค้นหาเมนู เช่น กะเพรา"
                value={query} onChangeText={setQuery} editable={!rolling} style={s.field}
                returnKeyType="search" autoCorrect={false} placeholderTextColor={c.muted} />
              {!!query && <Button style={s.erase} onPress={() => setQuery('')} accessibilityLabel="ล้างคำค้นหา">
                <Feather name="x" size={19} color={c.paper} />
              </Button>}
            </View>
          </>}
          renderItem={({ item }) => {
            const checked = names.includes(item.name);
            return (
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} disabled={!!rolling}
                onPress={() => { setNames(toggle(names, item.name)); setWinner(null); }}
                style={({ pressed }) => [s.dish, pressed && s.pressed]}>
                <View style={[s.checkbox, checked && s.on]}>
                  {checked && <Feather name="check" size={16} color={c.ink} />}
                </View>
                <Text style={[s.name, checked && s.checkedName]}>{item.name}</Text>
                <Text style={s.group}>{item.category}</Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={<Text style={s.empty}>ไม่พบเมนู ลองเปลี่ยนคำค้นหาหรือเลือกทุกหมวด</Text>}
        />
        <View style={s.footer}>
          <Button style={s.draw} onPress={draw} disabled={!!rolling}
            accessibilityState={{ busy: !!rolling, disabled: !!rolling }}>
            <Feather name="shuffle" size={22} color={c.ink} />
            <Text style={s.action}>{rolling ? 'กำลังสุ่ม…' : winner ? 'สุ่มอีกครั้ง' : 'สุ่มเลย'}</Text>
            <Text accessibilityLiveRegion="polite" style={[s.badge, s.dark, s.light]}>{pool.length} เมนู</Text>
          </Button>
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ink },
  shell: { width: '100%', maxWidth: 500, flex: 1, alignSelf: 'center' },
  fill: { flex: 1 },
  card: { backgroundColor: c.yellow, flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 30, paddingLeft: 14, paddingRight: 19, paddingVertical: 13 },
  cardTitle: { fontFamily: f.bold, fontSize: 20, color: c.ink },
  cardHint: { fontFamily: f.body, fontSize: 14, color: c.ink },
  icon: { width: 68, height: 68, transform: [{ rotate: '-10deg' }] },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 12 },
  title: { flex: 1, fontFamily: f.bold, fontSize: 25, color: c.paper },
  circle: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper },
  reset: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46 },
  resetText: { fontFamily: f.bold, fontSize: 14, color: c.cyan },
  content: { paddingHorizontal: 14, paddingBottom: 12 },
  ticket: { padding: 16, borderRadius: 30, backgroundColor: c.yellow, overflow: 'hidden' },
  ticketHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  display: { color: c.ink, fontFamily: f.display, fontSize: 22 },
  badge: { borderRadius: 20, backgroundColor: c.paper, paddingVertical: 4, paddingHorizontal: 12,
    fontFamily: f.bold, color: c.ink, fontSize: 14, overflow: 'hidden' },
  stage: { alignItems: 'center', justifyContent: 'center', height: 110 },
  bowl: { width: 102, height: 102 },
  piece: { position: 'absolute', width: 7, height: 14, borderRadius: 2 },
  result: { color: c.ink, fontFamily: f.bold, fontSize: 27, textAlign: 'center' },
  finePrint: { textAlign: 'center', fontFamily: f.body, fontSize: 13, color: c.ink, marginTop: 3 },
  section: { fontFamily: f.bold, fontSize: 18, color: c.paper, marginTop: 18, marginHorizontal: 4 },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 9 },
  chip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    minHeight: 44, borderRadius: 24, paddingHorizontal: 13, backgroundColor: c.panel },
  chipText: { color: c.paper, fontFamily: f.bold, fontSize: 14 },
  clear: { minHeight: 44, justifyContent: 'flex-end', paddingBottom: 3, paddingHorizontal: 6 },
  hint: { color: c.muted, fontFamily: f.body, fontSize: 14, marginHorizontal: 4, marginTop: 3 },
  search: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.panel, borderRadius: 25,
    paddingLeft: 17, gap: 10, minHeight: 50, marginVertical: 12 },
  field: { flex: 1, paddingVertical: 10, color: c.paper, fontFamily: f.body, fontSize: 16 },
  erase: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  dish: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, gap: 12, minHeight: 54, paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#565253' },
  pressed: { backgroundColor: c.panel },
  name: { flex: 1, color: c.paper, fontFamily: f.body, fontSize: 16 },
  checkedName: { fontFamily: f.bold, color: c.cyan },
  group: { fontFamily: f.body, fontSize: 13, color: c.muted },
  checkbox: { alignItems: 'center', justifyContent: 'center', width: 24, height: 24,
    borderRadius: 8, borderColor: c.muted, borderWidth: 1 },
  on: { backgroundColor: c.cyan, borderColor: c.cyan },
  empty: { fontFamily: f.body, fontSize: 15, color: c.muted, textAlign: 'center', paddingVertical: 18 },
  footer: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12 },
  draw: { backgroundColor: c.coral, flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingLeft: 22, paddingRight: 14, paddingVertical: 10, minHeight: 60, borderRadius: 32 },
  action: { fontFamily: f.bold, flex: 1, fontSize: 19, color: c.ink },
  dark: { backgroundColor: c.ink },
  ink: { color: c.ink },
  light: { color: c.paper },
});
