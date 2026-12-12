import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { finalPrice, formatPrice } from '@/lib/format';
import { label, useStyles, type Palette } from '@/lib/theme';
import type { Product } from '@/lib/types';
import { useT } from '@/lib/i18n';

/** Saytdagi mahsulot kartasi: 3:4 rasm, sale yorlig'i, kategoriya yorlig'i, nom, narx. */
export function ProductCard({ product, width }: { product: Product; width: number }) {
  const s = useStyles(mk);
  const t = useT();
  const price = finalPrice(product.price, product.discount);
  const cat = product.categories?.[0]?.name;
  return (
    // Kenglik tashqi View'da: Link asChild Pressable'ning style funksiyasini yo'qotadi —
    // shunda uzun nom kartani kengaytirib, yonidagisini ekrandan surib chiqarardi
    <View style={{ width }}>
      <Link href={{ pathname: '/product/[id]', params: { id: String(product.id) } }} asChild>
        <Pressable style={({ pressed }) => [{ width, gap: 10 }, pressed && { opacity: 0.8 }]}>
          <View style={[s.imgWrap, { width, height: (width * 4) / 3 }]}>
            <Image source={product.product_images?.[0]} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
            {/* Kartada faqat Premium belgisi; chegirma — uning ostida */}
            <View style={s.badges}>
              {product.price_tier === 'PREMIUM' && (
                <View style={s.premium}>
                  <Text style={s.premiumText}>{t('Premium')}</Text>
                </View>
              )}
              {product.discount > 0 && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>-{product.discount}%</Text>
                </View>
              )}
            </View>
          </View>
          <View style={{ gap: 4, paddingHorizontal: 2 }}>
            {!!cat && <Text style={s.cat}>{cat}</Text>}
            <Text style={s.name} numberOfLines={1}>
              {product.name}
            </Text>
            {!!product.brand && (
              <Text style={s.brand} numberOfLines={1}>
                {product.brand.name}
                {product.brand.seller_type === 'PERSON' ? ` · ${t('Jismoniy shaxs')}` : ' ✓'}
              </Text>
            )}
            <View style={s.row}>
              <Text style={s.price}>{formatPrice(price)}</Text>
              {product.discount > 0 && <Text style={s.old}>{formatPrice(product.price)}</Text>}
            </View>
          </View>
        </Pressable>
      </Link>
    </View>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    imgWrap: { borderRadius: 16, overflow: 'hidden', backgroundColor: c.s2 },
    badges: {
      position: 'absolute',
      top: 10,
      left: 10,
      gap: 4,
      alignItems: 'flex-start',
    },
    badge: {
      height: 24,
      paddingHorizontal: 10,
      borderRadius: 999,
      backgroundColor: c.sale,
      justifyContent: 'center',
    },
    premium: {
      height: 22,
      paddingHorizontal: 9,
      borderRadius: 999,
      backgroundColor: 'rgba(14,13,11,0.6)',
      borderWidth: 1,
      borderColor: 'rgba(230,197,138,0.5)',
      justifyContent: 'center',
    },
    premiumText: { ...label(8.5), color: '#E6C58A' },
    badgeText: { color: '#0E0D0B', fontSize: 11, fontWeight: '600' },
    cat: { ...label(9.5), color: c.mute2 },
    name: { fontSize: 14, color: c.text },
    brand: { fontSize: 11, color: c.star, marginTop: -2 },
    row: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 6,
      flexWrap: 'wrap',
    },
    price: { fontSize: 14, color: c.mute },
    old: { fontSize: 12, color: c.mute2, textDecorationLine: 'line-through' },
  });
