import { Image } from 'expo-image';
import { Text, View } from 'react-native';
import { httpsUrl } from '@/lib/api';
import { F, useColors } from '@/lib/theme';

/** Brend logotipi: tillarang halqa ichida rasm yoki bosh harf (saytdagi BrandLogo bilan bir xil). */
export function BrandLogo({ name, logo, size = 52 }: { name: string; logo?: string | null; size?: number }) {
  const c = useColors();
  const ring = Math.max(2, Math.round(size / 26));
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        padding: ring,
        backgroundImage: 'conic-gradient(from 210deg, #E6C58A, #8A6243, #E6C58A, #5b3d27, #E6C58A)',
        backgroundColor: c.star,
      }}>
      <View
        style={{
          flex: 1,
          borderRadius: size / 2,
          overflow: 'hidden',
          backgroundColor: '#24180f',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {logo ? (
          <Image source={httpsUrl(logo)} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        ) : (
          <Text style={{ fontFamily: F.serif, fontSize: size * 0.38, color: '#EFE8DB' }}>{name.trim().charAt(0).toUpperCase()}</Text>
        )}
      </View>
    </View>
  );
}
