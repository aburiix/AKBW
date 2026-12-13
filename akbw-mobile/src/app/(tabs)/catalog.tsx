import { notifyError } from '@/lib/notify';
import { useLocalSearchParams } from 'expo-router';
import { useLang, useT } from '@/lib/i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { countFilters, EMPTY_FILTERS, FilterSheet, filterParams, TierSwitch, withWho, type Filters } from '@/components/FilterSheet';
import { KID_AGES, KID_AGE_LABEL, memberAudience, SEXES, SEX_LABEL, TIERS, WHO, WHO_LABEL, type KidAge, type Sex, type Tier, type Who } from '@/lib/audience';
import { memberAgeGroup, memberSizeIds } from '@/lib/family';
import { avatarBg, useMembers, type Member } from '@/lib/familyStore';
import { ProductCard } from '@/components/ProductCard';
import { Chip, PageTitle, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { DS, btnText, chipText, label, useColors, useStyles, useTabBarSpace, type Palette } from '@/lib/theme';
import type { Category, Product } from '@/lib/types';
import { Loader } from '@/components/Loader';
import { PullIndicator, usePullRefresh } from '@/components/PullRefresh';

const LIMIT = 20;

export default function Catalog() {
  const t = useT();
  const lang = useLang((st) => st.lang);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const c = useColors();
  const s = useStyles(mk);
  const tabSpace = useTabBarSpace();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [cats, setCats] = useState<Category[]>([]);
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const nFilters = countFilters(filters);
  const params = useLocalSearchParams<{ category?: string; who?: string; age?: string; sex?: string; tier?: string; m?: string; k?: string }>();

  // «Oilam»: a'zo tanlansa — kim uchun + yosh + jins + uning o'lchamlari
  const { all: members } = useMembers();
  const [allSizes, setAllSizes] = useState<{ id: number; name: string }[]>([]);
  const [memberKey, setMemberKey] = useState<string | null>(null);
  useEffect(() => {
    api.sizes().then(setAllSizes).catch(() => {});
  }, []);
  // qo'lda «kim uchun» o'zgarsa — a'zo belgisi o'chadi
  const activeMember = members.find((m) => m.key === memberKey) ?? null;
  const memberOn = (m: Member) => {
    if (memberKey !== m.key) return false;
    const a = memberAudience(m.gender, memberAgeGroup(m));
    return a.who === filters.who && a.age === filters.age && a.sex === filters.sex;
  };
  const pickMember = (m: Member) => {
    if (memberOn(m)) {
      setMemberKey(null);
      setFilters((f) => ({ ...withWho(f, null), sizes: [] }));
      return;
    }
    setMemberKey(m.key);
    setFilters((f) => ({ ...f, ...memberAudience(m.gender, memberAgeGroup(m)), sizes: memberSizeIds(m, allSizes) }));
  };
  // bosh sahifadan ?m=… bilan kelganda o'lchamlar a'zo va o'lchamlar yuklangach qo'yiladi
  const pendingSizes = useRef(false);
  useEffect(() => {
    if (!pendingSizes.current || !activeMember || !allSizes.length) return;
    pendingSizes.current = false;
    setFilters((f) => ({ ...f, sizes: memberSizeIds(activeMember, allSizes) }));
  }, [activeMember, allSizes]);

  // Fasllar karuselidan kelganda kategoriya oldindan tanlanadi
  useEffect(() => {
    if (params.category) setFilters((f) => ({ ...f, category: Number(params.category) }));
  }, [params.category]);

  // Bosh sahifadagi «Kim uchun?» / «Byudjet bo'yicha»dan kelganda (k — har bosishda yangi)
  useEffect(() => {
    if (!params.k) return;
    const who = (WHO as readonly string[]).includes(params.who ?? '') ? (params.who as Who) : null;
    const age = who === 'kids' && (KID_AGES as readonly string[]).includes(params.age ?? '') ? (params.age as KidAge) : null;
    const tier = (TIERS as readonly string[]).includes(params.tier ?? '') ? (params.tier as Tier) : null;
    const sex = who === 'kids' && (SEXES as readonly string[]).includes(params.sex ?? '') ? (params.sex as Sex) : null;
    setFilters({ ...EMPTY_FILTERS, who, age, sex, tier });
    setMemberKey(params.m ?? null);
    pendingSizes.current = !!params.m;
  }, [params.k, params.who, params.age, params.sex, params.tier, params.m]);

  useEffect(() => {
    api.categories().then(setCats).catch(notifyError);
  }, [lang]);

  // qidiruv — yozib bo'lgach 350 ms kutadi
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(
    async (p: number) => {
      const id = ++reqId.current;
      setLoading(true);
      setError(null);
      try {
        const r = await api.products({ page: p, limit: LIMIT, q: query || undefined, ...filterParams(filters) });
        if (id !== reqId.current) return;
        setItems((prev) => (p === 1 ? r.data : [...prev, ...r.data]));
        setPage(p);
        setTotalPages(r.meta?.totalPages ?? 1);
        setTotal(r.meta?.total ?? r.data.length);
      } catch (e: any) {
        if (id === reqId.current) setError(e.message);
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, filters, lang],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  // pastga tortib yangilaş — oçilgan böş joyda AKBW logosi animatsiyasi
  const pull = usePullRefresh(() => load(1));

  const gap = 10;
  const cardW = (width - 32 - gap) / 2;

  return (
    <Screen style={{ paddingTop: insets.top }}>
      <PageTitle kicker={t('AKBW · {n} ta mahsulot', { n: total })}>{t('Katalog')}</PageTitle>
      <View style={s.searchRow}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t("Kiyim qidirish…")}
          placeholderTextColor={c.mute2}
          style={s.search}
          returnKeyType="search"
          clearButtonMode="while-editing"
          autoCorrect={false}
          keyboardAppearance={c.scheme}
        />
        <Pressable
          onPress={() => setFilterOpen(true)}
          accessibilityLabel="Filtr"
          style={({ pressed }) => [s.filterBtn, nFilters > 0 && { backgroundColor: c.ivory, borderColor: c.ivory }, pressed && { opacity: 0.7 }]}>
          <Text style={[btnText(), { color: nFilters ? c.onIvory : c.text }]}>{nFilters ? t('Filtr · {n}', { n: nFilters }) : t('Filtr')}</Text>
        </Pressable>
      </View>
      {/* Kim uchun: Hammasi / Ayollar / Erkaklar / Bolalar / Chaqaloqlar */}
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {members.map((m, i) => {
            const on = memberOn(m);
            return (
              <Pressable
                key={`m-${m.key}`}
                onPress={() => pickMember(m)}
                style={({ pressed }) => [s.memberChip, on && { backgroundColor: c.ivory, borderColor: c.ivory }, pressed && { opacity: 0.7 }]}>
                <View style={[s.memberDot, { backgroundImage: avatarBg(i) }]}>
                  <Text style={{ fontSize: 12, color: '#1b1714' }}>{(m.name[0] ?? '?').toUpperCase()}</Text>
                </View>
                <Text style={{ fontSize: 14, color: on ? c.onIvory : c.text }}>{m.name}</Text>
              </Pressable>
            );
          })}
          {members.length > 0 && <View style={s.sep} />}
          <Chip label={t("Hammasi")} active={!filters.who} onPress={() => setFilters((f) => withWho(f, null))} />
          {WHO.map((w) => (
            <Chip key={w} label={t(WHO_LABEL[w])} active={filters.who === w} onPress={() => setFilters((f) => withWho(f, w))} />
          ))}
        </ScrollView>
      </View>
      {filters.who === 'kids' && (
        <View style={s.kids}>
          <Text style={[label(9), { color: c.mute2 }]}>{t('Yoshi')}</Text>
          <View style={s.wrap}>
            {KID_AGES.map((a) => (
              <Chip
                key={a}
                label={t(KID_AGE_LABEL[a])}
                active={filters.age === a}
                onPress={() => setFilters((f) => ({ ...f, age: f.age === a ? null : a }))}
              />
            ))}
          </View>
          <View style={s.wrap}>
            {SEXES.map((x) => (
              <Chip
                key={x}
                label={t(SEX_LABEL[x])}
                active={filters.sex === x}
                onPress={() => setFilters((f) => ({ ...f, sex: f.sex === x ? null : x }))}
              />
            ))}
            <Chip label={t('Hammasi')} active={!filters.sex} onPress={() => setFilters((f) => ({ ...f, sex: null }))} />
          </View>
        </View>
      )}
      <View style={{ marginHorizontal: 16, marginBottom: 6 }}>
        <TierSwitch value={filters.tier} onChange={(tier) => setFilters((f) => ({ ...f, tier }))} />
      </View>
      {/* tortilganda tepada oçiladigan böş joyda — AKBW logosi (ro'yxat ostida turadi) */}
      <View style={{ flex: 1 }}>
        <PullIndicator pull={pull} />
        <FlatList
          data={items}
          keyExtractor={(p) => String(p.id)}
          numColumns={2}
          columnWrapperStyle={{ gap, paddingHorizontal: 16 }}
          contentContainerStyle={{ gap: 26, paddingTop: 8, paddingBottom: tabSpace + 24 }}
          renderItem={({ item }) => <ProductCard product={item} width={cardW} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && page < totalPages) load(page + 1);
          }}
          keyboardDismissMode="on-drag"
          {...pull.scrollProps}
          ListEmptyComponent={
            loading ? undefined : (
              <View style={{ alignItems: 'center', gap: 12, marginTop: 60 }}>
                <Text style={s.empty}>{error ?? t('Hech narsa topilmadi')}</Text>
                {nFilters > 0 && (
                  <Pressable onPress={() => setFilters(EMPTY_FILTERS)}>
                    <Text style={[chipText(), { color: c.text }]}>{t("Filtrni tozalash")}</Text>
                  </Pressable>
                )}
              </View>
            )
          }
          ListFooterComponent={loading ? <Loader style={{ marginVertical: 24 }} /> : undefined}
        />
      </View>
      <FilterSheet
        visible={filterOpen}
        value={filters}
        total={total}
        query={query}
        cats={cats}
        onClose={() => setFilterOpen(false)}
        onApply={(f) => {
          setFilters(f);
          setFilterOpen(false);
        }}
      />
    </Screen>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    searchRow: { flexDirection: 'row', gap: 8, marginHorizontal: 16 },
    filterBtn: { height: 48, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: c.line2, justifyContent: 'center' },
    search: {
      flex: 1,
      height: 48,
      borderRadius: 999,
      backgroundColor: c.s1,
      borderWidth: 1,
      borderColor: c.line2,
      paddingHorizontal: 20,
      fontSize: 16,
      color: c.text,
    },
    chips: { paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
    memberChip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: DS.btnCompact, paddingLeft: 4, paddingRight: 14, borderRadius: 999, borderWidth: 1, borderColor: c.line2 },
    memberDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    sep: { width: 1, marginVertical: 6, backgroundColor: c.line2 },
    kids: { marginHorizontal: 16, marginTop: -4, marginBottom: 10, padding: 14, gap: 10, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.s1 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    empty: { textAlign: 'center', color: c.mute },
  });
