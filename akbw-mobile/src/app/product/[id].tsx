import { Image } from 'expo-image';
import { useLang, useT } from '@/lib/i18n';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo } from '@/components/BrandLogo';
import { ReviewsBlock, Stars } from '@/components/Reviews';
import { Button, Center, Chip, Label, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useFavorites } from '@/lib/favorites';
import { finalPrice, formatPrice } from '@/lib/format';
import { SITE_TEXT } from '@/lib/siteText';
import { DS, F, useColors, useStyles, type Palette } from '@/lib/theme';
import type { Product } from '@/lib/types';
import { AGE_LABEL, genderLabelOf, heightAge, sortSizes } from '@/lib/audience';
import { fitSize, productFitsMember } from '@/lib/family';
import { useMembers } from '@/lib/familyStore';
import { Loader } from '@/components/Loader';

export default function ProductScreen() {
  const t = useT();
  const lang = useLang((st) => st.lang);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const c = useColors();
  const s = useStyles(mk);
  const add = useCart((st) => st.add);
  const fav = useFavorites();
  const [p, setP] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [size, setSize] = useState<string>();
  const [color, setColor] = useState<string>();
  const [slide, setSlide] = useState(0);

  // «Oilam»: mahsulot kimga mos — o'shaning o'lchami avtomatik tanlanadi
  const { all: members } = useMembers();
  const fits = useMemo(
    () =>
      p
        ? members
            .filter((m) => productFitsMember(p, m))
            .map((m) => ({ m, fit: fitSize(p.sizes ?? [], m) }))
            .filter((x) => x.fit)
        : [],
    [members, p],
  );
  const [forKey, setForKey] = useState<string | null | undefined>(undefined);
  const forFit = forKey === null ? null : (fits.find((x) => x.m.key === forKey) ?? (forKey === undefined ? fits[0] : null) ?? null);
  const forSize = forFit?.fit?.size.name;
  useEffect(() => {
    if (forSize) setSize(forSize);
  }, [forSize]);

  useEffect(() => {
    api
      .product(id)
      .then(setP)
      .catch((e) => setError(e.status === 404 ? t('Mahsulot topilmadi') : e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, lang]);

  if (error)
    return (
      <Screen>
        <Center>
          <Text style={{ color: c.mute }}>{error}</Text>
          <Button title={t("Orqaga")} variant="ghost" onPress={() => router.back()} />
        </Center>
      </Screen>
    );
  if (!p)
    return (
      <Screen>
        <Center>
          <Loader />
        </Center>
      </Screen>
    );

  const images = p.product_images?.length ? p.product_images : [undefined];
  const price = finalPrice(p.price, p.discount);
  const ages = p.age_groups ?? [];
  const genderLabel = genderLabelOf(p.gender, ages);
  const sizeAgeText = (name: string) => {
    const a = heightAge(name);
    return a ? t(a.unit === 'm' ? '{range} oy' : '{range} yosh', { range: a.range }) : null;
  };
  const needSize = p.sizes?.length > 0;
  const needColor = p.colors?.length > 0;
  const liked = fav.items.some((i) => i.id === p.id);

  // Qoldiq: shu o'lcham/rangdan nechta bor (null — kuzatilmaydi)
  const idOf = (list: { id: number; name: string }[], name?: string) => list?.find((x) => x.name === name)?.id ?? null;
  const availableFor = (sizeId: number | null, colorId: number | null): number | null => {
    if (!p.stock?.length) return null;
    return p.stock
      .filter(
        (r) =>
          (r.sizeId == null || sizeId == null || r.sizeId === sizeId) &&
          (r.colorId == null || colorId == null || r.colorId === colorId),
      )
      .reduce((sum, r) => sum + r.available, 0);
  };
  const left = availableFor(idOf(p.sizes, size), idOf(p.colors, color));
  const soldOut = p.in_stock === false || left === 0;

  const onAdd = () => {
    if (needSize && !size) return Alert.alert(t("O'lchamni tanlang"));
    if (needColor && !color) return Alert.alert(t('Rangni tanlang'));
    if (soldOut) return Alert.alert(t("Bu o'lcham/rang tugagan"));
    const forName = forFit && !forFit.m.is_self && forFit.fit?.size.name === size ? forFit.m.name : undefined;
    add(p, size, color, forName);
    Alert.alert(t("Savatga qo'shildi"), p.name, [
      { text: t('Xarid davom etsin'), style: 'cancel' },
      { text: t("Savatga o'tish"), onPress: () => router.navigate('/cart') },
    ]);
  };

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable hitSlop={10} onPress={() => fav.toggle(p)} style={s.heart} accessibilityLabel={t('Sevimlilar')}>
              <Text style={{ fontSize: 18, color: liked ? c.sale : '#F8ECDC' }}>{liked ? '♥' : '♡'}</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 130 }}>
        <View>
          <FlatList
            data={images}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(_, i) => String(i)}
            onMomentumScrollEnd={(e) => setSlide(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              <Image source={item} style={{ width, height: (width * 4) / 3, backgroundColor: c.s2 }} contentFit="cover" transition={250} />
            )}
          />
          {images.length > 1 && (
            <View style={s.dots}>
              {images.map((_, i) => (
                <View key={i} style={[s.dot, i === slide && s.dotOn]} />
              ))}
            </View>
          )}
        </View>

        <View style={{ padding: 16, paddingTop: 22, gap: 10 }}>
          {!!p.categories?.[0] && <Label>{`AKBW · ${p.categories[0].name}`}</Label>}
          <Text style={s.name}>{p.name}</Text>
          {!!p.rating && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Stars value={p.rating} size={13} />
              <Text style={{ color: c.mute, fontSize: 12 }}>{Number(p.rating).toFixed(1)}</Text>
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
            <Text style={s.price}>{formatPrice(price)}</Text>
            {p.discount > 0 && <Text style={s.old}>{formatPrice(p.price)}</Text>}
            {p.discount > 0 && <Text style={{ color: c.sale, fontSize: 14 }}>-{p.discount}%</Text>}
          </View>
          {/* Kim uchun / yoshi / premium */}
          {(!!genderLabel || ages.length > 0 || p.price_tier === 'PREMIUM') && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {!!genderLabel && (
                <Text style={s.tag}>
                  {t('Kim uchun')}: <Text style={{ color: c.text }}>{t(genderLabel)}</Text>
                </Text>
              )}
              {ages.length > 0 && (
                <Text style={s.tag}>
                  {t('Yoshi')}: <Text style={{ color: c.text }}>{ages.map((a) => t(AGE_LABEL[a])).join(' · ')}</Text>
                </Text>
              )}
              {p.price_tier === 'PREMIUM' && <Text style={[s.tag, s.tagPremium]}>✦ {t('Premium toifa')}</Text>}
            </View>
          )}
        </View>

        {!!p.brand && (
          <Pressable
            onPress={() => router.push({ pathname: '/brand/[slug]', params: { slug: p.brand!.slug } })}
            style={({ pressed }) => [s.brandBox, pressed && { opacity: 0.75 }]}>
            <BrandLogo name={p.brand.name} logo={p.brand.logo} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <Label size={9.5}>{t('Brend sahifasi')}</Label>
              <Text style={{ color: c.text, fontSize: 16 }} numberOfLines={1}>
                {p.brand.name}
              </Text>
              {/* Shaffoflik: kim sotayotgani */}
              <Text
                style={{
                  alignSelf: 'flex-start',
                  fontSize: 11,
                  fontWeight: '600',
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 999,
                  overflow: 'hidden',
                  color: p.brand.seller_type === 'PERSON' ? '#E2C79A' : '#C4B07A',
                  backgroundColor: p.brand.seller_type === 'PERSON' ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)',
                }}>
                {p.brand.seller_type === 'PERSON' ? t('Jismoniy shaxs') : '✓ ' + t('Rasmiy brend')}
              </Text>
            </View>
            <Text style={{ color: c.star, fontSize: 12 }}>{t('Hammasi') + ' →'}</Text>
          </Pressable>
        )}

        {needSize && (
          <View style={s.block}>
            <Label>{t("O'lcham")}</Label>
            <View style={s.wrap}>
              {sortSizes(p.sizes).map((x) => (
                <Chip
                  key={x.id}
                  label={heightAge(x.name) ? String(parseInt(x.name, 10)) : x.name}
                  sub={sizeAgeText(x.name)}
                  active={size === x.name}
                  disabled={availableFor(x.id, idOf(p.colors, color)) === 0}
                  onPress={() => setSize(x.name)}
                />
              ))}
            </View>
            {fits.length > 0 && (
              <View style={s.fitBox}>
                {!!forFit?.fit && (
                  <Text style={{ color: c.text, fontSize: 14, lineHeight: 20 }}>
                    {t("{name} uchun mos o'lcham — {size}.", {
                      name: forFit.m.is_self ? t('Men') : forFit.m.name,
                      size: heightAge(forFit.fit.size.name)?.cm ?? forFit.fit.size.name,
                    })}
                    <Text style={{ color: c.mute }}>
                      {forFit.m.height_cm && heightAge(forFit.fit.size.name) ? ' ' + t("Bo'yi {cm} sm.", { cm: forFit.m.height_cm }) : ''}
                      {forFit.fit.roomy ? ' ' + t('Biroz erkin.') : ''}
                    </Text>
                  </Text>
                )}
                <View style={[s.wrap, { gap: 6 }]}>
                  {fits.map(({ m }) => (
                    <Chip key={m.key} label={m.is_self ? t('Men') : m.name} active={forFit?.m.key === m.key} onPress={() => setForKey(m.key)} />
                  ))}
                  <Chip label={t('Boshqasi uchun')} active={!forFit} onPress={() => setForKey(null)} />
                </View>
              </View>
            )}
          </View>
        )}
        {left !== null && left > 0 && left <= 5 && (
          <View style={s.block}>
            <Text style={{ color: c.mute }}>{t('Faqat {count} dona qoldi', { count: left })}</Text>
          </View>
        )}
        {needColor && (
          <View style={s.block}>
            <Label>{t("Rang")}</Label>
            <View style={s.wrap}>
              {p.colors.map((x) => (
                <Chip
                  key={x.id}
                  label={x.name}
                  active={color === x.name}
                  disabled={availableFor(idOf(p.sizes, size), x.id) === 0}
                  onPress={() => setColor(x.name)}
                />
              ))}
            </View>
          </View>
        )}

        <View style={[s.block, { flexDirection: 'row', gap: 10 }]}>
          <Button
            title={t("Kiyib ko'rish")}
            variant="ghost"
            size="sm"
            style={{ flex: 1, height: DS.btn }}
            onPress={() => router.push({ pathname: '/tryon', params: { productId: String(p.id) } })}
          />
          <Button
            title={t("O'lchamni so'rash")}
            variant="ghost"
            size="sm"
            style={{ flex: 1, height: DS.btn }}
            onPress={() => router.navigate({ pathname: '/ai', params: { productId: String(p.id) } })}
          />
          <Button
            title={t('Savol berish')}
            variant="ghost"
            size="sm"
            style={{ flex: 1, height: DS.btn }}
            onPress={() => router.navigate({ pathname: '/ai', params: { productId: String(p.id), ask: String(Date.now()) } })}
          />
        </View>

        {!!p.description && (
          <View style={[s.block, s.descCard]}>
            <Label>{t("Tavsif")}</Label>
            <Text style={s.desc}>{p.description}</Text>
          </View>
        )}
        <Faq />
        <ReviewsBlock productId={p.id} />
      </ScrollView>

      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Button
          title={
            soldOut
              ? t('Tugagan')
              : forFit && !forFit.m.is_self && forFit.fit?.size.name === size
                ? `${t("Savatga qo'shish")} — ${t('{name} uchun', { name: forFit.m.name })}`
                : t("Savatga qo'shish")
          }
          onPress={onAdd}
          disabled={soldOut}
        />
      </View>
    </Screen>
  );
}


/** Saytdagi kabi "Savollar" bloki — bosilganda javob ochiladi. */
function Faq() {
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const lang = useLang((st) => st.lang);
  const FAQ = (SITE_TEXT[lang] ?? SITE_TEXT.uz).Faqs;
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View style={[s.block, { gap: 8 }]}>
      <Label>{t('Savollar')}</Label>
      {FAQ.map((f, i) => (
        <Pressable key={i} onPress={() => setOpen(open === i ? null : i)} style={s.faq}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <Text style={{ flex: 1, color: c.text, fontSize: 16 }}>{f.q}</Text>
            <Text style={{ color: c.mute, fontSize: 18 }}>{open === i ? '−' : '+'}</Text>
          </View>
          {open === i && <Text style={{ color: c.mute, fontSize: 14, lineHeight: 21, marginTop: 8 }}>{f.a}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    fitBox: { marginTop: 12, gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.line, backgroundColor: c.s1 },
    tag: {
      fontSize: 12,
      color: c.mute,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.line2,
      overflow: 'hidden',
    },
    tagPremium: { color: c.star, borderColor: 'rgba(230,197,138,0.45)' },
    brandBox: {
      marginHorizontal: 16,
      marginTop: 18,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.s1,
    },
    heart: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(14,13,11,0.55)', alignItems: 'center', justifyContent: 'center' },
    dots: { position: 'absolute', bottom: 14, alignSelf: 'center', flexDirection: 'row', gap: 6 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(239,232,219,0.45)' },
    dotOn: { backgroundColor: '#F8ECDC', width: 18 },
    name: { fontFamily: F.serif, fontSize: 28, color: c.text, lineHeight: 31 },
    price: { fontSize: 20, color: c.text },
    old: { fontSize: 14, color: c.mute2, textDecorationLine: 'line-through' },
    block: { marginHorizontal: 16, marginTop: 20, gap: 12 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    faq: { backgroundColor: c.s1, borderRadius: 18, borderWidth: 1, borderColor: c.line, padding: 16 },
    descCard: { backgroundColor: c.s1, borderRadius: 20, borderWidth: 1, borderColor: c.line, padding: 18 },
    desc: { fontSize: 16, lineHeight: 25, color: c.mute },
    bar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 16,
      paddingTop: 12,
      backgroundColor: c.bg,
      borderTopWidth: 1,
      borderTopColor: c.line,
    },
  });
