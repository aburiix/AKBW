import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Label } from '@/components/ui';
import { api } from '@/lib/api';
import { TIER_LABEL, TIER_SUB, TIERS } from '@/lib/audience';
import { avatarBg, memberSummary, useFamilyStore, useMembers, type Member } from '@/lib/familyStore';
import { notifyError } from '@/lib/notify';
import { useT } from '@/lib/i18n';
import { DS, F, useColors, useStyles, type Palette } from '@/lib/theme';

const LIMIT = 10;

/** Profil: «Oilam» ro'yxati va «Qaysi narxlar sizga qulay?» (sayt bilan bir xil) */
export function FamilySection() {
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const { self, others, budget } = useMembers();
  const list: Member[] = self ? [self, ...others] : others;
  const open = (key: string) => router.push({ pathname: '/family-member', params: { key } } as unknown as Href);

  return (
    <>
      <View style={s.section}>
        <Label style={{ paddingHorizontal: 4 }}>{t('Oilam')}</Label>
        <View style={s.list}>
          {list.map((m, i) => (
            <Pressable key={m.key} onPress={() => open(m.key)} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.s2 }]}>
              <View style={[s.avatar, { backgroundImage: avatarBg(i) }]}>
                <Text style={s.avatarText}>{(m.name[0] ?? '?').toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: c.text, fontSize: 16 }} numberOfLines={1}>
                  {m.is_self ? `${t('Men')} · ${m.name}` : m.name}
                  {!!m.measured_by && <Text style={{ color: c.star, fontSize: 11, fontWeight: '600' }}>{'  '}✦ AKBW</Text>}
                </Text>
                <Text style={{ color: c.mute, fontSize: 12 }} numberOfLines={1}>
                  {memberSummary(m, t)}
                </Text>
              </View>
              <Text style={{ color: c.mute2, fontSize: 18 }}>›</Text>
            </Pressable>
          ))}
          {others.length < LIMIT && (
            <Pressable onPress={() => open('new')} style={({ pressed }) => [s.row, { borderBottomWidth: 0, minHeight: DS.row }, pressed && { backgroundColor: c.s2 }]}>
              <View style={[s.avatar, s.add]}>
                <Text style={{ color: c.text, fontSize: 18 }}>＋</Text>
              </View>
              <Text style={{ flex: 1, color: c.text, fontSize: 16 }}>{t("Oila a'zosini qo'shish")}</Text>
            </Pressable>
          )}
        </View>
        {!self && <Text style={s.hint}>{t("«Men» uchun profilda jinsingizni ko'rsating.")}</Text>}
      </View>
      <BudgetPicker value={budget} />
    </>
  );
}

function BudgetPicker({ value }: { value: string[] }) {
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const setUser = useFamilyStore((st) => st.setUser);
  const [local, setLocal] = useState<string[] | null>(null);
  const cur = local ?? value;

  const toggle = async (tier: string) => {
    const id = tier.toUpperCase();
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    setLocal(next);
    try {
      const r = await api.updateMe({ budget_tiers: next as ('BUDGET' | 'MID' | 'PREMIUM')[] });
      setUser(r.data);
    } catch (e) {
      notifyError(e);
    } finally {
      setLocal(null);
    }
  };

  return (
    <View style={s.section}>
      <Label style={{ paddingHorizontal: 4 }}>{t('Qaysi narxlar sizga qulay?')}</Label>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {TIERS.map((tier) => {
          const on = cur.includes(tier.toUpperCase());
          const premium = tier === 'premium';
          return (
            <Pressable
              key={tier}
              onPress={() => toggle(tier)}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [s.tier, on && { borderColor: premium ? c.star : c.ivory, backgroundColor: c.s2 }, pressed && { opacity: 0.8 }]}>
              {on && <Text style={[s.check, { color: premium ? c.star : c.text }]}>✓</Text>}
              <Text style={{ fontSize: 14, fontWeight: '500', color: premium ? c.star : c.text }}>{t(TIER_LABEL[tier])}</Text>
              <Text style={{ fontSize: 12, color: c.mute }}>{t(TIER_SUB[tier])}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.hint}>{t("Bir nechtasini tanlash mumkin. Tanlanmasa — hammasi ko'rsatiladi.")}</Text>
    </View>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    section: { marginTop: 26, marginHorizontal: 16, gap: 10 },
    list: { backgroundColor: c.s1, borderRadius: 22, borderWidth: 1, borderColor: c.line, overflow: 'hidden' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 64, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line },
    avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontFamily: F.serif, fontSize: 17, color: '#1b1714' },
    add: { borderWidth: 1, borderStyle: 'dashed', borderColor: c.line2 },
    hint: { color: c.mute2, fontSize: 12, paddingHorizontal: 4 },
    tier: { flex: 1, borderRadius: 18, borderWidth: 1, borderColor: c.line, backgroundColor: c.s1, paddingHorizontal: 12, paddingTop: 20, paddingBottom: 14, gap: 4 },
    check: { position: 'absolute', top: 8, right: 10, fontSize: 14, fontWeight: '600' },
  });
