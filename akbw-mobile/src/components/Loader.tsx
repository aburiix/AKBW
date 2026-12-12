import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { F, useColors } from '@/lib/theme';

const LETTERS = ['A', 'K', 'B', 'W'];

function Letter({ ch, i, size, color }: { ch: string; i: number; size: number; color: string }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(
      i * 140,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 420, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 420, easing: Easing.in(Easing.quad) }),
          withTiming(0, { duration: 280 }),
        ),
        -1,
      ),
    );
  }, [i, p]);
  const st = useAnimatedStyle(() => ({
    opacity: 0.25 + p.value * 0.75,
    transform: [{ translateY: -p.value * size * 0.18 }],
  }));
  return (
    <Animated.Text style={[{ fontFamily: F.display, fontSize: size, letterSpacing: size * 0.12, color }, st]}>{ch}</Animated.Text>
  );
}

/** Yuklanish animatsiyasi: AKBW harflari to'lqin bo'lib ko'tarilib-tushadi. */
export function Loader({ size = 22, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[s.row, style]} accessibilityRole="progressbar" accessibilityLabel="Yuklanmoqda">
      {LETTERS.map((ch, i) => (
        <Letter key={ch} ch={ch} i={i} size={size} color={c.text} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({ row: { flexDirection: 'row', alignSelf: 'center', justifyContent: 'center' } });
