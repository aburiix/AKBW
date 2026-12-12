import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BrandLogo } from '@/components/BrandLogo';
import { Chip, PageTitle, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { notifyError } from '@/lib/notify';
import { useLang, useT } from '@/lib/i18n';
import { F, useColors, useStyles, type Palette } from '@/lib/theme';
import type { BrandListItem, BrandSort } from '@/lib/types';
import { Loader } from '@/components/Loader';

const SORTS: { id: BrandSort; title: string }[] = [
  { id: 'popular', title: 'Ommabop' },
  { id: 'new', title: 'Yangi' },
  { id: 'az', title: 'A — Z' },
];

/** Barcha brendlar: qidiruv + saralash, ro'yxat (saytning telefon ko'rinishi bilan bir xil). */
export default function Brands() {
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const lang = useLang((st) => st.lang);
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<BrandSort>('popular');
  const [items, setItems] = useState<BrandListItem[] | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(id);
  }, [input]);

  useEffect(() => {
    let alive = true;
    api
      .brands(q, sort)
      .then((r) => alive && setItems(r.data ?? []))
      .catch((e) => {
        if (alive) setItems([]);
        notifyError(e);
      });
    return () => {
      alive = false;
    };
  }, [q, sort, lang]);

  return (
    <Screen>
      <FlatList
        data={items ?? []}
        keyExtractor={(b) => String(b.id)}
        contentContainerStyle={{ paddingBottom: 40, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 6 }}>
            <PageTitle kicker={t('AKBW · Hamkorlar')}>{t('Brendlar')}</PageTitle>
            <Text style={{ color: c.mute, paddingHorizontal: 16, marginTop: -10 }}>{t("AKBW'da sotayotgan brendlar va ularning kiyimlari")}</Text>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={t('Brend nomini qidiring')}
              placeholderTextColor={c.mute2}
              style={s.search}
              autoCorrect={false}
            />
            <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16 }}>
              {SORTS.map((x) => (
                <Chip key={x.id} label={t(x.title)} active={sort === x.id} onPress={() => setSort(x.id)} />
              ))}
            </View>
          </View>
        }
        renderItem={({ item: b }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/brand/[slug]', params: { slug: b.slug } })}
            style={({ pressed }) => [s.row, pressed && { opacity: 0.75 }]}>
            <BrandLogo name={b.name} logo={b.logo} size={52} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.name} numberOfLines={1}>
                {b.name}
              </Text>
              <Text style={{ color: c.mute2, fontSize: 12 }}>
                {t('{n} mahsulot', { n: b.products })}
                {b.rating != null ? `   ★ ${b.rating}` : ''}
              </Text>
            </View>
            <Text style={{ color: c.mute2, fontSize: 20 }}>›</Text>
          </Pressable>
        )}
        ListEmptyComponent={
          items === null ? (
            <Loader style={{ marginTop: 40 }} />
          ) : (
            <Text style={{ textAlign: 'center', color: c.mute, marginTop: 40 }}>{t('Brend topilmadi')}</Text>
          )
        }
      />
    </Screen>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    search: {
      marginHorizontal: 16,
      height: 48,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.s1,
      paddingHorizontal: 18,
      color: c.text,
      fontSize: 16,
    },
    row: {
      marginHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.s1,
    },
    name: { fontFamily: F.serif, fontSize: 17, color: c.text },
  });
