import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ProductCard } from '@/components/ProductCard';
import { Button, SectionTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { memberAudience } from '@/lib/audience';
import { memberAgeGroup, memberParams } from '@/lib/family';
import { avatarBg, memberShort, useFamilyStore, useMembers, type Member } from '@/lib/familyStore';
import { useAuth } from '@/lib/auth';
import { useLang, useT } from '@/lib/i18n';
import { DS, F, useColors, useStyles, type Palette } from '@/lib/theme';
import type { Product } from '@/lib/types';

/** A'zo uchun mahsulotlar: jins + yosh guruhi + byudjet; byudjetda topilmasa — byudjetsiz */
function useMemberProducts(m: Member | null, budget: string[]) {
  const lang = useLang((st) => st.lang);
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const base = m ? JSON.stringify(memberParams(m)) : null;
  const tier = budget.join(',');
  useEffect(() => {
    if (!base) {
      setItems([]);
      return;
    }
    let alive = true;
    const p = { ...JSON.parse(base), limit: 8 };
    setLoading(true);
    (async () => {
      try {
        let r = await api.products(tier ? { ...p, price_tier: tier } : p);
        if (tier && !(r.data ?? []).length) r = await api.products(p);
        if (alive) setItems(r.data ?? []);
      } catch {
        if (alive) setItems([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [base, tier, lang]);
  return { items, loading };
}

/** Katalogni a'zo filtri bilan ochish (o'lchamlar katalogda qo'yiladi) */
export function openForMember(m: Member) {
  const a = memberAudience(m.gender, memberAgeGroup(m));
  const params: Record<string, string> = { m: m.key, k: String(Date.now()) };
  if (a.who) params.who = a.who;
  if (a.age) params.age = a.age;
  if (a.sex) params.sex = a.sex;
  router.navigate({ pathname: '/catalog', params });
}

function Row({ items, width }: { items: Product[]; width: number }) {
  return (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(p) => String(p.id)}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
      renderItem={({ item }) => <ProductCard product={item} width={width} />}
    />
  );
}

function FamilyCta() {
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  return (
    <Pressable onPress={() => router.navigate('/profile')} style={({ pressed }) => [s.cta, pressed && { opacity: 0.85 }]}>
      <View style={{ flexDirection: 'row' }}>
        {[0, 2, 3].map((i, j) => (
          <View key={i} style={[s.ctaDot, { backgroundImage: avatarBg(i), marginLeft: j ? -12 : 0, borderColor: c.s1 }]} />
        ))}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.ctaTitle}>{t("Oilangizni qo'shing")}</Text>
        <Text style={{ color: c.mute, fontSize: 12 }}>{t("Har biriga mos o'lcham va kiyimni o'zimiz tanlaymiz")}</Text>
      </View>
      <View style={s.ctaBtn}>
        <Text style={{ color: c.onIvory, fontSize: 12, fontWeight: '600' }}>＋ {t("Qo'shish")}</Text>
      </View>
    </Pressable>
  );
}

/** Bosh sahifa mijozga moslashadi: «Siz uchun» va «Oilangiz uchun» (sayt bilan bir xil) */
export function PersonalBlocks({ cardW }: { cardW: number }) {
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const token = useAuth((st) => st.token);
  const load = useFamilyStore((st) => st.load);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, token]),
  );
  const { self, others, budget, userName, loaded } = useMembers();
  const [pick, setPick] = useState<string | null>(null);
  const cur = others.find((m) => m.key === pick) ?? others[0] ?? null;
  const mine = useMemberProducts(token ? self : null, budget);
  const fam = useMemberProducts(token ? cur : null, budget);

  if (!token) return <View style={{ marginTop: 44 }}><FamilyCta /></View>;
  if (!loaded) return null;

  return (
    <>
      {self && (mine.loading || mine.items.length > 0) && (
        <View style={{ marginTop: 44 }}>
          <SectionTitle
            kicker={t('Xayrli kun, {name}', { name: userName })}
            right={<Button title={t('Hammasi')} variant="ghost" size="sm" onPress={() => openForMember(self)} />}>
            {t('Siz uchun')}
          </SectionTitle>
          <Row items={mine.items} width={cardW} />
        </View>
      )}
      <View style={{ marginTop: 44 }}>
        {others.length > 0 ? (
          <>
            <SectionTitle
              kicker={t('Oilangiz uchun')}
              right={cur ? <Button title={t('Hammasi')} variant="ghost" size="sm" onPress={() => openForMember(cur)} /> : undefined}>
              {t('Kimga qaraymiz?')}
            </SectionTitle>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, marginBottom: 16 }}>
              {others.map((m, i) => {
                const on = cur?.key === m.key;
                return (
                  <Pressable
                    key={m.key}
                    onPress={() => setPick(m.key)}
                    style={({ pressed }) => [s.member, on && { backgroundColor: c.ivory, borderColor: c.ivory }, pressed && { opacity: 0.8 }]}>
                    <View style={[s.memberAvatar, { backgroundImage: avatarBg(i + 1) }]}>
                      <Text style={s.memberLetter}>{(m.name[0] ?? '?').toUpperCase()}</Text>
                    </View>
                    <View>
                      <Text style={{ fontSize: 14, fontWeight: '500', color: on ? c.onIvory : c.text }}>{m.name}</Text>
                      <Text style={{ fontSize: 11, color: on ? c.onIvory : c.mute2, opacity: on ? 0.6 : 1 }}>{memberShort(m, t)}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
            {fam.items.length > 0 && <Row items={fam.items} width={cardW} />}
          </>
        ) : (
          <FamilyCta />
        )}
      </View>
    </>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    cta: { marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.s1 },
    ctaDot: { width: 38, height: 38, borderRadius: 19, borderWidth: 2 },
    ctaTitle: { fontFamily: F.serif, fontSize: 20, color: c.text },
    ctaBtn: { height: DS.btnCompact, paddingHorizontal: 14, borderRadius: 999, backgroundColor: c.ivory, justifyContent: 'center' },
    member: { flexDirection: 'row', alignItems: 'center', gap: 10, height: DS.btn, paddingLeft: 6, paddingRight: 16, borderRadius: 999, borderWidth: 1, borderColor: c.line2 },
    memberAvatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    memberLetter: { fontFamily: F.serif, fontSize: 16, color: '#1b1714' },
  });
