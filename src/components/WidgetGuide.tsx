import { showAlert } from '@/src/components/AppAlert';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, Linking,
  Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { color as c, font as f } from './theme';

type Props = { close: () => void; showLog: () => void; openEditor: () => void };
const preview = require('../../assets/images/widget-preview-4x2.png');
const bowl = require('../../assets/images/bowl.png');

const steps = [
  {
    title: 'กดค้างที่ว่างบนหน้าจอ',
    body: 'กลับไปที่หน้าจอหลักของโทรศัพท์ Android กดพื้นที่ว่างค้างไว้ แล้วเลือก “วิดเจ็ต”',
    tip: 'ก่อนเริ่ม อย่าลืมเข้าสู่ระบบในแอปด้วยบัญชีโรงอาหารของโรงเรียนนะ',
    color: c.sage,
  },
  {
    title: 'เพิ่ม YRC Canteen',
    body: 'ค้นหา “YRC Canteen” เลือกขนาดที่ชอบ แล้วลากวิดเจ็ตไปวางบนหน้าจอหลัก',
    tip: 'ลองเริ่มที่ 4 × 2 ถ้าโทรศัพท์มีปุ่ม “เพิ่ม” ก็แตะปุ่มนั้นได้เลย',
    color: c.cyan,
  },
  {
    title: 'ปรับขนาดให้พอดี',
    body: 'กดวิดเจ็ตค้างไว้แล้วปล่อย ลากจุดบนขอบกรอบเพื่อปรับขนาด จากนั้นแตะที่ว่างเพื่อจบ',
    tip: 'ถ้าขยายไม่ได้ ลองย้ายไอคอนข้าง ๆ ออกก่อน หรือเลือกวิดเจ็ตขนาดเล็กลง',
    color: c.yellow,
  },
  {
    title: 'เช็กยอดได้เลย',
    body: 'แตะลูกศรวงกลมบนวิดเจ็ตเพื่อดูยอดล่าสุด หรือแตะที่ยอดเงินเพื่อเปิดแอป',
    tip: 'เปลี่ยนสี ตัวอักษร และข้อมูลที่แสดงได้ในเมนู “วิดเจ็ต” ของแอป',
    color: c.sage,
  },
];

function Diagram({ step, motion }: { step: number; motion: Animated.Value }) {
  const offset = (distance: number) => motion.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  const hand = <MaterialCommunityIcons name="gesture-tap" color={c.ink} size={40} />;
  return (
    <View style={s.diagram} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {step === 0 && <>
        <Animated.View style={[s.touch, { transform: [{ scale: motion.interpolate({
          inputRange: [0, 1], outputRange: [1.22, 1],
        }) }] }]}>
          <MaterialCommunityIcons name="gesture-tap-hold" color={c.ink} size={46} />
        </Animated.View>
        <View style={s.dock}>
          <Feather name="image" color={c.ink} size={22} />
          <View style={s.menu}>
            <Feather name="grid" color={c.ink} size={19} />
            <Text style={s.menuLabel} maxFontSizeMultiplier={1.2}>วิดเจ็ต</Text>
          </View>
          <Feather name="settings" color={c.ink} size={22} />
        </View>
      </>}
      {step === 1 && <>
        <View style={s.slot} />
        <Animated.View style={[s.drag, { transform: [{ translateY: offset(49) }] }]}>
          <Image source={preview} style={s.widget} resizeMode="contain" />
          <View style={s.dragHand}>{hand}</View>
        </Animated.View>
        <View style={s.search}>
          <Feather name="search" color={c.ink} size={18} />
          <Text style={s.menuLabel} maxFontSizeMultiplier={1.2}>YRC Canteen</Text>
          <Feather name="arrow-up" color={c.ink} size={18} />
        </View>
      </>}
      {step === 2 && <View style={s.frame}>
        <Image source={preview} style={s.widget} resizeMode="contain" />
        <View style={[s.handle, { left: -8 }]} />
        <View style={[s.handle, { right: -8 }]} />
        <View style={[s.handle, { bottom: -8 }]} />
        <View style={[s.handle, { top: -8 }]} />
        <Animated.View style={[s.resize, { transform: [{ translateX: offset(-36) }] }]}>
          <MaterialCommunityIcons name="gesture-swipe-right" color={c.ink} size={44} />
        </Animated.View>
      </View>}
      {step === 3 && <View style={s.largeWidget}>
        <Image source={preview} style={s.widget} resizeMode="contain" />
        <Animated.View style={[s.refresh, { transform: [{ translateY: offset(24) }] }]}>
          <MaterialCommunityIcons name="gesture-tap" color={c.paper} size={39} />
        </Animated.View>
      </View>}
    </View>
  );
}

async function visit(url: string) {
  try { await Linking.openURL(url); }
  catch { showAlert('เปิดลิงก์ไม่ได้', url); }
}

export default function WidgetGuide({ close, showLog, openEditor }: Props) {
  const [step, setStep] = useState(0);
  const [reduced, setReduced] = useState(true);
  const motion = useRef(new Animated.Value(1)).current;
  const scroll = useRef<ScrollView>(null);
  const item = steps[step];
  const last = step === steps.length - 1;
  const progress = `ขั้นตอนที่ ${step + 1} จาก ${steps.length}`;

  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); });
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    motion.setValue(reduced ? 1 : 0);
    if (reduced) return;
    const gesture = Animated.timing(motion, {
      toValue: 1, duration: 460, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    gesture.start();
    return () => gesture.stop();
  }, [step, motion, reduced]);

  function move(next: number) {
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <SafeAreaView style={s.root}>
      <View style={s.shell}>
        <View style={s.header}>
          <Text accessibilityRole="header" style={s.heading}>วิธีเพิ่มวิดเจ็ต</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="ปิดคู่มือ" onPress={close}
            style={({ pressed }) => [s.close, pressed && s.pressed]}>
            <Feather name="x" size={23} color={c.ink} />
          </Pressable>
        </View>
        <ScrollView ref={scroll} contentContainerStyle={s.page}>
          <View style={[s.stage, { backgroundColor: item.color }]}>
            <View style={s.bubble}>
              <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${progress} ${item.title} ${item.body}`}>
                <Text style={s.title}>{item.title}</Text>
                <Text style={s.description}>{item.body}</Text>
              </View>
              <View style={s.controls}>
                <Text accessibilityLabel={progress} style={s.counter}>{step + 1} / {steps.length}</Text>
                {!!step && <Pressable accessibilityRole="button" onPress={() => move(step - 1)}
                  style={({ pressed }) => [s.back, pressed && s.pressed]}>
                  <Text style={s.menuLabel}>ย้อนกลับ</Text>
                </Pressable>}
                <Pressable accessibilityRole="button" onPress={last ? close : () => move(step + 1)}
                  style={({ pressed }) => [s.next, pressed && s.pressed]}>
                  <Text style={s.nextLabel}>{last ? 'เสร็จแล้ว' : 'ถัดไป'}</Text>
                  <Feather name={last ? 'check' : 'arrow-right'} size={18} color={c.paper} />
                </Pressable>
              </View>
              <View style={s.tail} />
            </View>
            <Diagram step={step} motion={motion} />
          </View>
          <View style={s.tip}>
            <Image source={bowl} style={s.avatar} accessible={false} />
            <Text style={s.tipText}>{item.tip}</Text>
          </View>
          {last && <Pressable accessibilityRole="button" onPress={openEditor}
            style={({ pressed }) => [s.editor, pressed && s.pressed]}>
            <Text style={s.menuLabel}>ปรับแต่งวิดเจ็ต</Text>
            <Feather name="sliders" color={c.ink} size={20} />
          </Pressable>}
          <View style={s.support}>
            <Text style={s.supportTitle}>ยอดเงินไม่อัปเดต?</Text>
            <Text style={s.detail}>เช็กอินเทอร์เน็ตแล้วลองรีเฟรชอีกครั้ง หากเว็บโรงอาหารปิดปรับปรุงหรือเปลี่ยนแปลง แอปอาจดึงยอดไม่ได้ชั่วคราว</Text>
            <Pressable accessibilityRole="button" onPress={showLog}
              style={({ pressed }) => [s.log, pressed && s.pressed]}>
              <Feather name="terminal" color={c.cyan} size={18} />
              <Text style={s.link}>บันทึกการทำงาน</Text>
              <Feather name="chevron-right" color={c.cyan} size={18} />
            </Pressable>
          </View>
          <View style={s.links}>
            <Pressable accessibilityRole="link" accessibilityLabel="Instagram ของผู้พัฒนา"
              style={s.back} onPress={() => visit('https://www.instagram.com/trophoston/')}>
              <Text style={s.link}>@trophoston ↗</Text>
            </Pressable>
            <Pressable accessibilityRole="link" accessibilityLabel="ซอร์สโค้ดบน GitHub"
              style={s.back} onPress={() => visit('https://github.com/Trophoston/yrc-canteen-android')}>
              <Text style={s.link}>GitHub ↗</Text>
            </Pressable>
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
  heading: { fontFamily: f.bold, fontSize: 25, color: c.paper, flex: 1 },
  close: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper },
  pressed: { opacity: 0.68 },
  page: { gap: 14, paddingHorizontal: 14, paddingVertical: 6 },
  stage: { borderRadius: 34, padding: 12, overflow: 'hidden' },
  bubble: { backgroundColor: c.paper, padding: 18, gap: 14, borderRadius: 24 },
  tail: { alignSelf: 'center', position: 'absolute', bottom: -9, width: 20, height: 20,
    borderRadius: 3, transform: [{ rotate: '45deg' }], backgroundColor: c.paper },
  title: { fontFamily: f.bold, fontSize: 21, color: c.ink, marginBottom: 5 },
  description: { fontFamily: f.body, fontSize: 17, lineHeight: 26, color: c.panel },
  controls: { gap: 8, alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end' },
  counter: { fontFamily: f.display, fontSize: 21, color: c.ink, marginRight: 'auto' },
  back: { justifyContent: 'center', minHeight: 48, paddingHorizontal: 5 },
  menuLabel: { fontFamily: f.bold, fontSize: 16, color: c.ink },
  next: { backgroundColor: c.ink, minHeight: 48, borderRadius: 26, paddingHorizontal: 16,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  nextLabel: { fontFamily: f.bold, fontSize: 16, color: c.paper },
  diagram: { height: 195, alignItems: 'center', justifyContent: 'center', paddingTop: 12 },
  touch: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: c.ink, borderStyle: 'dashed', marginBottom: 15 },
  dock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly',
    width: '100%', backgroundColor: c.paper, borderRadius: 26, paddingVertical: 8 },
  menu: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16,
    backgroundColor: c.yellow, minHeight: 46, borderRadius: 24 },
  slot: { position: 'absolute', top: 23, width: 199, height: 96, borderRadius: 22,
    borderWidth: 2, borderColor: c.ink, borderStyle: 'dashed' },
  drag: { position: 'absolute', top: 32, width: 181, aspectRatio: 1020 / 444, zIndex: 1 },
  dragHand: { position: 'absolute', bottom: -19, alignSelf: 'center' },
  search: { position: 'absolute', bottom: 6, alignItems: 'center', flexDirection: 'row',
    backgroundColor: c.paper, borderRadius: 24, gap: 14, paddingVertical: 10, paddingHorizontal: 18 },
  widget: { width: '100%', height: '100%' },
  frame: { borderColor: c.ink, borderWidth: 2, borderRadius: 22, width: '78%', maxWidth: 250,
    aspectRatio: 2, padding: 7, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 15, height: 15, borderRadius: 8, borderColor: c.ink, borderWidth: 2,
    backgroundColor: c.paper, position: 'absolute' },
  resize: { position: 'absolute', right: -19, top: '55%' },
  largeWidget: { width: '90%', maxWidth: 290, aspectRatio: 1020 / 444 },
  refresh: { position: 'absolute', top: '23%', right: '2%' },
  tip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 12 },
  avatar: { width: 52, height: 52, resizeMode: 'contain' },
  tipText: { flex: 1, fontFamily: f.body, fontSize: 16, lineHeight: 24, color: c.paper },
  editor: { backgroundColor: c.yellow, borderRadius: 28, minHeight: 54, gap: 12, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center' },
  support: { padding: 17, paddingBottom: 8, gap: 5, backgroundColor: c.panel, borderRadius: 22 },
  supportTitle: { fontFamily: f.bold, fontSize: 17, color: c.paper },
  detail: { fontFamily: f.body, fontSize: 15, lineHeight: 23, color: c.muted },
  log: { alignItems: 'center', flexDirection: 'row', gap: 9, minHeight: 48 },
  links: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap' },
  link: { fontFamily: f.bold, fontSize: 15, color: c.cyan, flexShrink: 1 },
});
