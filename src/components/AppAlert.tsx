import React, { useEffect, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Image, Keyboard, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { Button } from './Navigation';
import { color as c, font as f } from './theme';

type Action = { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void };
type Dialog = { title: string; body: string; actions: Action[] };
const listeners = new Set<() => void>();
const queue: Dialog[] = [];
const current = () => queue[0];
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function showAlert(title: string, body: string, actions: Action[] = [{ text: 'ตกลง' }]) {
  Keyboard.dismiss();
  queue.push({ title, body, actions });
  listeners.forEach(update => update());
}

function dismiss(dialog: Dialog, action?: Action) {
  if (dialog !== current()) return;
  queue.shift();
  listeners.forEach(update => update());
  action?.onPress?.();
}

export default function AppAlert() {
  const dialog = useSyncExternalStore(subscribe, current, current);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (dialog) AccessibilityInfo.announceForAccessibility(dialog.title + ' ' + dialog.body);
  }, [dialog]);
  if (!dialog) return null;
  const destructive = dialog.actions.some(action => action.style === 'destructive');
  const accent = destructive ? c.coral : c.yellow;
  return (
    <Modal transparent visible statusBarTranslucent animationType={reduced ? 'none' : 'fade'}
      onRequestClose={() => dismiss(dialog, dialog.actions.find(a => a.style === 'cancel'))}>
      <View style={s.scrim}>
        <Animated.View accessibilityViewIsModal style={s.card} entering={reduced ? undefined : FadeInDown.duration(180)}>
          <ScrollView bounces={false} contentContainerStyle={s.content}>
            <View style={s.brand}>
              <Image source={require('../../assets/images/bowl.png')} style={s.mascot} />
              <Text style={[s.wordmark, { color: accent }]}>YRC CANTEEN</Text>
            </View>
            <Text accessibilityRole="header" style={s.title}>{dialog.title}</Text>
            <Text style={s.body}>{dialog.body}</Text>
            <View style={s.actions}>
              {dialog.actions.map(action => (
                <Button key={action.text} onPress={() => dismiss(dialog, action)}
                  style={[s.action, { backgroundColor: action.style === 'cancel' ? c.panel : accent }]}>
                  <Text style={[s.label, action.style === 'cancel' && { color: c.paper }]}>{action.text}</Text>
                </Button>
              ))}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: { flex: 1, padding: 22, justifyContent: 'center', alignItems: 'center', backgroundColor: '#100F10AE' },
  card: { backgroundColor: c.ink, width: '100%', maxWidth: 400, maxHeight: '86%', borderRadius: 30, overflow: 'hidden' },
  content: { padding: 22, gap: 10 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mascot: { width: 48, height: 48 },
  wordmark: { fontFamily: f.display, fontSize: 21, flexShrink: 1 },
  title: { fontFamily: f.bold, fontSize: 24, color: c.paper },
  body: { fontFamily: f.body, fontSize: 16, lineHeight: 25, color: c.muted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 10 },
  action: { flexGrow: 1, minHeight: 50, padding: 12, borderRadius: 25, justifyContent: 'center', alignItems: 'center' },
  label: { fontFamily: f.bold, fontSize: 16, color: c.ink, textAlign: 'center' },
});
