import { notifyError } from '@/lib/notify';
import { Image } from 'expo-image';
import { useLang, useT } from '@/lib/i18n';
import { router, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandStrip } from '@/components/BrandStrip';
import { PersonalBlocks } from '@/components/PersonalBlocks';
import { RefreshLogo } from '@/components/RefreshLogo';
import { memberAgeGroup } from '@/lib/family';
import { useMembers, type Member } from '@/lib/familyStore';
import { ProductCard } from '@/components/ProductCard';
import { RingCarousel, type RingItem } from '@/components/RingCarousel';
import { Stars } from '@/components/Reviews';
import { Button, Label, Screen, SectionTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { DS, btnText, F, label, useColors, useStyles, useTabBarSpace, type Palette } from '@/lib/theme';
import type { Product, Review, StyleItem } from '@/lib/types';

const STYLES = [
  { title: 'Old money', img: require('../../../assets/img/oldmoney.jpg') },
  { title: 'Oversize', img: require('../../../assets/img/oversize.jpg') },
  { title: 'Minimalistik', img: require('../../../assets/img/minimalistik.jpg') },
  { title: 'Sport', img: require('../../../assets/img/sport-style.jpg') },
  { title: 'Glamour', img: require('../../../assets/img/giamour.webp') },
];

/** «Kim uchun?» doiralari — katalogni shu filtr bilan ochadi (sayt bilan bir xil) */
const WHO_CIRCLES = [
  { key: 'women', title: 'Ayollar', sub: null, params: { who: 'women' }, bg: 'radial-gradient(80% 80% at 35% 30%, #E2B4A2, #A87664 60%, #5A3A30)' },
  { key: 'men', title: 'Erkaklar', sub: null, params: { who: 'men' }, bg: 'radial-gradient(80% 80% at 35% 30%, #55524E, #2A2826 60%, #141312)' },
  { key: 'kids', title: 'Bolalar', sub: '2–12 yosh', params: { who: 'kids' }, bg: 'radial-gradient(80% 80% at 35% 30%, #F1DC9C, #C9AC62 60%, #7A6532)' },
  { key: 'teen', title: "O'smirlar", sub: '12–17 yosh', params: { who: 'kids', age: 'teen' }, bg: 'radial-gradient(80% 80% at 35% 30%, #B9C9DD, #7F94AE 60%, #44536A)' },
  { key: 'baby', title: 'Chaqaloqlar', sub: '0–2 yosh', params: { who: 'baby' }, bg: 'radial-gradient(80% 80% at 35% 30%, #FBF6EC, #DCD3C2 60%, #9C937F)' },
] as const;

const BUDGETS = [
  { tier: 'budget', title: 'Hamyonbop', text: 'Kundalik va oilaviy xaridlar' },
  { tier: 'mid', title: 'Standart', text: 'Brendlarning asosiy kolleksiyalari' },
  { tier: 'premium', title: 'Premium', text: 'Yuqori sifat, rasmiy brendlar' },
] as const;

/** Katalogni filtr bilan ochish; k — har bosishda yangi, aks holda qayta bosish e'tiborsiz qoladi */
const openCatalog = (params: Record<string, string>) => router.navigate({ pathname: '/catalog', params: { ...params, k: String(Date.now()) } });

const SEASONS = [
  { name: 'Bahor', icon: '✿', bg: 'radial-gradient(90% 80% at 70% 20%, #7C8466, #2A2C22 65%, #151610)' },
  { name: 'Yoz', icon: '☀', bg: 'radial-gradient(90% 80% at 70% 20%, #C9A46A, #4A3520 65%, #1A130C)' },
  { name: 'Kuz', icon: '❦', bg: 'radial-gradient(90% 80% at 70% 20%, #8A6243, #3A2416 65%, #150E09)' },
  { name: 'Qish', icon: '❄', bg: 'radial-gradient(90% 80% at 70% 20%, #8FA3B8, #2A3440 65%, #10141A)' },
];

/** Cheksiz lenta: katalogdan bir sahifada nechta mahsulot olinadi (bir yuklashda 2 sahifa) */
const FEED_LIMIT = 10;

/** Lenta qatorlari orasidagi bo'shliq */
const FeedGap = () => <View style={{ height: 18 }} />;

/**
 * Mahsulot mijozga qançalik mos: oila a'zolaridan (Men + Oilam) eng mosiga qarab.
 * Jins mos kelmasa — shu a'zo uçun 0; yosh guruhi mos — +2 (belgilanmagan — +0,5); byudjet mos — +1.
 */
function matchScore(p: Product, members: Member[], budget: string[]): number {
  let best = 0;
  for (const m of members) {
    if (p.gender && p.gender !== 'UNISEX' && p.gender !== m.gender) continue;
    const ages = p.age_groups ?? [];
    const sc = 1 + (ages.length ? (ages.includes(memberAgeGroup(m)) ? 2 : 0) : 0.5);
    if (sc > best) best = sc;
  }
  if (best && budget.length && p.price_tier && budget.includes(p.price_tier)) best += 1;
  return best;
}

/** Fisher–Yates aralashtirish (yangi massiv) */
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Tanishtiruv panelidagi 3 ta asosiy afzallik */
const INTRO_POINTS = [
  { icon: '✦', text: 'Turli brendlar — bir joyda' },
  { icon: '◎', text: 'Yoshingiz va didingizga mos tavsiyalar' },
  { icon: '▣', text: 'Bitta savat, bitta buyurtma' },
] as const;

export default function Home() {
  const t = useT();
  const lang = useLang((st) => st.lang);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const c = useColors();
  const s = useStyles(mk);
  const tabSpace = useTabBarSpace();
  const [newest, setNewest] = useState<Product[]>([]);
  const [mostSold, setMostSold] = useState<Product[]>([]);
  const [styles, setStyles] = useState<StyleItem[]>([]);
  const [top, setTop] = useState<Review[]>([]);
  const [intro, setIntro] = useState<Awaited<ReturnType<typeof api.homeIntro>>['data']>({});
  const [refreshing, setRefreshing] = useState(false);
  // Pastdagi cheksiz lenta: barça mahsulotlar 2 ustunda, oxirigaça
  const [feed, setFeed] = useState<Product[]>([]);
  const [feedMore, setFeedMore] = useState(true);
  const feedOrder = useRef<number[]>([]);
  const feedIdx = useRef(0);
  const feedCache = useRef(new Map<number, Product[]>());
  const [feedLoading, setFeedLoading] = useState(false);
  const feedBusy = useRef(false);
  const feedReq = useRef(0);
  const [error, setError] = useState<string | null>(null);
  // Kirgan mijoz: lentada unga va oilasiga mos mahsulotlar har yuklamaning boshida turadi
  const { all: members, budget } = useMembers();
  const profile = useRef({ members, budget });
  // «Asosiy» tabini şu sahifada turib qayta bossa — ro'yxat tepaga çiqadi
  const listRef = useRef<FlatList<Product>>(null);
  const navigation = useNavigation();
  useEffect(
    () =>
      navigation.addListener('tabPress' as never, () => {
        if (navigation.isFocused()) listRef.current?.scrollToOffset({ offset: 0, animated: true });
      }),
    [navigation],
  );
  // lenta effektidan oldin yangilanadi (effektlar yozilgan tartibda ishlaydi)
  useEffect(() => {
    profile.current = { members, budget };
  }, [members, budget]);
  const profileKey = members.map((m) => `${m.gender}${memberAgeGroup(m)}`).join(',') + '|' + budget.join(',');

  const load = useCallback(async () => {
    try {
      setError(null);
      const r = await api.recommended();
      setNewest(r.newest ?? []);
      setMostSold(r.mostSold ?? []);
      api
        .styles()
        .then((x) => setStyles(x.data ?? []))
        .catch(notifyError);
      api
        .homeIntro()
        .then((x) => setIntro(x.data ?? {}))
        .catch(() => {}); // bölmasa — standart matn
      api
        .topReviews()
        .then((x) => setTop(x.data ?? []))
        .catch(notifyError);
    } catch (e: any) {
      setError(e.message);
    }
    // til almashsa mahsulot nomlari yangi tilda qayta yuklanadi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * Aralash lenta: katalog sahifalari (har biri FEED_LIMIT ta) tasodifiy tartibda olinadi,
   * har safar 2 sahifa birga aralashtirib qo'shiladi — brend/kategoriya bo'yicha to'planib qolmaydi.
   */
  const loadFeed = useCallback(
    async (reset: boolean) => {
      if (feedBusy.current && !reset) return;
      const id = ++feedReq.current;
      feedBusy.current = true;
      setFeedLoading(true);
      try {
        if (reset) {
          const first = await api.products({ page: 1, limit: FEED_LIMIT });
          if (id !== feedReq.current) return;
          const n = Math.max(1, first.meta?.totalPages ?? 1);
          feedOrder.current = shuffle(Array.from({ length: n }, (_, i) => i + 1));
          feedCache.current = new Map([[1, first.data]]);
          feedIdx.current = 0;
        }
        const pages = feedOrder.current.slice(feedIdx.current, feedIdx.current + 2);
        const lists = await Promise.all(pages.map((p) => feedCache.current.get(p) ?? api.products({ page: p, limit: FEED_LIMIT }).then((r) => r.data)));
        if (id !== feedReq.current) return;
        feedIdx.current += pages.length;
        // aralash, lekin mijozga mosroqlari oldinda (teng balldagilar tasodifiy tartibda qoladi)
        const { members: ms, budget: bd } = profile.current;
        const batch = shuffle(lists.flat())
          .map((p) => ({ p, sc: ms.length ? matchScore(p, ms, bd) : 0 }))
          .sort((a, b) => b.sc - a.sc)
          .map((x) => x.p);
        setFeed((prev) => {
          const base = reset ? [] : prev;
          const seen = new Set(base.map((x) => x.id));
          return [...base, ...batch.filter((x) => !seen.has(x.id) && seen.add(x.id))];
        });
        setFeedMore(feedIdx.current < feedOrder.current.length);
      } catch {
        // tarmoq xatosi — keyingi aylantirishda qayta urinadi
      } finally {
        if (id === feedReq.current) {
          feedBusy.current = false;
          setFeedLoading(false);
        }
      }
    },
    // til yoki mijoz profili (jins/yosh/byudjet) özgarsa — lenta qaytadan tuziladi
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, profileKey],
  );

  useEffect(() => {
    loadFeed(true);
  }, [loadFeed]);

  const onEndReached = () => {
    if (feedMore && !feedBusy.current) loadFeed(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    // juda tez tugasa ham animatsiya körinib ulgursin
    await Promise.all([load(), loadFeed(true), new Promise((r) => setTimeout(r, 900))]);
    setRefreshing(false);
  };

  const cardW = Math.min(190, width * 0.44);
  const feedW = (width - 32 - 10) / 2;

  // Uslublar: admin paneldagi uslublar + brend uslub rasmlari (karusel to'liq bo'lishi uchun)
  const ring: RingItem[] = [...styles.map((x) => ({ key: `s${x.id}`, image: x.image, label: x.category?.name ?? '' })), ...STYLES.map((x) => ({ key: x.title, image: x.img, label: t(x.title) }))];
  const openRing = (i: number) => {
    const sItem = styles[i];
    if (sItem) router.navigate({ pathname: '/catalog', params: { category: String(sItem.categoryId) } });
    else router.navigate('/catalog');
  };

  return (
    <Screen>
      {/* Butun sahifa — virtual ro'yxat: yuqoridagi bölimlar sarlavha (header), pastdagi lenta esa
          faqat ekranga yaqin kartalarni çizadi — mahsulot ming bölsa ham xotira to'lmaydi */}
      <FlatList
        ref={listRef}
        data={feed}
        keyExtractor={(p) => String(p.id)}
        numColumns={2}
        columnWrapperStyle={{ gap: 10, paddingHorizontal: 16 }}
        ItemSeparatorComponent={FeedGap}
        renderItem={({ item }) => <ProductCard product={item} width={feedW} />}
        contentContainerStyle={{ paddingTop: insets.top + 6, paddingBottom: tabSpace + 28 }}
        onEndReached={onEndReached}
        onEndReachedThreshold={1.5}
        initialNumToRender={6}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews
        // iOS: tizim RefreshControl'i bu sahifada işga tuşmayapti (native tabs + FlatList) — tortişni özimiz aniqlaymiz:
        // barmoq qöyib yuborilganda sahifa 70pt dan köp pastga tortilgan bölsa — yangilaymiz, tepadagi AKBW logosi animatsiya qiladi
        onScrollEndDrag={Platform.OS === 'ios' ? (e) => {
          if (e.nativeEvent.contentOffset.y + e.nativeEvent.contentInset.top < -70 && !refreshing) onRefresh();
        } : undefined}
        refreshControl={Platform.OS === 'android' ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.text} /> : undefined}
        ListFooterComponent={
          feed.length > 0 ? (
            feedMore ? (
              feedLoading ? (
                <ActivityIndicator color={c.mute} style={{ marginTop: 18 }} />
              ) : undefined
            ) : (
              <Label style={{ textAlign: 'center', marginTop: 22 }}>{t("Hamma mahsulotlarni ko'rdingiz")}</Label>
            )
          ) : undefined
        }
        ListHeaderComponent={
          <>
            <View style={s.header}>
              {/* yangilanayotganda logo harflari to'lqin bölib oltin rangda yonadi */}
              <RefreshLogo active={refreshing} size={24} />
            </View>

            {/* Tanishtiruv paneli — AKBW nima? (saytdagi bilan bir xil) */}
            <View style={[s.hero, { backgroundImage: c.heroBg }]}>
              {/* Juftlik ortida AKBW shisha logosi — töliq (yon tomonlari kesilmaydi), foni matnga yumşoq ötadi */}
              <View style={s.heroMedia}>
                <Image source={require('../../../assets/img/hero-glass-logo-fade.png')} style={s.heroLogo} contentFit="cover" />
                <Image source={intro.image ? { uri: intro.image } : require('../../../assets/img/welcome-right.png')} style={s.heroImg} contentFit="contain" contentPosition="bottom" />
              </View>
              <View style={s.heroText}>
                <Label color="rgba(239,232,219,0.6)">{intro[lang as 'uz' | 'ru' | 'en']?.kicker || t('AKBW haqida')}</Label>
                <Text style={s.heroTitle}>{intro[lang as 'uz' | 'ru' | 'en']?.title || t('Kiyim-kechak uchun bitta platforma')}</Text>
                <Text style={s.heroSub}>
                  {intro[lang as 'uz' | 'ru' | 'en']?.text ||
                    t(
                      "AKBW — O'zbekistondagi kiyim-kechak marketpleysi. Bu yerda turli brendlar va do'konlar o'z kiyimlarini sotadi: siz ularni bir joyda ko'rib, solishtirib, bitta savat orqali buyurtma qilasiz.",
                    )}
                </Text>
                <View style={{ gap: 10 }}>
                  {INTRO_POINTS.map((p, i) => (
                    <View key={p.text} style={s.heroPoint}>
                      <View style={s.heroPointIcon}>
                        <Text style={{ color: '#C8986A', fontSize: 12 }}>{p.icon}</Text>
                      </View>
                      <Text style={s.heroPointText}>{intro[lang as 'uz' | 'ru' | 'en']?.points?.[i] || t(p.text)}</Text>
                    </View>
                  ))}
                </View>
                <Pressable onPress={() => router.navigate('/catalog')} style={({ pressed }) => [s.pillIvory, { marginTop: 4 }, pressed && { opacity: 0.8 }]}>
                  <Text style={[btnText(), { color: '#13110F' }]}>{t("Mahsulotlarga o'tish →")}</Text>
                </Pressable>
              </View>
            </View>

            {/* Fasllar — 4 ta fasl, banner ostida bir qatorda */}
            <View style={s.seasons}>
              {SEASONS.map((f) => (
                <Pressable key={f.name} onPress={() => router.navigate('/catalog')} style={({ pressed }) => [s.season, { backgroundImage: f.bg }, pressed && { opacity: 0.85 }]}>
                  <Text style={s.seasonIcon}>{f.icon}</Text>
                  <View style={{ gap: 4 }}>
                    <Text style={[label(8.5), { color: 'rgba(239,232,219,0.6)' }]}>{t('Fasl')}</Text>
                    <Text style={s.seasonName}>{t(f.name)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>

            {/* Mijozga moslashgan: «Siz uchun», «Oilangiz uchun» */}
            <PersonalBlocks cardW={cardW} />

            {/* Kim uchun? — butun oila uchun */}
            <View style={{ marginTop: 44 }}>
              <SectionTitle kicker={t('Butun oila uchun')}>{t('Kim uchun?')}</SectionTitle>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }}>
                {WHO_CIRCLES.map((w) => (
                  <Pressable key={w.key} onPress={() => openCatalog(w.params)} style={({ pressed }) => [s.who, pressed && { opacity: 0.8 }]}>
                    <View style={[s.whoCircle, { backgroundImage: w.bg }]} />
                    <Text style={s.whoName}>{t(w.title)}</Text>
                    {!!w.sub && <Text style={s.whoSub}>{t(w.sub)}</Text>}
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Byudjet bo'yicha */}
            <View style={{ marginTop: 40 }}>
              <SectionTitle kicker={t('Har qanday hamyonga')}>{t("Byudjet bo'yicha")}</SectionTitle>
              <View style={{ paddingHorizontal: 16, gap: 10 }}>
                {BUDGETS.map((b) => {
                  const premium = b.tier === 'premium';
                  return (
                    <Pressable key={b.tier} onPress={() => openCatalog({ tier: b.tier })} style={({ pressed }) => [s.budget, premium && s.budgetPremium, pressed && { opacity: 0.8 }]}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={[s.budgetTitle, premium && { color: c.star }]}>{t(b.title)}</Text>
                        <Text style={{ color: premium ? 'rgba(239,232,219,0.6)' : c.mute, fontSize: 12 }}>{t(b.text)}</Text>
                      </View>
                      <Text style={{ color: premium ? c.star : c.mute, fontSize: 20 }}>›</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Brendlar — saytdagi kabi fasllardan keyin */}
            <BrandStrip />

            {error && (
              <View style={{ padding: 16, gap: 10 }}>
                <Text style={{ color: c.sale }}>{error}</Text>
                <Button title={t('Qayta urinish')} variant="ghost" onPress={load} />
              </View>
            )}

            {newest.length > 0 && (
              <View style={{ marginTop: 44 }}>
                <SectionTitle kicker={t('AKBW · Yangi')} right={<Button title={t('Hammasi')} variant="ghost" size="sm" onPress={() => router.navigate('/catalog')} />}>
                  {t("Yangi qo'shilganlar")}
                </SectionTitle>
                <FlatList
                  horizontal
                  data={newest}
                  keyExtractor={(p) => String(p.id)}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
                  renderItem={({ item }) => <ProductCard product={item} width={cardW} />}
                />
              </View>
            )}

            {mostSold.length > 0 && (
              <View style={{ marginTop: 44 }}>
                <SectionTitle kicker={t('AKBW · Top')}>{t("Ko'p sotilganlar")}</SectionTitle>
                <FlatList
                  horizontal
                  data={mostSold}
                  keyExtractor={(p) => String(p.id)}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
                  renderItem={({ item }) => <ProductCard product={item} width={cardW} />}
                />
              </View>
            )}

            {/* Uslublar — saytdagi 3D aylanma karusel */}
            <View style={{ marginTop: 48 }}>
              <SectionTitle kicker={t('AKBW · Asartimentlar')}>{t('Uslublar')}</SectionTitle>
              <RingCarousel items={ring} onOpen={openRing} />
              <Label style={{ textAlign: 'center', marginTop: -6 }}>{t('← suring · bosib oching →')}</Label>
            </View>

            {/* Mamnun mijozlar — saytdagi sharhlar bo'limi */}
            {top.length > 0 && (
              <View style={{ marginTop: 44 }}>
                <SectionTitle kicker={t('Sevimli mijozlarimiz')}>{t('Mamnun mijozlar')}</SectionTitle>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={width * 0.82 + 12} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
                  {top.map((r) => (
                    <Pressable key={r.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(r.product_id) } })} style={[s.review, { width: width * 0.82 }]}>
                      <Stars value={r.rating} />
                      <Text style={s.reviewText} numberOfLines={4}>
                        “{r.comment}”
                      </Text>
                      <Text style={{ color: c.mute, fontSize: 14 }}>{r.user?.name ?? t('Mijoz')} ✓</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Biz haqimizda kartasi */}
            <View style={s.about}>
              <Image source={require('../../../assets/img/welcome.jpg')} style={{ height: 220 }} contentFit="cover" />
              <View style={{ padding: 22, gap: 12 }}>
                <Label>{t('AKBW · Brend')}</Label>
                <Text style={s.aboutTitle}>Aburiix Kraft Brand Wear</Text>
                <Text style={{ color: c.mute, fontSize: 14, lineHeight: 21 }}>
                  {t("Sifatli mato, puxta tikuv va o'zingizga mos uslub. AKBW AI yordamida o'lchamingizni toping va kiyimni kiyib ko'ring.")}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                  <Button title={t('AKBW AI bilan gaplashish')} onPress={() => router.navigate('/ai')} />
                  <Button title={t('Biz haqimizda')} variant="ghost" onPress={() => router.push('/about')} />
                </View>
              </View>
            </View>

            {/* Barça mahsulotlar — 2 ustun, oxirigaça cheksiz davom etadi (kartalar — ro'yxat elementlari) */}
            {feed.length > 0 && (
              <View style={{ marginTop: 44, marginBottom: 4 }}>
                <SectionTitle kicker={t('AKBW · Hammasi')}>{t('Barcha mahsulotlar')}</SectionTitle>
              </View>
            )}
          </>
        }
      />
    </Screen>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    header: { alignItems: 'center', paddingVertical: 12 },
    hero: { marginHorizontal: 16, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: c.line, minHeight: 560 },
    heroMedia: { height: 380, overflow: 'hidden' },
    // hero-glass-logo-fade.png — tepasi va pasti şaffof eriydi (panel bilan orasida çiziq yöq)
    heroLogo: { position: 'absolute', top: 14, left: 0, right: 0, aspectRatio: 812 / 680 },
    heroImg: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '86%' },
    heroText: { padding: 22, paddingTop: 6, gap: 13 },
    heroPoint: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    heroPointIcon: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(239,232,219,0.2)', alignItems: 'center', justifyContent: 'center' },
    heroPointText: { color: 'rgba(239,232,219,0.85)', fontSize: 13.5 },
    heroTitle: { fontFamily: F.serif, fontSize: 30, lineHeight: 34, color: '#EFE8DB' },
    heroSub: { color: 'rgba(239,232,219,0.6)', fontSize: 14, lineHeight: 21 },
    pillIvory: { height: DS.btn, paddingHorizontal: 20, borderRadius: 999, backgroundColor: '#EFE8DB', alignItems: 'center', justifyContent: 'center' },
    seasons: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 22 },
    season: { flex: 1, aspectRatio: 0.78, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: c.line, padding: 10, justifyContent: 'space-between' },
    seasonIcon: { color: '#EFE8DB', fontSize: 18, opacity: 0.85 },
    seasonName: { fontFamily: F.serif, fontSize: 20, color: '#EFE8DB' },
    who: { width: 84, alignItems: 'center', gap: 6 },
    whoCircle: { width: 84, height: 84, borderRadius: 42, borderWidth: 1, borderColor: c.line },
    whoName: { fontFamily: F.serif, fontSize: 16, color: c.text, textAlign: 'center' },
    whoSub: { fontSize: 11, color: c.mute2, marginTop: -3 },
    budget: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.s1 },
    budgetPremium: { borderColor: 'rgba(230,197,138,0.4)', backgroundImage: 'radial-gradient(90% 140% at 85% 0%, #7a5a33, #2b1f13 60%, #15100a)' },
    budgetTitle: { fontFamily: F.serif, fontSize: 22, color: c.text },
    about: { marginTop: 48, marginHorizontal: 16, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: c.line, backgroundColor: c.s1 },
    review: { backgroundColor: c.s1, borderRadius: 18, borderWidth: 1, borderColor: c.line, padding: 20, gap: 14, minHeight: 190, justifyContent: 'space-between' },
    reviewText: { fontFamily: F.serif, fontSize: 20, lineHeight: 27, color: c.text },
    aboutTitle: { fontFamily: F.serif, fontSize: 24, lineHeight: 30, color: c.text },
  });
