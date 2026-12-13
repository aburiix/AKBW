import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { registerPush } from '@/lib/push';

/** Bildirishnoma bosilganda — kerakli sahifa (/product/12, /orders, /notifications) */
function openFrom(resp: Notifications.NotificationResponse | null | undefined) {
  const url = resp?.notification.request.content.data?.url;
  if (typeof url === 'string' && url.startsWith('/') && url !== '/') router.push(url as never);
}

/**
 * Push sozlaş (ildiz layout'da bir marta):
 * — ruxsat berilgan bo'lsa — token jim yangilanadi (so'raş — PushPrompt orqali, mazmunli paytda);
 * — mijoz kirsa / çiqsa yoki til özgarsa — token serverda qayta bog'lanadi;
 * — bosilgan bildirishnoma tegişli sahifani oçadi (ilova yopiq bo'lsa ham).
 */
export function PushSetup() {
  const token = useAuth((s) => s.token);
  const lang = useLang((s) => s.lang);
  // ruxsat bu yerda SO'RALMAYDI (faqat allaqaçon berilgan bo'lsa — jim yangilanadi);
  // so'raş — mazmunli paytda: askPush('order' | 'family') → PushPrompt
  useEffect(() => {
    void registerPush(token, lang, false);
  }, [token, lang]);

  useEffect(() => {
    Notifications.getLastNotificationResponseAsync()
      .then((r) => {
        if (r) {
          openFrom(r);
          Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
        }
      })
      .catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(openFrom);
    return () => sub.remove();
  }, []);

  return null;
}
