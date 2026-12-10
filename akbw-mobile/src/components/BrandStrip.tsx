import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BrandLogo } from '@/components/BrandLogo';
import { Button, SectionTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { useLang, useT } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import type { BrandListItem } from '@/lib/types';

/** Asosiy sahifa: brendlar qatori (eng ommabop 12 ta). Brend bo'lmasa ko'rinmaydi. */
export function BrandStrip() {
  const t = useT();
  const c = useColors();
  const lang = useLang((st) => st.lang);
  const [items, setItems] = useState<BrandListItem[]>([]);

  useEffect(() => {
    api
      .brands('', 'popular')
      .then((r) => setItems((r.data ?? []).slice(0, 12)))
      .catch(() => setItems([]));
  }, [lang]);

  if (!items.length) return null;
  return (
    <View style={{ marginTop: 44 }}>
      <SectionTitle
        kicker={t('AKBW · Hamkorlar')}
        right={<Button title={t('Barchasi')} variant="ghost" size="sm" onPress={() => router.push('/brands')} />}>
        {t('Brendlar')}
      </SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }}>
        {items.map((b) => (
          <Pressable
            key={b.id}
            onPress={() => router.push({ pathname: '/brand/[slug]', params: { slug: b.slug } })}
            style={({ pressed }) => [{ width: 76, alignItems: 'center', gap: 8 }, pressed && { opacity: 0.7 }]}>
            <BrandLogo name={b.name} logo={b.logo} size={68} />
            <Text numberOfLines={1} style={{ color: c.text, fontSize: 12, fontWeight: '600', textAlign: 'center' }}>
              {b.name}
            </Text>
            <Text style={{ color: c.mute2, fontSize: 10.5, marginTop: -5 }}>{t('{n} mahsulot', { n: b.products })}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
