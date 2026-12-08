import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  disconnectTelegramRequest,
  getMessengerRequest,
  getNotificationsRequest,
  readNotificationsRequest,
  resetMessengerRequest,
} from '@/shared/config/api/factory/messenger.requests';
import { useFactoryAuthStore } from '@/features/auth/model/auth.store';

const errText = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data
    ?.message || 'Xatolik yuz berdi';

export const useMessenger = () => {
  const token = useFactoryAuthStore((s) => s.token);
  return useQuery({
    queryKey: ['factoryMessenger'],
    queryFn: getMessengerRequest,
    enabled: !!token,
    // faqat hali hech kim ulanmagan paytda (botga ulanishni kutish) 5 s da tekshiradi;
    // ulangach so'rov to'xtaydi, sahifaga qaytilganda bir marta yangilanadi
    refetchInterval: (q) => (q.state.data?.connected.length ? false : 5_000),
    refetchIntervalInBackground: false,
    staleTime: 30_000,
  });
};

export const useResetMessenger = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: resetMessengerRequest,
    onSuccess: (d) => {
      toast.success(d.message);
      void qc.invalidateQueries({ queryKey: ['factoryMessenger'] });
    },
    onError: (e) => toast.error(errText(e)),
  });
};

export const useDisconnectTelegram = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: disconnectTelegramRequest,
    onSuccess: () => {
      toast.success('Telegram uzildi');
      void qc.invalidateQueries({ queryKey: ['factoryMessenger'] });
      void qc.invalidateQueries({ queryKey: ['factoryMe'] });
    },
    onError: (e) => toast.error(errText(e)),
  });
};

export const useNotifications = () => {
  const token = useFactoryAuthStore((s) => s.token);
  return useQuery({
    queryKey: ['factoryNotifications'],
    queryFn: getNotificationsRequest,
    enabled: !!token,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    staleTime: 20_000,
  });
};

export const useReadNotifications = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids?: number[]) => readNotificationsRequest(ids),
    onSuccess: () =>
      void qc.invalidateQueries({ queryKey: ['factoryNotifications'] }),
  });
};
