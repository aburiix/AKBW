import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { DS, F, btnText, chipText, hit, label, useColors, useStyles, type Palette } from '@/lib/theme';

/** Sahifa foni: v5 to'q/och fon + tepada iliq bronza nur. */
export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    // Nur fon — alohida qatlam emas, şu View'ning özida: iOS pastki menyusida tabni qayta bosganda
    // tizim sahifaning BIRINÇI içki elementidan ro'yxatni qidirib tepaga çiqaradi (scroll-to-top)
    <View style={[{ flex: 1, backgroundColor: c.bg, backgroundImage: c.glow }, style]}>
      {children}
    </View>
  );
}

export function Wordmark({ size = 28, color }: { size?: number; color?: string }) {
  const c = useColors();
  return (
    <Text style={{ fontFamily: F.display, fontSize: size, letterSpacing: size * 0.12, color: color ?? c.text, textAlign: 'center' }}>
      AKBW
    </Text>
  );
}

/** Saytdagi .lbl yorlig'i */
export function Label({ children, size = 11, color, style }: { children: React.ReactNode; size?: number; color?: string; style?: object }) {
  const c = useColors();
  return <Text style={[label(size), { color: color ?? c.mute2 }, style]}>{children}</Text>;
}

type BtnProps = PressableProps & {
  title: string;
  variant?: 'ivory' | 'ghost' | 'onImage';
  size?: 'md' | 'sm';
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Saytdagi .pill: ivory (asosiy) / ghost (chiziqli). */
export function Button({ title, variant = 'ivory', size = 'md', loading, disabled, style, ...rest }: BtnProps) {
  const c = useColors();
  const s = useStyles(mk);
  const solid = variant === 'ivory';
  const fg = variant === 'onImage' ? c.onImage : solid ? c.onIvory : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={size === 'sm' ? hit(DS.btnCompact) : undefined}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        !solid && size === 'md' && { height: DS.btn },
        size === 'sm' && { height: DS.btnCompact, paddingHorizontal: 16 },
        solid && { backgroundColor: c.ivory },
        variant === 'ghost' && { borderWidth: 1, borderColor: c.line2 },
        variant === 'onImage' && { borderWidth: 1, borderColor: 'rgba(239,232,219,0.4)' },
        (disabled || loading) && { opacity: 0.4 },
        pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] },
        style,
      ]}
      {...rest}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[btnText(), { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Chip({
  label: text,
  active,
  onPress,
  disabled,
  sub,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  /** ikkinchi qator (masalan, bo'y o'lchami tagida taxminiy yosh) */
  sub?: string | null;
}) {
  const c = useColors();
  const s = useStyles(mk);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.chip,
        !!sub && s.chipTall,
        active && { backgroundColor: c.ivory, borderColor: c.ivory },
        disabled && { opacity: 0.35 },
        pressed && { opacity: 0.7 },
      ]}>
      <Text style={[chipText(), { color: active ? c.onIvory : c.text }, disabled && { textDecorationLine: 'line-through' }]}>{text}</Text>
      {!!sub && <Text style={{ fontSize: DS.micro, color: active ? c.onIvory : c.mute2, opacity: active ? 0.6 : 1 }}>{sub}</Text>}
    </Pressable>
  );
}

/** Bo'lim sarlavhasi: kichik yorliq + Didot sarlavha. */
export function SectionTitle({ kicker, children, right }: { kicker?: string; children: string; right?: React.ReactNode }) {
  const s = useStyles(mk);
  return (
    <View style={s.section}>
      <View style={{ flex: 1, gap: 8 }}>
        {!!kicker && <Label>{kicker}</Label>}
        <Text style={s.sectionText}>{children}</Text>
      </View>
      {right}
    </View>
  );
}

export function PageTitle({ kicker, children }: { kicker?: string; children: string }) {
  const s = useStyles(mk);
  return (
    <View style={{ paddingHorizontal: DS.s4, paddingTop: DS.s3, paddingBottom: DS.s4, gap: DS.s2 }}>
      {!!kicker && <Label>{kicker}</Label>}
      <Text style={s.pageTitle}>{children}</Text>
    </View>
  );
}

export function Center({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 }}>{children}</View>;
}

/** Yuza (surface) kartochka */
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useStyles(mk);
  return <View style={[s.card, style]}>{children}</View>;
}

const mk = (c: Palette) =>
  StyleSheet.create({
    btn: { height: DS.btnPrimary, borderRadius: DS.rPill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: DS.s6, flexDirection: 'row', gap: DS.s2 },
    chip: { paddingHorizontal: DS.s4, height: DS.btnCompact, borderRadius: DS.rPill, borderWidth: 1, borderColor: c.line2, justifyContent: 'center' },
    chipTall: { height: DS.btnPrimary, borderRadius: DS.rLg, paddingHorizontal: 14, alignItems: 'center', gap: 2 },
    section: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: DS.s4, marginBottom: DS.s4, gap: DS.s3 },
    sectionText: { fontFamily: F.serif, fontSize: DS.h2, lineHeight: 30, color: c.text },
    pageTitle: { fontFamily: F.serif, fontSize: DS.h1, lineHeight: 34, color: c.text },
    card: { backgroundColor: c.s1, borderRadius: 20, borderWidth: 1, borderColor: c.line },
  });
