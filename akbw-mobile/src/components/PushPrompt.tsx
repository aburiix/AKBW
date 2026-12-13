import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Wordmark } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useLang, useT } from '@/lib/i18n';
import { registerPush, usePushAsk, type AskReason } from '@/lib/push';
import { F, useColors, useStyles, type Palette } from '@/lib/theme';

const TEXT: Record<AskReason, { icon: string; title: string; body: string }> = {
  order: {
    icon: '🚚',
    title: "Buyurtmangiz yo'lga chiqqanda xabar beraylikmi?",
    body: "To'lov, jo'natish va yetkazib berish haqida darhol bilib turasiz — telefon qulflangan bo'lsa ham.",
  },
  family: {
    icon: '✨',
    title: 'Sizga mos yangi kiyimlar chiqqanda xabar beraylikmi?',
    body: "Siz va oilangizga mos kiyimlar qo'shilganda birinchilardan bo'lib bilasiz. Kuniga ko'pi bilan bitta xabar.",
  },
};

/** Tizim ruxsat oynasidan OLDIN çiqadigan AKBW oynasi (ildiz layout'da). «Ha» — tizim oynasi, «Keyinroq» — 7 kundan keyin. */
export function PushPrompt() {
  const reason = usePushAsk((s) => s.reason);
  const close = usePushAsk((s) => s.close);
  const token = useAuth((s) => s.token);
  const lang = useLang((s) => s.lang);
  const t = useT();
  const insets = useSafeAreaInsets();
  const c = useColors();
  const s = useStyles(mk);
  if (!reason) return null;
  const x = TEXT[reason];
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close(true)}>
      <Pressable style={s.backdrop} onPress={() => close(true)}>
        <Pressable style={[s.sheet, { paddingBottom: insets.bottom + 18 }]}>
          <View style={s.grip} />
          <Wordmark size={22} />
          <View style={s.badge}>
            <Text style={{ fontSize: 30 }}>{x.icon}</Text>
          </View>
          <Text style={s.title}>{t(x.title)}</Text>
          <Text style={s.body}>{t(x.body)}</Text>
          <Button
            title={t('Ha, xabar bering')}
            onPress={() => {
              close(false);
              // AKBW oynasi yopilgaç — tizim oynasi
              setTimeout(() => void registerPush(token, lang, true), 350);
            }}
            style={{ alignSelf: 'stretch', marginTop: 6 }}
          />
          <Pressable onPress={() => close(true)} hitSlop={10} style={{ paddingVertical: 8 }}>
            <Text style={[s.later, { color: c.mute }]}>{t('Keyinroq')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: c.bg,
      backgroundImage: c.glow,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 24,
      paddingTop: 14,
      gap: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: c.line,
    },
    grip: { width: 40, height: 4, borderRadius: 2, backgroundColor: c.line2, marginBottom: 8 },
    badge: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: c.s1,
      borderWidth: 1,
      borderColor: c.line2,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 10,
    },
    title: { fontFamily: F.serif, fontSize: 24, lineHeight: 29, color: c.text, textAlign: 'center', marginTop: 4 },
    body: { fontSize: 15, lineHeight: 21, color: c.mute, textAlign: 'center' },
    later: { fontFamily: F.label, fontSize: 12, letterSpacing: 2.4, textTransform: 'uppercase' },
  });
