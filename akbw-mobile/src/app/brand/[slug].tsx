import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BrandLogo } from '@/components/BrandLogo';
import { ProductCard } from '@/components/ProductCard';
import { Button, Center, Chip, Label, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { notifyError } from '@/lib/notify';
import { useLang, useT } from '@/lib/i18n';
import { F, useColors, useStyles, type Palette } from '@/lib/theme';
import type { BrandDetails, Product } from '@/lib/types';

type Sort = 'newest' | 'cheap' | 'expensive';
const SORTS: { id: Sort; title: string; sortBy: string; sortOrder: 'asc' | 'desc' }[] = [
  { id: 'newest', title: 'Yangilari', sortBy: 'createdAt', sortOrder: 'desc' },
  { id: 'cheap', title: 'Arzonroq', sortBy: 'price', sortOrder: 'asc' },
  { id: 'expensive', title: 'Qimmatroq', sortBy: 'price', sortOrder: 'desc' },
];
const LIMIT = 12;

/** Brend sahifasi: brend haqida + uning sotuvdagi mahsulotlari (kategoriya, saralash, «Ko'proq»). */
export default function BrandScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const lang = useLang((st) => st.lang);
  const { width } = useWindowDimensions();
  const cardW = (width - 32 - 12) / 2;

  const [brand, setBrand] = useState<BrandDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort>('newest');
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setError(null);
    api
      .brand(String(slug))
      .then((r) => setBrand(r.brand))
      .catch((e) => setError(e.message));
  }, [slug, lang]);

  const load = useCallback(
    async (p: number) => {
      if (!brand) return;
      setLoading(true);
      try {
        const so = SORTS.find((x) => x.id === sort)!;
        const r = await api.products({
          brand_id: brand.id,
          category_id: category ?? undefined,
          sortBy: so.sortBy,
          sortOrder: so.sortOrder,
          page: p,
          limit: LIMIT,
        });
        setItems((prev) => (p === 1 ? r.data : [...prev, ...r.data]));
        setPage(r.meta.page);
        setPages(r.meta.totalPages);
      } catch (e) {
        notifyError(e);
      } finally {
        setLoading(false);
      }
    },
    [brand, category, sort],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  if (error) {
    return (
      <Screen>
        <Center>
          <Text style={{ color: c.mute, textAlign: 'center' }}>{error}</Text>
        </Center>
      </Screen>
    );
  }
  if (!brand) {
    return (
      <Screen>
        <Center>
          <ActivityIndicator color={c.text} />
        </Center>
      </Screen>
    );
  }

  const since = new Date(brand.since).getFullYear();
  const header = (
    <View style={{ gap: 16, marginBottom: 4 }}>
      <View style={s.hero}>
        <BrandLogo name={brand.name} logo={brand.logo} size={84} />
        <Label color="#E6C58A" style={{ marginTop: 16 }}>
          {'✓ ' + t('AKBW hamkori')}
        </Label>
        <Text style={s.title}>{brand.name}</Text>
        {!!brand.description && <Text style={s.desc}>{brand.description}</Text>}
        <View style={s.stats}>
          <Stat value={String(brand.products)} label={t('Mahsulot')} />
          <Stat
            value={brand.rating != null ? `★ ${brand.rating}` : '—'}
            label={brand.rating != null ? t('{n} sharh', { n: brand.reviews }) : t('Baholanmagan')}
          />
          <Stat value={String(since)} label={t("AKBW'da")} />
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        <Chip label={`${t('Barchasi')} · ${brand.products}`} active={category === null} onPress={() => setCategory(null)} />
        {brand.categories.map((x) => (
          <Chip key={x.id} label={`${x.name} · ${x.count}`} active={category === x.id} onPress={() => setCategory(x.id)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {SORTS.map((x) => (
          <Chip key={x.id} label={t(x.title)} active={sort === x.id} onPress={() => setSort(x.id)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: brand.name.toUpperCase() }} />
      <FlatList
        data={items}
        numColumns={2}
        keyExtractor={(p) => String(p.id)}
        ListHeaderComponent={header}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
        contentContainerStyle={{ gap: 20, paddingTop: 12, paddingBottom: 40 }}
        renderItem={({ item }) => <ProductCard product={item} width={cardW} />}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={c.text} style={{ marginTop: 30 }} />
          ) : (
            <Text style={{ textAlign: 'center', color: c.mute, marginTop: 30 }}>{t("Hozircha sotuvda mahsulot yo'q")}</Text>
          )
        }
        ListFooterComponent={
          page < pages ? (
            <View style={{ alignItems: 'center', marginTop: 8 }}>
              <Button title={t("Ko'proq ko'rish")} variant="ghost" loading={loading} onPress={() => load(page + 1)} />
            </View>
          ) : undefined
        }
      />
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const s = useStyles(mk);
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    hero: {
      marginHorizontal: 16,
      borderRadius: 24,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: c.line,
      padding: 20,
      paddingVertical: 26,
      backgroundImage: 'radial-gradient(120% 140% at 15% 0%, #6e4a2e 0%, #24180f 45%, #120d09 100%)',
    },
    title: { fontFamily: F.serif, fontSize: 32, lineHeight: 36, color: '#EFE8DB', marginTop: 6 },
    desc: { color: 'rgba(239,232,219,0.65)', fontSize: 14, lineHeight: 21, marginTop: 8 },
    stats: { flexDirection: 'row', gap: 8, marginTop: 20 },
    stat: {
      flex: 1,
      borderRadius: 16,
      backgroundColor: 'rgba(0,0,0,0.25)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.1)',
      paddingVertical: 12,
      paddingHorizontal: 6,
      alignItems: 'center',
    },
    statValue: { fontFamily: F.serif, fontSize: 20, color: '#EFE8DB' },
    statLabel: { fontSize: 11, color: 'rgba(239,232,219,0.5)', marginTop: 2 },
  });
