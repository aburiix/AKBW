import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { API_URL } from '@/lib/api';

/**
 * Push-bildirishnomalar: telefon qulflangan yoki ilova yopiq bo'lsa ham keladi.
 * Turlar (Android kanallari ham şular): order — buyurtma holati, news — AKBW e'lonlari, match — «siz istagan kiyimlar».
 * Ovozlar keyin AKBW ovozlari bilan almaştiriladi (kanal va server PUSH_SOUND da fayl nomi).
 */

// Ilova oçiq turganda ham bildirishnoma körinadi va ovoz chalinadi
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CHANNELS: { id: 'order' | 'news' | 'match'; name: string }[] = [
  { id: 'order', name: 'Buyurtmalar' },
  { id: 'match', name: 'Siz uçun yangi kiyimlar' },
  { id: 'news', name: "AKBW e'lonlari" },
];

async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  await Promise.all(
    CHANNELS.map((ch) =>
      Notifications.setNotificationChannelAsync(ch.id, {
        name: ch.name,
        importance: AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 200, 120, 200],
        lightColor: '#C9A46A',
      }),
    ),
  );
}

const projectId = (): string | undefined =>
  (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
  (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId;

let lastToken: string | null = null;

/**
 * Ruxsat so'rab (ask=true bo'lsa) token oladi va serverga yozadi. Kirgan mijoz bo'lsa (authToken) — telefon unga bog'lanadi.
 * Xato bo'lsa jim o'tadi (simulator, ruxsat yo'q, loyiha ID si yo'q).
 */
export async function registerPush(authToken: string | null, lang: string, ask: boolean): Promise<'ok' | 'denied' | 'skip'> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'skip';
  try {
    await ensureChannels();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return 'denied';
    const pid = projectId();
    if (!pid) {
      console.warn('[push] Expo loyiha ID si (extra.eas.projectId) yöq — token olinmadi');
      return 'skip';
    }
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: pid })).data;
    lastToken = token;
    await fetch(`${API_URL}/push/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
      body: JSON.stringify({ token, platform: Platform.OS, lang: lang === 'ru' || lang === 'en' ? lang : 'uz' }),
    });
    return 'ok';
  } catch (e) {
    console.warn('[push] ro\'yxatga olinmadi', e);
    return 'skip';
  }
}

export const currentPushToken = () => lastToken;
