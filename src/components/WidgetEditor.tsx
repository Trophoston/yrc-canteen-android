import type { WidgetPreferences, WidgetState, WidgetStatKey } from '@/src/canteen/types';
import HelloWidget, { buildPalette, getWidgetLayout, luminance, NEXT_LUNCH, REFRESH_CLICK_ACTION } from '@/widget/HelloWidget';
import { Feather } from '@expo/vector-icons';
import { Image as PreviewImage } from 'expo-image';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type { HexColor } from 'react-native-android-widget';
import { AndroidWidget } from 'react-native-android-widget/src/AndroidWidget';
import { buildWidgetTree } from 'react-native-android-widget/src/api/build-widget-tree';
import type { ClickableArea } from 'react-native-android-widget/src/api/private.types';
import Animated, { FadeIn, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import ColorPicker from './ColorPicker';
import { color, font } from './theme';

interface WidgetEditorProps {
  state: WidgetState;
  prefs: WidgetPreferences;
  onChange: (partial: Partial<WidgetPreferences>) => void;
  onRefresh: () => void;
  refreshing: boolean;
}

const { ink, paper: white, cyan, sage, yellow } = color;
const { body: regular, bold } = font;

const sizes = ['2×1', '4×1', '2×2', '4×2', '4×3', '3×4'] as const;
// The native preview API is Android-only. Keep other Expo targets usable for layout review.
const screenshots = Platform.OS === 'android' ? null : {
  '2×1': require('@/assets/images/widget-preview-2x1.png'),
  '4×1': require('@/assets/images/widget-preview-4x1.png'),
  '2×2': require('@/assets/images/widget-preview-2x2.png'),
  '4×2': require('@/assets/images/widget-preview-4x2.png'),
  '4×3': require('@/assets/images/widget-preview-4x3.png'),
  '3×4': require('@/assets/images/widget-preview-3x4.png'),
};
const sections = ['สี', 'ตัวอักษร', 'รายละเอียด'] as const;
const colors = [
  [color.coral, 'ส้มปะการัง'], [yellow, 'เหลือง'], [sage, 'เขียวหม่น'],
  [color.blue, 'ม่วง'], ['#FFF9ED', 'ขาวนวล'], [ink, 'ดำ'],
] as const;
const stats: [Exclude<WidgetStatKey, 'income'>, string][] = [
  ['today', 'ใช้วันนี้'], ['last', 'ล่าสุด'], ['count', 'จำนวนรายการ'], ['biggest', 'จ่ายสูงสุด'],
];
const colorLabels = { backgroundColor: 'สีพื้นหลัง', textColor: 'สีตัวอักษร' };
type ColorField = keyof typeof colorLabels;

function previewDimensions(size: typeof sizes[number], full: number) {
  const half = Math.round(full / 2);
  switch (size) {
    case '3×4': return { width: Math.min(225, full), height: 285 };
    case '2×1': return { width: half, height: Math.round(half * 0.48) };
    case '4×1': return { width: full, height: Math.round(full * 0.22) };
    case '2×2': return { width: half, height: half };
    case '4×2': return { width: full, height: Math.round(full * 0.43) };
    case '4×3': return { width: full, height: Math.max(215, Math.round(full * 0.63)) };
  }
}

const scenarios = [
  ['account', 'บัญชีฉัน'], ['normal', 'ยอดปกติ'], ['low', 'ใกล้หมด'], ['details', 'ข้อมูลครบ'],
  ['empty', 'ไม่มีรายการ'],
] as const;
type Scenario = typeof scenarios[number][0];

// These snapshots live in the editor only. Never mix sample purchases into a real balance.
function example(scenario: Exclude<Scenario, 'account'>, prefs: WidgetPreferences): WidgetState {
  const low = scenario === 'low';
  const detailed = scenario === 'details';
  return {
    status: 'ready',
    balance: low ? '฿12.00' : detailed ? '฿1,245.50' : '฿295.00',
    ownerName: null,
    lastUpdatedAt: Date.now(),
    theme: prefs.theme,
    backgroundColor: prefs.backgroundColor,
    textColor: prefs.textColor,
    font: prefs.font,
    fontSize: prefs.fontSize,
    showExtras: prefs.showExtras,
    visibleStats: prefs.visibleStats,
    showPet: prefs.showPet,
    showPhrases: prefs.showPhrases,
    extras: scenario === 'empty' || low ? null : {
      todaySpent: detailed ? '฿185.50' : '฿65.00',
      transactionCount: detailed ? '5' : '2',
      biggestExpense: detailed ? '฿65.50' : '฿40.00',
      lastTransaction: { amount: detailed ? '-฿30.00' : '-฿25.00', time: null },
      income: null,
      spentToday: true,
    },
  };
}

const reveal = FadeIn.duration(130).reduceMotion(ReduceMotion.System);

function NativePreview({ data, width, height, onRefresh }: {
  data: WidgetState;
  width: number;
  height: number;
  onRefresh: () => void;
}) {
  // Use the same native renderer as WidgetPreview, retaining the previous bitmap
  // until the next one is ready instead of flashing a spinner on every tap.
  const reduced = useReducedMotion();
  const [frame, setFrame] = useState<{
    uri: string; width: number; height: number; refresh?: ClickableArea; lunch?: ClickableArea;
  }>();
  const [lunchIndex, setLunchIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const tree = buildWidgetTree(<HelloWidget state={data} width={width} height={height} lunchIndex={lunchIndex} />);
        const result = await AndroidWidget.createPreview(tree, width, height);
        if (!active) return;
        setFailed(false);
        setFrame({
          uri: 'data:image/png;base64,' + result.base64Image, width, height,
          refresh: result.clickableAreas.find(area => area.clickAction === REFRESH_CLICK_ACTION),
          lunch: result.clickableAreas.find(area => area.clickAction === NEXT_LUNCH),
        });
      } catch {
        if (active) setFailed(true);
      }
    }, 36);
    return () => { active = false; clearTimeout(timer); };
  }, [data, width, height, lunchIndex]);
  if (failed) return <Text style={s.tipLabel}>แสดงตัวอย่างไม่ได้ ลองเลือกขนาดอีกครั้ง</Text>;
  if (!frame) return <View style={{ width, height, justifyContent: 'center' }}><ActivityIndicator color={ink} /></View>;
  const area = frame.refresh;
  const lunch = frame.lunch;
  return (
    <View style={{ width: frame.width, height: frame.height }}>
      <PreviewImage source={frame.uri} transition={reduced ? 0 : 135} cachePolicy="none"
        style={StyleSheet.absoluteFill} contentFit="contain" accessibilityLabel="ตัวอย่างวิดเจ็ต" />
      {area && <Pressable accessibilityRole="button" accessibilityLabel="อัปเดตตัวอย่าง" onPress={onRefresh}
        style={{ position: 'absolute', left: area.left, top: area.top, width: area.width, height: area.height }} />}
      {lunch && <Pressable accessibilityRole="button" accessibilityLabel="ดูข้อความถัดไป"
        onPress={() => setLunchIndex(i => i + 1)}
        style={{ position: 'absolute', left: lunch.left, top: lunch.top, width: lunch.width, height: lunch.height }} />}
    </View>
  );
}

function Preview({ state, prefs, onChange, onRefresh, refreshing }: WidgetEditorProps) {
  const [size, setSize] = useState<typeof sizes[number]>('4×3');
  const [width, setWidth] = useState(0);
  const [selection, setSelection] = useState<Scenario>('account');
  const hasBalance = state.status === 'ready' && !!state.balance;
  const scenario = selection === 'account' && !hasBalance ? 'normal' : selection;
  const sample = scenario !== 'account';
  const data = useMemo(() => scenario === 'account' ? state : example(scenario, prefs), [scenario, state, prefs]);
  const dimensions = previewDimensions(size, width);
  const layout = width > 0 && !screenshots
    ? getWidgetLayout(data, dimensions.width, dimensions.height)
    : null;
  const capacity = layout?.statCapacity ?? 0;
  const selectedCount = Math.min(2, prefs.visibleStats.length);
  const expandedSize = width < 245 ? '3×4' : '4×3';

  function select(next: Scenario) {
    setSelection(next);
    if (next === 'details' && capacity < 2) setSize(expandedSize);
    if ((next === 'empty' || next === 'low') && !layout?.canShowPhrases) setSize(expandedSize);
  }

  function guidance() {
    if (!layout) return null;
    if (scenario === 'empty' || scenario === 'low') {
      if (!layout.canShowPhrases) return { text: 'ขนาดนี้แสดงเฉพาะยอดเงิน', action: `ดู ${expandedSize}`, onPress: () => setSize(expandedSize) };
      if (!prefs.showPhrases) return {
        text: 'ปิดข้อความสุ่มอยู่', action: 'เปิดข้อความ', onPress: () => onChange({ showPhrases: true }),
      };
      return null;
    }
    if (!prefs.showExtras || !selectedCount) {
      if (scenario !== 'details') return null;
      return {
        text: 'ยังไม่ได้เลือกข้อมูลเสริม', action: 'เปิดข้อมูลเสริม',
        onPress: () => onChange({
          showExtras: true, visibleStats: selectedCount ? prefs.visibleStats : ['today', 'last'],
        }),
      };
    }
    if (capacity < selectedCount && size !== expandedSize) return {
      text: capacity ? 'ขนาดนี้แสดงข้อมูลเสริมได้ 1 รายการ' : 'ขนาดนี้ไม่มีพื้นที่สำหรับข้อมูลเสริม',
      action: `ดู ${expandedSize}`, onPress: () => setSize(expandedSize),
    };
    if (layout.stats.length < selectedCount && scenario === 'account') return {
      text: 'ข้อมูลวันนี้ยังไม่ครบ',
      action: 'ลองข้อมูลจำลอง', onPress: () => select('details'),
    };
    return null;
  }
  const tip = guidance();

  return (
    <View style={s.stage}>
      <View style={s.row}>
        <Text style={s.title}>PREVIEW</Text>
        {refreshing && !sample && <ActivityIndicator size="small" color={ink} />}
        <Text style={s.previewHint} accessibilityLiveRegion="polite">
          {screenshots ? 'ภาพนิ่ง • ดูผลจริงบน Android' : sample ? 'ข้อมูลจำลอง' : 'ยอดเงินจริงจากบัญชี'}
        </Text>
      </View>
      {!screenshots && (
        <View style={s.selector}>
          {scenarios.map(([id, label]) => id === 'account' && !hasBalance ? null : (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityLabel={id === 'account' ? 'ยอดเงินจริงจากบัญชี' : `ข้อมูลจำลอง ${label}`}
              accessibilityState={{ checked: id === scenario }}
              onPress={() => select(id)}
              style={({ pressed }) => [s.scenario, id === scenario && s.sample, pressed && s.pressed]}
            >
              <Text style={s.scenarioText}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={s.selector}>
        {sizes.map(item => (
          <Pressable
            key={item}
            accessibilityRole="radio"
            accessibilityLabel={`ดูตัวอย่างขนาด ${item}`}
            accessibilityState={{ checked: item === size }}
            onPress={() => setSize(item)}
            style={({ pressed }) => [s.size, item === size && s.selectedSize, pressed && s.pressed]}
          >
            <Text adjustsFontSizeToFit numberOfLines={1} style={[s.sizeText, item === size && s.selectedSizeText]}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <View
        style={s.preview}
        onLayout={event => setWidth(Math.min(380, Math.floor(event.nativeEvent.layout.width) - 2))}
      >
        {width > 0 && (screenshots ? (
          <Image
            source={screenshots[size]}
            accessibilityLabel={`ภาพตัวอย่างวิดเจ็ตขนาด ${size}`}
            resizeMode="contain"
            style={dimensions}
          />
        ) : (
          <NativePreview
            key={sample ? 'sample' : 'account'}
            data={data}
            {...dimensions}
            onRefresh={() => {
              if (sample) select(scenario === 'normal' ? 'low' : scenario === 'low' ? 'details' : scenario === 'details' ? 'empty' : 'normal');
              else if (!refreshing) onRefresh();
            }}
          />
        ))}
      </View>
      {tip && (
        <Animated.View key={tip.text} entering={reveal}>
          <Pressable accessibilityRole="button" onPress={tip.onPress} style={s.tip}>
            <Text style={s.tipLabel}>{tip.text}</Text>
            <Text style={s.tipLink}>{tip.action}</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

function Choices<T extends string>({ values, selected, onSelect }: {
  values: [T, string][];
  selected: T;
  onSelect: (value: T) => void;
}) {
  return (
    <View style={s.row}>
      {values.map(([value, label]) => (
        <Pressable
          key={value}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === selected }}
          onPress={() => onSelect(value)}
          style={({ pressed }) => [s.option, value === selected && s.active, pressed && s.pressed]}
        >
          <Text style={[s.optionText, value === selected && s.activeText]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

type ControlsProps = Pick<WidgetEditorProps, 'prefs' | 'onChange'>;

function ColorControls({ prefs, onChange }: ControlsProps) {
  const [field, setField] = useState<ColorField | null>(null);
  const { surface, ink: foreground } = buildPalette(prefs.theme, prefs.backgroundColor, prefs.textColor);
  const a = luminance(surface);
  const b = luminance(foreground);
  const lowContrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5;

  function palette(key: ColorField, current: HexColor) {
    const custom = !colors.some(([hex]) => hex === current.toUpperCase());
    return (
      <View>
        <View style={s.row}>
          <Text style={s.label}>{colorLabels[key]}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`ใช้${colorLabels[key]}อัตโนมัติ`}
            disabled={!prefs[key]}
            onPress={() => onChange({ [key]: null })}
            style={s.auto}
          >
            <Text style={[s.hint, prefs[key] && s.link]}>{prefs[key] ? 'คืนค่าอัตโนมัติ' : 'อัตโนมัติ'}</Text>
          </Pressable>
        </View>
        <View style={s.swatches}>
          {colors.map(([hex, title]) => {
            const checked = current.toUpperCase() === hex;
            return (
              <Pressable
                key={hex}
                accessibilityRole="radio"
                accessibilityLabel={`${colorLabels[key]} ${title}`}
                accessibilityState={{ checked }}
                style={s.touch}
                onPress={() => onChange({ [key]: hex })}
              >
                <View style={[s.dot, { backgroundColor: hex }]}>
                  {checked && <Feather name="check" size={21} color={hex === ink ? white : ink} />}
                </View>
              </Pressable>
            );
          })}
          <Pressable
            accessibilityLabel={`กำหนด${colorLabels[key]}เอง ${current}`}
            accessibilityRole="button"
            style={s.touch}
            onPress={() => setField(key)}
          >
            <View style={[s.dot, { backgroundColor: custom ? current : '#4D4B4B' }]}>
              <Feather name="sliders" size={17} color={custom && luminance(current) > 0.22 ? ink : white} />
            </View>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <>
      <Choices
        values={[['light', 'ธีมสว่าง'], ['dark', 'ธีมมืด']]}
        selected={prefs.theme}
        onSelect={theme => onChange({ theme, backgroundColor: null, textColor: null })}
      />
      {palette('backgroundColor', surface)}
      {palette('textColor', foreground)}
      {lowContrast && (
        <Pressable accessibilityRole="button" onPress={() => onChange({ textColor: null })}>
          <Text style={s.warning}>สีใกล้กันจนอ่านยาก แตะเพื่อปรับสีตัวอักษรอัตโนมัติ</Text>
        </Pressable>
      )}
      {field && (
        <ColorPicker
          visible
          title={colorLabels[field]}
          initialColor={field === 'backgroundColor' ? surface : foreground}
          recent={prefs.recentColors}
          onClose={() => setField(null)}
          onClear={() => {
            onChange({ [field]: null });
            setField(null);
          }}
          onSelect={hex => {
            const recentColors = [hex, ...prefs.recentColors.filter(c => c.toLowerCase() !== hex.toLowerCase())];
            onChange({ [field]: hex, recentColors: recentColors.slice(0, 8) });
            setField(null);
          }}
        />
      )}
    </>
  );
}

function Details({ prefs, onChange }: ControlsProps) {
  const visible = prefs.visibleStats.filter(key => key !== 'income').slice(0, 2);
  function toggle(key: 'showPet' | 'showExtras' | 'showPhrases', title: string, hint: string) {
    return (
      <View style={s.row}>
        <View style={s.grow}>
          <Text style={s.label}>{title}</Text>
          <Text style={s.hint}>{hint}</Text>
        </View>
        <Switch
          accessibilityLabel={title}
          trackColor={{ false: '#646161', true: cyan }}
          thumbColor={prefs[key] ? ink : white}
          value={prefs[key]}
          onValueChange={value => onChange({ [key]: value })}
        />
      </View>
    );
  }

  return (
    <>
      {toggle('showPet', 'เพื่อนตัวน้อย', 'สีหน้าเปลี่ยนไปตามยอดเงินคงเหลือ')}
      {toggle('showPhrases', 'ข้อความสุ่ม', 'เมื่อไม่มีข้อมูลเสริม จะแนะนำเมนูหรือเตือนให้เติมเงินถ้ายอดต่ำกว่า 25 บาท')}
      {toggle('showExtras', 'ข้อมูลเสริม', 'เลือกได้ 2 รายการในขนาด 4×3 และ 3×4 แตะซ้ำเพื่อเอาออก')}
      {prefs.showExtras && (
        <View style={s.statGrid}>
          {stats.map(([key, label]) => {
            const order = visible.indexOf(key);
            const checked = order !== -1;
            const disabled = !checked && visible.length === 2;
            return (
              <Pressable
                key={key}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled }}
                disabled={disabled}
                style={({ pressed }) => [
                  s.option, s.stat, checked && s.active, (pressed || disabled) && s.pressed,
                ]}
                onPress={() => onChange({
                  visibleStats: checked ? visible.filter(item => item !== key) : [...visible, key],
                })}
              >
                {checked && <Text style={s.order}>{order + 1}</Text>}
                <Text style={[s.optionText, checked && s.activeText]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </>
  );
}

export default function WidgetEditor({ prefs, onChange, ...props }: WidgetEditorProps) {
  const [section, setSection] = useState<typeof sections[number]>('สี');
  const [height, setHeight] = useState(0);
  const { fontScale } = useWindowDimensions();
  const pinPreview = (height === 0 || height >= 630) && fontScale <= 1.2;
  const preview = <Preview prefs={prefs} onChange={onChange} {...props} />;

  return (
    <View style={s.grow} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
      {pinPreview && preview}
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {!pinPreview && preview}
        <Text style={[s.hint, s.resizeHint]}>ขนาดที่เลือกใช้ดูตัวอย่างเท่านั้น ถ้าต้องการปรับขนาดจริง ให้แตะวิดเจ็ตบนหน้าจอหลักค้างไว้แล้วลากขอบ</Text>
        <View style={s.panel}>
          <View style={s.row}>
            {sections.map(item => (
              <Pressable
                key={item}
                accessibilityRole="tab"
                accessibilityState={{ selected: section === item }}
                onPress={() => setSection(item)}
                style={({ pressed }) => [s.tab, item === section && s.selectedTab, pressed && s.pressed]}
              >
                <Text style={[s.optionText, section === item && s.activeText]}>{item}</Text>
              </Pressable>
            ))}
          </View>
          <Animated.View key={section} entering={reveal} style={s.controls}>
          {section === 'สี' ? (
            <ColorControls prefs={prefs} onChange={onChange} />
          ) : section === 'ตัวอักษร' ? (
            <>
              <Text style={s.label}>ฟอนต์</Text>
              <Choices
                selected={prefs.font}
                values={[['line-seed', 'LINE Seed'], ['system', 'ฟอนต์ในเครื่อง']]}
                onSelect={font => onChange({ font })}
              />
              <Text style={s.label}>ขนาดตัวอักษร</Text>
              <Choices
                selected={prefs.fontSize}
                values={[['small', 'เล็ก'], ['medium', 'กลาง'], ['large', 'ใหญ่']]}
                onSelect={fontSize => onChange({ fontSize })}
              />
            </>
          ) : (
            <Details prefs={prefs} onChange={onChange} />
          )}
          </Animated.View>
        </View>
        <Text style={[s.hint, s.note]}>บันทึกอัตโนมัติ ใช้รูปแบบเดียวกันทั้ง 6 ขนาด</Text>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  controls: { gap: 12 },
  content: { paddingBottom: 18 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  stage: { marginHorizontal: 14, padding: 12, gap: 8, backgroundColor: sage, borderRadius: 30 },
  selector: { flexDirection: 'row', alignItems: 'center' },
  scenario: { flexGrow: 1, flexShrink: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 22, minHeight: 44, paddingHorizontal: 3 },
  scenarioText: { fontFamily: bold, fontSize: 13, color: ink, textAlign: 'center' },
  sample: { backgroundColor: white },
  resizeHint: { marginTop: 12, marginHorizontal: 22 },
  tip: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, paddingHorizontal: 4, minHeight: 36 },
  tipLabel: { color: ink, fontFamily: regular, fontSize: 13, flexShrink: 1 },
  tipLink: { color: ink, fontFamily: bold, fontSize: 13, textDecorationLine: 'underline' },
  title: { fontFamily: font.display, fontSize: 22, marginLeft: 6, color: ink },
  previewHint: { color: ink, fontFamily: regular, fontSize: 13, marginRight: 6, flexShrink: 1 },
  preview: { alignItems: 'center', justifyContent: 'center', minHeight: 88 },
  size: { flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 44, borderRadius: 24 },
  selectedSize: { backgroundColor: ink },
  sizeText: { fontFamily: bold, color: ink, fontSize: 15 },
  selectedSizeText: { color: white },
  panel: { backgroundColor: color.panel, borderRadius: 30, margin: 14, padding: 14, gap: 12 },
  tab: { flexGrow: 1, flexShrink: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 24 },
  selectedTab: { backgroundColor: white },
  option: { flex: 1, minHeight: 44, backgroundColor: ink, alignItems: 'center', justifyContent: 'center', borderRadius: 26 },
  active: { backgroundColor: cyan },
  optionText: { color: white, fontFamily: bold, fontSize: 14, textAlign: 'center', flexShrink: 1 },
  activeText: { color: ink },
  pressed: { opacity: 0.58 },
  label: { color: white, fontFamily: bold, fontSize: 16 },
  hint: { color: color.muted, fontFamily: regular, fontSize: 13 },
  link: { color: cyan },
  auto: { minHeight: 39, justifyContent: 'center' },
  swatches: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  touch: { width: '14.28%', minWidth: 36, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  warning: { color: yellow, fontFamily: regular, fontSize: 14, paddingVertical: 8 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: '45%', flexDirection: 'row', gap: 6, paddingHorizontal: 6 },
  order: { width: 19, height: 19, borderRadius: 10, backgroundColor: ink, textAlign: 'center', color: cyan, fontFamily: bold, fontSize: 12 },
  note: { textAlign: 'center', paddingHorizontal: 14 },
});
