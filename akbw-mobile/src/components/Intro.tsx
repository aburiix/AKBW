import { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { F } from '@/lib/theme';

const LETTERS = ['A', 'K', 'B', 'W'];
// Ochilish ovozi: foydalanuvchi bergan video ovozi (3.55 s, animatsiyaga mos)
const INTRO_SOUND: number | null = require('../../assets/sounds/intro.m4a');
const SIZE = 66;
const EASE = Easing.out(Easing.cubic);

const IVORY = '#F3EBDD';
const TAUPE = '#9C8573';
// Logo ostidagi yozuv — so'zlar logo kengligiga teng taqsimlanadi (rasmdagidek)
const TAGLINE = ['ABURIIX', '|', 'KRAFT', '|', 'BRAND', '|', 'WEAR'];
// Fon: to'q jigarrang gradient + sekin suzuvchi iliq rangli nurlar
const BG = 'radial-gradient(80% 60% at 50% 45%, #3A2717, #1A120B 60%, #0E0A07)';
const GLOWS = [
  { size: 460, color: 'rgba(196,140,84,0.55)', x: -150, y: -260, dx: 70, dy: 50, delay: 0 },
  { size: 400, color: 'rgba(142,92,52,0.6)', x: 120, y: 200, dx: -60, dy: -70, delay: 120 },
  { size: 300, color: 'rgba(239,232,219,0.18)', x: 90, y: -120, dx: -50, dy: 60, delay: 240 },
];

function Glow({ g }: { g: (typeof GLOWS)[number] }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(g.delay, withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }));
  }, [g.delay, p]);
  const st = useAnimatedStyle(() => ({
    opacity: 0.35 + p.value * 0.65,
    transform: [{ translateX: g.x + g.dx * p.value }, { translateY: g.y + g.dy * p.value }, { scale: 0.85 + p.value * 0.3 }],
  }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', width: g.size, height: g.size, borderRadius: g.size / 2, backgroundImage: `radial-gradient(circle, ${g.color}, rgba(0,0,0,0) 68%)` } as object,
        st,
      ]}
    />
  );
}

function Letter({ ch, i }: { ch: string; i: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(300 + i * 200, withTiming(1, { duration: 700, easing: EASE }));
  }, [i, p]);
  const st = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 18 }],
  }));
  // Oxirgi harfdan keyin oraliq qo'shilmaydi — chiziq va yozuv logo bilan bir xil kenglikda
  return <Animated.Text style={[s.letter, i === LETTERS.length - 1 && { letterSpacing: 0 }, st]}>{ch}</Animated.Text>;
}

/**
 * Ilova ochilganda: fonda iliq rangli nurlar suzadi, AKBW harflari birin-ketin chiqadi,
 * ostidan chiziq yoyiladi, «ABURIIX | KRAFT | BRAND | WEAR» yozuvi paydo bo'ladi,
 * keyin ekran ohista ochilib, sahifa ko'rinadi (~3.7 s). Ovoz va vibratsiya bilan.
 */
export function Intro({ onDone }: { onDone: () => void }) {
  const line = useSharedValue(0);
  const tag = useSharedValue(0);
  const out = useSharedValue(1);

  // Ovoz (telefon ovozsiz rejimda bo'lsa chalmaydi, boshqa musiqani to'xtatmaydi) va vibratsiya:
  // har harf chiqqanda yengil «tik», chiziq yoyilganda yumshoq zarba.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let player: ReturnType<typeof createAudioPlayer> | null = null;
    // Ovoz (INTRO_SOUND = null bo'lsa chalinmaydi)
    if (INTRO_SOUND) {
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' })
        .catch(() => {})
        .finally(() => {
          try {
            player = createAudioPlayer(INTRO_SOUND);
            player.volume = 0.85;
            player.play();
          } catch {}
        });
    }
    LETTERS.forEach((_, i) => {
      timers.push(setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), 300 + i * 200));
    });
    timers.push(setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {}), 1500));
    timers.push(setTimeout(() => player?.remove(), 5000));
    return () => {
      timers.forEach(clearTimeout);
      player?.remove();
    };
  }, []);

  useEffect(() => {
    line.value = withDelay(1400, withTiming(1, { duration: 700, easing: EASE }));
    tag.value = withDelay(1900, withTiming(1, { duration: 650, easing: EASE }));
    out.value = withDelay(
      3050,
      withTiming(0, { duration: 650, easing: Easing.inOut(Easing.quad) }, (fin) => {
        if (fin) runOnJS(onDone)();
      }),
    );
  }, [line, tag, out, onDone]);

  const lineSt = useAnimatedStyle(() => ({ transform: [{ scaleX: line.value }], opacity: line.value }));
  const tagSt = useAnimatedStyle(() => ({ opacity: tag.value, transform: [{ translateY: (1 - tag.value) * 6 }] }));
  const wrapSt = useAnimatedStyle(() => ({ opacity: out.value }));
  const innerSt = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (1 - out.value) * 0.05 }] }));

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.wrap, { backgroundImage: BG } as object, wrapSt]}>
      {GLOWS.map((g, i) => (
        <Glow key={i} g={g} />
      ))}
      <Animated.View style={[s.center, innerSt]}>
        <View style={s.row}>
          {LETTERS.map((ch, i) => (
            <Letter key={ch} ch={ch} i={i} />
          ))}
        </View>
        <Animated.View style={[s.line, lineSt]} />
        <Animated.View style={[s.tagRow, tagSt]}>
          {TAGLINE.map((w, i) => (
            <Text key={i} style={s.tag}>
              {w}
            </Text>
          ))}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { zIndex: 100, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#120C08' },
  center: { alignItems: 'stretch' },
  row: { flexDirection: 'row', justifyContent: 'center' },
  letter: { fontFamily: F.display, fontSize: SIZE, lineHeight: SIZE * 1.1, letterSpacing: SIZE * 0.03, color: IVORY },
  line: { height: 2, backgroundColor: TAUPE, marginTop: -SIZE * 0.1 },
  tagRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 9 },
  tag: { fontFamily: F.label, fontSize: SIZE * 0.14, letterSpacing: SIZE * 0.012, color: IVORY },
});
