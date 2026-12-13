import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { color as c, font as f } from './theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const ease = Easing.out(Easing.cubic);
const items = [
  { id: 'home', name: 'ยอดเงิน', icon: 'home' },
  { id: 'editor', name: 'วิดเจ็ต', icon: 'grid' },
  { id: 'account', name: 'โปรไฟล์', icon: 'user' },
] as const;
export type Tab = typeof items[number]['id'];

export function Button({ style, ...props }: Omit<PressableProps, 'style'> & {style?: StyleProp<ViewStyle>}) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <AnimatedPressable accessibilityRole="button" {...props}
    style={[style, animated]}
    onPressIn={() => { scale.value = withTiming(0.965, { duration: 85, easing: ease }); }}
    onPressOut={() => { scale.value = withTiming(1, { duration: 160, easing: ease }); }} />;
}

type Props = { tab: Tab; navigate: (tab: Tab) => void };

export default function Navigation({ tab, navigate }: Props) {
  return (
    <View style={s.nav}>
      {items.map(({ id, icon, name }) => (
        <Pressable accessibilityRole="tab" key={id} accessibilityState={{ selected: id === tab }}
          onPress={() => navigate(id)} style={[s.tab, id === tab && s.active]}>
          <Feather name={icon} size={18} color={id === tab ? c.ink : c.muted} />
          <Text style={[s.tabText, id === tab && s.selected]}>{name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  nav: { padding: 10, gap: 5, flexDirection: 'row', backgroundColor: c.ink },
  tab: { minHeight: 48, paddingVertical: 6, flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
    justifyContent: 'center', gap: 7, borderRadius: 18 },
  active: { backgroundColor: c.cyan },
  tabText: { fontFamily: f.body, fontSize: 14, color: c.muted },
  selected: { color: c.ink, fontFamily: f.bold },
});
