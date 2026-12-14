import { notifyError } from '@/lib/notify';
import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, Label } from '@/components/ui';
import { api } from '@/lib/api';
import {
  KID_AGES,
  KID_AGE_LABEL,
  SEXES,
  SEX_LABEL,
  TIERS,
  TIER_LABEL,
  TIER_SUB,
  WHO,
  WHO_LABEL,
  audienceCount,
  audienceParams,
  heightAge,
  sizeGroup,
  sortSizes,
  type KidAge,
  type Sex,
  type Tier,
  type Who,
} from '@/lib/audience';
import { formatPrice } from '@/lib/format';
import { DS, chipText, F, label, useColors, useStyles, type Palette } from '@/lib/theme';
import type { Category, Named } from '@/lib/types';

export type Filters = {
  sort: 'new' | 'cheap' | 'expensive' | null;
  sizes: number[];
  colors: number[];
  min: string;
  max: string;
  /** kim uchun: ayollar / erkaklar / bolalar / chaqaloqlar */
  who: Who | null;
  /** faqat «Bolalar»da: yosh va qiz/o'g'il */
  age: KidAge | null;
  sex: Sex | null;
  /** narx toifasi */
  tier: Tier | null;
  category: number | null;
};

export const EMPTY_FILTERS: Filters = {
  sort: null,
  sizes: [],
  colors: [],
  min: '',
  max: '',
  who: null,
  age: null,
  sex: null,
  tier: null,
  category: null,
};

export const SORTS: { id: NonNullable<Filters['sort']>; title: string; sortBy: string; sortOrder: 'asc' | 'desc' }[] = [
  { id: 'new', title: 'Yangilari', sortBy: 'createdAt', sortOrder: 'desc' },
  { id: 'cheap', title: 'Arzonroq', sortBy: 'price', sortOrder: 'asc' },
  { id: 'expensive', title: 'Qimmatroq', sortBy: 'price', sortOrder: 'desc' },
];

const PRICE_PRESETS = [
  { title: '200 mingacha', min: '', max: '200000' },
  { title: '200–500 ming', min: '200000', max: '500000' },
  { title: '500 mingdan', min: '500000', max: '' },
];

export const countFilters = (f: Filters) =>
  (f.sort ? 1 : 0) + f.sizes.length + f.colors.length + (f.min || f.max ? 1 : 0) + audienceCount(f) + (f.category ? 1 : 0);

/** «Kim uchun»ni almashtiradi: «Bolalar»dan boshqasida yosh/jins o'chadi */
export const withWho = (f: Filters, who: Who | null): Filters => ({
  ...f,
  who,
  age: who === 'kids' ? f.age : null,
  sex: who === 'kids' ? f.sex : null,
});

/** Filtrlarni server parametrlariga aylantiradi (/product?size_id=1,2&gender=FEMALE…). */
export function filterParams(f: Filters): Record<string, string | undefined> {
  const sort = SORTS.find((x) => x.id === f.sort);
  return {
    size_id: f.sizes.length ? f.sizes.join(',') : undefined,
    color_id: f.colors.length ? f.colors.join(',') : undefined,
    min_price: f.min || undefined,
    max_price: f.max || undefined,
    sortBy: sort?.sortBy,
    sortOrder: sort?.sortOrder,
    category_id: f.category ? String(f.category) : undefined,
    ...audienceParams(f),
  };
}

export function FilterSheet({
  visible,
  value,
  total,
  query,
  cats,
  onClose,
  onApply,
}: {
  visible: boolean;
  value: Filters;
  total: number;
  /** katalogdagi qidiruv so'zi — natija sonini hisoblash uchun */
  query?: string;
  cats: Category[];
  onClose: () => void;
  onApply: (f: Filters) => void;
}) {
  const insets = useSafeAreaInsets();
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const [draft, setDraft] = useState<Filters>(value);
  const [sizes, setSizes] = useState<Named[]>([]);
  const [colors, setColors] = useState<Named[]>([]);
  const [draftTotal, setDraftTotal] = useState<number | null>(null);

  useEffect(() => {
    api.sizes().then(setSizes).catch(notifyError);
    api.colors().then(setColors).catch(notifyError);
  }, []);

  // Tugmadagi natija soni: tanlov o'zgarganda 300 ms kutib so'raladi
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    const id = setTimeout(() => {
      api
        .products({ page: 1, limit: 1, q: query || undefined, ...filterParams(draft) })
        .then((r) => {
          if (alive) setDraftTotal(r.meta?.total ?? r.data.length);
        })
        .catch(() => {
          if (alive) setDraftTotal(null);
        });
    }, 300);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [draft, visible, query]);

  const toggle = (key: 'sizes' | 'colors', id: number) =>
    setDraft((d) => ({ ...d, [key]: d[key].includes(id) ? d[key].filter((x) => x !== id) : [...d[key], id] }));

  const digits = (t: string) => t.replace(/\D/g, '').slice(0, 9);

  // O'lchamlar: bolalarga bo'y (sm), kattalarga harfli/raqamli
  const kidsMode = draft.who === 'kids' || draft.who === 'baby';
  const adultMode = draft.who === 'women' || draft.who === 'men';
  const sorted = sortSizes(sizes);
  const groups = [
    { key: 'letter', title: "O'lcham", items: sorted.filter((x) => ['letter', 'other'].includes(sizeGroup(x.name))) },
    { key: 'number', title: null, items: sorted.filter((x) => sizeGroup(x.name) === 'number') },
    { key: 'height', title: "O'lcham — bo'y, sm", items: sorted.filter((x) => sizeGroup(x.name) === 'height') },
  ].filter((g) => g.items.length > 0 && !(kidsMode && g.key === 'letter') && !(adultMode && g.key === 'height'));
  const ageOf = (name: string) => {
    const a = heightAge(name);
    return a ? t(a.unit === 'm' ? '{range} oy' : '{range} yosh', { range: a.range }) : null;
  };

  const parents = cats.filter((x) => !x.parentId);
  const activeParent = parents.find((p) => p.id === draft.category || p.children?.some((ch) => ch.id === draft.category));
  const shown = draftTotal ?? total;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onShow={() => {
        setDraft(value);
        setDraftTotal(null);
      }}
      onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg, backgroundImage: c.glow }}>
        <View style={s.head}>
          <Pressable hitSlop={10} onPress={() => setDraft(EMPTY_FILTERS)}>
            <Text style={[chipText(), { color: c.mute }]}>{t("Tozalash")}</Text>
          </Pressable>
          <Text style={s.title}>{t("Filtr")}</Text>
          <Pressable hitSlop={10} onPress={onClose}>
            <Text style={[chipText(), { color: c.text }]}>{t("Yopish")}</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, gap: 26, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={s.block}>
            <Label>{t("Kim uchun")}</Label>
            <View style={s.wrap}>
              {WHO.map((w) => (
                <Chip
                  key={w}
                  label={t(WHO_LABEL[w])}
                  active={draft.who === w}
                  onPress={() => setDraft((d) => withWho(d, d.who === w ? null : w))}
                />
              ))}
            </View>
            {draft.who === 'kids' && (
              <>
                <View style={s.wrap}>
                  {KID_AGES.map((a) => (
                    <Chip
                      key={a}
                      label={t(KID_AGE_LABEL[a])}
                      active={draft.age === a}
                      onPress={() => setDraft((d) => ({ ...d, age: d.age === a ? null : a }))}
                    />
                  ))}
                </View>
                <View style={s.wrap}>
                  {SEXES.map((x) => (
                    <Chip
                      key={x}
                      label={t(SEX_LABEL[x])}
                      active={draft.sex === x}
                      onPress={() => setDraft((d) => ({ ...d, sex: d.sex === x ? null : x }))}
                    />
                  ))}
                  <Chip label={t("Farqi yo'q")} active={!draft.sex} onPress={() => setDraft((d) => ({ ...d, sex: null }))} />
                </View>
              </>
            )}
          </View>

          <View style={s.block}>
            <Label>{t("Narx toifasi")}</Label>
            <TierSwitch value={draft.tier} onChange={(tier) => setDraft((d) => ({ ...d, tier }))} big />
            <Text style={{ color: c.mute2, fontSize: 12, lineHeight: 17 }}>
              {t("Har kategoriyada o'zgacha: masalan, futbolkada «Hamyonbop» — 120 ming so'mgacha.")}
            </Text>
          </View>

          <View style={s.block}>
            <Label>{t("Saralash")}</Label>
            <View style={s.wrap}>
              {SORTS.map((x) => (
                <Chip
                  key={x.id}
                  label={t(x.title)}
                  active={draft.sort === x.id}
                  onPress={() => setDraft((d) => ({ ...d, sort: d.sort === x.id ? null : x.id }))}
                />
              ))}
            </View>
          </View>

          {groups.map((g, gi) => (
            <View key={g.key} style={[s.block, gi > 0 && !g.title && { marginTop: -12 }]}>
              {!!(g.title || gi === 0) && <Label>{t(g.title ?? "O'lcham")}</Label>}
              <View style={s.wrap}>
                {g.items.map((x) => {
                  const age = g.key === 'height' ? ageOf(x.name) : null;
                  return (
                    <Chip
                      key={x.id}
                      label={age ? String(parseInt(x.name, 10)) : x.name}
                      sub={age}
                      active={draft.sizes.includes(x.id)}
                      onPress={() => toggle('sizes', x.id)}
                    />
                  );
                })}
              </View>
            </View>
          ))}

          {parents.length > 0 && (
            <View style={s.block}>
              <Label>{t("Kategoriya")}</Label>
              <View style={s.wrap}>
                {parents.map((p) => (
                  <Chip
                    key={p.id}
                    label={p.name}
                    active={activeParent?.id === p.id}
                    onPress={() => setDraft((d) => ({ ...d, category: activeParent?.id === p.id ? null : p.id }))}
                  />
                ))}
              </View>
              {!!activeParent?.children?.length && (
                <View style={s.wrap}>
                  {activeParent.children.map((ch) => (
                    <Chip
                      key={ch.id}
                      label={ch.name}
                      active={draft.category === ch.id}
                      onPress={() => setDraft((d) => ({ ...d, category: d.category === ch.id ? activeParent.id : ch.id }))}
                    />
                  ))}
                </View>
              )}
            </View>
          )}

          {colors.length > 0 && (
            <View style={s.block}>
              <Label>{t("Rang")}</Label>
              <View style={s.wrap}>
                {colors.map((x) => (
                  <Chip key={x.id} label={x.name} active={draft.colors.includes(x.id)} onPress={() => toggle('colors', x.id)} />
                ))}
              </View>
            </View>
          )}

          <View style={s.block}>
            <Label>{t("Narx, so'm")}</Label>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput
                value={draft.min}
                onChangeText={(t) => setDraft((d) => ({ ...d, min: digits(t) }))}
                placeholder={t("dan")}
                placeholderTextColor={c.mute2}
                keyboardType="number-pad"
                keyboardAppearance={c.scheme}
                style={s.input}
              />
              <TextInput
                value={draft.max}
                onChangeText={(t) => setDraft((d) => ({ ...d, max: digits(t) }))}
                placeholder={t("gacha")}
                placeholderTextColor={c.mute2}
                keyboardType="number-pad"
                keyboardAppearance={c.scheme}
                style={s.input}
              />
            </View>
            <View style={s.wrap}>
              {PRICE_PRESETS.map((p) => (
                <Chip
                  key={p.title}
                  label={t(p.title)}
                  active={draft.min === p.min && draft.max === p.max}
                  onPress={() => setDraft((d) => ({ ...d, min: p.min, max: p.max }))}
                />
              ))}
            </View>
            {!!(draft.min || draft.max) && (
              <Text style={{ color: c.mute, fontSize: 14 }}>
                {draft.min ? formatPrice(Number(draft.min)) : '0'} — {draft.max ? formatPrice(Number(draft.max)) : t('cheksiz')}
              </Text>
            )}
          </View>
        </ScrollView>

        <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <Button title={t("{n} ta mahsulotni ko'rsatish", { n: shown })} onPress={() => onApply(draft)} />
        </View>
      </View>
    </Modal>
  );
}

/** Narx toifasi — 3 tugmali almashtirgich; qayta bosilsa bekor (hammasi) */
export function TierSwitch({ value, onChange, big }: { value: Tier | null; onChange: (t: Tier | null) => void; big?: boolean }) {
  const t = useT();
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: big ? 8 : 6 }}>
      {TIERS.map((tier) => {
        const on = value === tier;
        const premium = tier === 'premium';
        return (
          <Pressable
            key={tier}
            onPress={() => onChange(on ? null : tier)}
            style={({ pressed }) => [
              {
                flex: 1,
                height: big ? 64 : 38,
                borderRadius: 16,
                borderWidth: 1,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                borderColor: on ? c.ivory : premium ? 'rgba(230,197,138,0.45)' : c.line2,
                backgroundColor: on ? c.ivory : 'transparent',
              },
              pressed && { opacity: 0.7 },
            ]}>
            <Text
              style={
                big
                  ? { fontFamily: F.serif, fontSize: 16, color: on ? c.onIvory : premium ? c.star : c.text }
                  : { fontSize: 12, color: on ? c.onIvory : premium ? c.star : c.text }
              }>
              {t(TIER_LABEL[tier])}
            </Text>
            {big && <Text style={{ fontSize: 11, color: on ? c.onIvory : c.mute2, opacity: on ? 0.6 : 1 }}>{t(TIER_SUB[tier])}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 18,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.line,
    },
    title: { fontFamily: F.serif, fontSize: 24, color: c.text },
    block: { gap: 12 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    input: {
      flex: 1,
      height: DS.btnPrimary,
      borderRadius: 999,
      backgroundColor: c.s1,
      borderWidth: 1,
      borderColor: c.line2,
      paddingHorizontal: 20,
      fontSize: 16,
      color: c.text,
    },
    bar: { paddingHorizontal: 16, paddingTop: 12, gap: 8, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.bg },
  });
