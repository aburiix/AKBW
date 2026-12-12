import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useT } from '@/lib/i18n';
import { F, useColors } from '@/lib/theme';

const LETTERS = ['A', 'K', 'B', 'W'] as const;
/** Yangilaniş paytidagi iliq oltin (fasllar «yoz» rangi) */
const GOLD = '#C9A46A';

function Letter({ ch, i, wave, size, color }: { ch: string; i: number; wave: SharedValue<number>; size: number; color: string }) {
  const style = useAnimatedStyle(() => {
    // to'lqin harflar böylab yuradi: har harf öz navbatida kötarilib, oltin rangga kiradi
    const d = Math.abs(((wave.value * 5.2 - i) % 5.2 + 5.2) % 5.2 - 0.9);
    const k = interpolate(d, [0, 0.9], [1, 0], 'clamp');
    return {
      color: interpolateColor(k, [0, 1], [color, GOLD]),
      opacity: wave.value === 0 ? 1 : 0.55 + k * 0.45,
      transform: [{ translateY: -k * size * 0.22 }],
    };
  });
  return <Animated.Text style={[{ fontFamily: F.display, fontSize: size, letterSpacing: size * 0.12 }, style]}>{ch}</Animated.Text>;
}

/**
 * Bosh sahifa tepasidagi AKBW logosi — pastga tortib yangilanganda harflar to'lqin bölib kötariladi va oltin rangda
 * yonadi, ostida kiçik «Yangilanmoqda» yozuvi oçiladi; tugagaç logo bir marta «puls» qiladi, yozuv «Yangilandi» bölib
 * yopiladi. Tinç holatda oddiy Wordmark bilan bir xil körinadi.
 */
export function RefreshLogo({ active, size = 24 }: { active: boolean; size?: number }) {
  const c = useColors();
  const t = useT();
  const [done, setDone] = useState(false);
  const wave = useSharedValue(0);
  const cap = useSharedValue(0); // ostidagi yozuv: 0 — yopiq, 1 — oçiq
  const pop = useSharedValue(1);
  const was = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (active && !was.current) {
      setDone(false);
      cap.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      wave.value = 0.0001;
      wave.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.linear }), -1, false);
    } else if (!active && was.current) {
      cancelAnimation(wave);
      wave.value = withTiming(0, { duration: 180 });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      pop.value = withDelay(120, withSequence(withSpring(1.12, { damping: 8, stiffness: 260 }), withSpring(1, { damping: 12, stiffness: 180 })));
      setDone(true);
      timer = setTimeout(() => {
        cap.value = withTiming(0, { duration: 260, easing: Easing.in(Easing.cubic) });
      }, 900);
    }
    was.current = active;
    return () => clearTimeout(timer);
  }, [active, wave, pop, cap]);

  const wrap = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  // yozuv joyi silliq oçiladi (sahifa sakramasin)
  const capStyle = useAnimatedStyle(() => ({ height: cap.value * 18, opacity: cap.value, transform: [{ translateY: (1 - cap.value) * -4 }] }));

  return (
    <View style={{ alignItems: 'center' }}>
      <Animated.View style={wrap} accessibilityRole="header" accessibilityLabel="AKBW">
        <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
          {LETTERS.map((ch, i) => (
            <Letter key={ch} ch={ch} i={i} wave={wave} size={size} color={c.text} />
          ))}
        </View>
      </Animated.View>
      <Animated.View style={[{ overflow: 'hidden', justifyContent: 'flex-end' }, capStyle]}>
        <Text style={{ fontFamily: F.label, fontSize: 10, letterSpacing: 2.4, textTransform: 'uppercase', color: done ? c.mute : GOLD }}>
          {done ? `✓ ${t('Yangilandi')}` : t('Yangilanmoqda')}
        </Text>
      </Animated.View>
    </View>
  );
}
