import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  type GestureResponderEvent,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { color, font } from './theme';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (value: number) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const n = Number.parseInt(h, 16);
  if (Number.isNaN(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

interface ColorPickerProps {
  visible: boolean;
  initialColor?: string | null;
  recent?: string[];
  title?: string;
  onClose: () => void;
  onSelect: (hex: string) => void;
  /** Optional "follow theme" reset. */
  onClear?: () => void;
}

export default function ColorPicker(props: ColorPickerProps) {
  if (!props.visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={props.onClose}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="ปิดจานสี"
          accessibilityRole="button"
          style={StyleSheet.absoluteFill}
          onPress={props.onClose}
        />
        <PickerPanel {...props} />
      </View>
    </Modal>
  );
}

function PickerPanel({
  initialColor,
  recent = [],
  title = 'เลือกสี',
  onClose,
  onSelect,
  onClear,
}: ColorPickerProps) {
  const { width, height } = useWindowDimensions();
  const fieldWidth = Math.min(width - 72, 324);
  const fieldHeight = Math.min(fieldWidth, Math.max(110, Math.round(height * 0.31)));
  const [hsv, setHsv] = useState(() => {
    const { r, g, b } = hexToRgb(initialColor ?? '') ?? hexToRgb(color.coral)!;
    return rgbToHsv(r, g, b);
  });
  const [input, setInput] = useState<string | null>(null);
  const { h, s, v } = hsv;
  const rgb = hsvToRgb(h, s, v);
  const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
  const hue = hsvToRgb(h, 1, 1);
  const invalid = input !== null && !hexToRgb(input);

  // The touch targets stay mounted across drag updates and only change with screen dimensions.
  const gestures = useMemo(() => {
    function pan(update: (event: GestureResponderEvent) => void) {
      return PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: update,
        onPanResponderMove: update,
      }).panHandlers;
    }

    return {
      saturation: pan(({ nativeEvent: { locationX, locationY } }) => {
        setInput(null);
        setHsv(prev => ({
          h: prev.h,
          s: clamp(locationX / fieldWidth, 0, 1),
          v: clamp(1 - locationY / fieldHeight, 0, 1),
        }));
      }),
      hue: pan(({ nativeEvent: { locationX } }) => {
        setInput(null);
        setHsv(prev => ({ ...prev, h: clamp(locationX / fieldWidth, 0, 1) * 360 }));
      }),
    };
  }, [fieldWidth, fieldHeight]);

  function enterColor(raw: string) {
    const value = raw.replace(/^#/, '').toUpperCase().slice(0, 6);
    setInput(value);
    const candidate = hexToRgb(value);
    if (candidate) setHsv(rgbToHsv(candidate.r, candidate.g, candidate.b));
  }

  return (
    <View style={[styles.card, { width: fieldWidth + 36 }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.inner}>
        <View style={styles.row}>
          <Text style={styles.title}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="ปิด" style={styles.close} onPress={onClose}>
            <Feather name="x" size={21} color={color.ink} />
          </Pressable>
        </View>
        <View
          style={[
            styles.field,
            { height: fieldHeight, backgroundColor: rgbToHex(hue.r, hue.g, hue.b) },
          ]}
          {...gestures.saturation}
        >
          <LinearGradient
            pointerEvents="none"
            colors={['#ffffff', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(0,0,0,0)', '#000000']}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[styles.thumb, {
              left: clamp(s * fieldWidth - 11, 0, fieldWidth - 22),
              top: clamp((1 - v) * fieldHeight - 11, 0, fieldHeight - 22),
              backgroundColor: hex,
            }]}
          />
        </View>
        <View style={styles.hueArea} {...gestures.hue}>
          <LinearGradient
            pointerEvents="none"
            colors={['#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#ff0000']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.hueGradient}
          />
          <View pointerEvents="none" style={[styles.thumb, { left: (h / 360) * (fieldWidth - 22) }]} />
        </View>
        <View style={styles.row}>
          <View style={[styles.preview, { backgroundColor: hex }]} />
          <View style={styles.hexWrap}>
            <Text style={styles.hash}>#</Text>
            <TextInput
              accessibilityLabel="รหัสสี HEX"
              value={input ?? hex.slice(1).toUpperCase()}
              onChangeText={enterColor}
              autoCapitalize="characters"
              autoCorrect={false}
              selectTextOnFocus
              maxLength={7}
              style={styles.hexInput}
              placeholder="RRGGBB"
              placeholderTextColor={color.muted}
            />
          </View>
        </View>
        <Text style={[styles.caption, invalid && styles.error]} accessibilityLiveRegion="polite">
          {invalid ? 'ใช้ 0–9 หรือ A–F จำนวน 3 หรือ 6 ตัว' : `RGB  ${rgb.r}, ${rgb.g}, ${rgb.b}`}
        </Text>
        {recent.length > 0 && (
          <>
            <Text style={styles.caption}>ใช้ล่าสุด</Text>
            <View style={styles.recentRow}>
              {recent.slice(0, 8).map(item => (
                <Pressable
                  key={item}
                  accessibilityLabel={`เลือกสี ${item}`}
                  accessibilityRole="button"
                  onPress={() => enterColor(item)}
                  style={styles.touch}
                >
                  <View style={[styles.recentSwatch, { backgroundColor: item }]} />
                </Pressable>
              ))}
            </View>
          </>
        )}
        <View style={styles.row}>
          {onClear && (
            <Pressable accessibilityRole="button" style={styles.btn} onPress={onClear}>
              <Text style={styles.ghostText}>อัตโนมัติ</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            disabled={invalid}
            style={[styles.btn, styles.primary, invalid && styles.disabled]}
            onPress={() => onSelect(hex)}
          >
            <Text style={styles.primaryText}>ใช้สีนี้</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(12,11,10,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { backgroundColor: color.panel, borderRadius: 30, maxHeight: '88%', overflow: 'hidden' },
  inner: { padding: 18, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontFamily: font.bold, fontSize: 20, color: color.paper, flexShrink: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: color.paper },
  field: { borderRadius: 16, overflow: 'hidden' },
  thumb: {
    position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 3,
    borderColor: '#FFFFFF', elevation: 3,
  },
  hueArea: { height: 44, justifyContent: 'center' },
  hueGradient: { height: 18, borderRadius: 10 },
  preview: { width: 48, height: 48, borderRadius: 24 },
  hexWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.ink,
    borderRadius: 24,
    paddingHorizontal: 16,
  },
  hash: { fontFamily: font.body, fontSize: 17, color: color.muted, marginRight: 4 },
  hexInput: { fontFamily: font.bold, flex: 1, fontSize: 17, color: color.paper, paddingVertical: 10 },
  caption: { fontFamily: font.body, fontSize: 14, color: color.muted },
  error: { color: color.yellow },
  recentRow: { flexDirection: 'row', flexWrap: 'wrap' },
  touch: { width: '12.5%', minWidth: 35, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  recentSwatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#ffffff55' },
  btn: { flex: 1, backgroundColor: color.ink, borderRadius: 28, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  ghostText: { fontFamily: font.bold, fontSize: 15, color: color.paper },
  primary: { backgroundColor: color.cyan },
  disabled: { opacity: 0.55 },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: color.ink },
});
