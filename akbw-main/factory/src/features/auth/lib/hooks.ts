import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  registerFactoryRequest,
  loginFactoryRequest,
  getMeFactoryRequest,
  updateProfileRequest,
  changePasswordRequest,
  getBtsRegionsRequest,
  getBtsCitiesRequest,
  getBtsBranchesRequest,
  type FactoryProfile,
  type FactoryStats,
  type FactoryLimits,
  type FactoryVerification,
  changeLoginRequest,
  requestContractRequest,
} from '@/shared/config/api/factory/factoryAuth.requests';
import { useFactoryAuthStore } from '../model/auth.store';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

// Ro'yxatdan o'tish = ariza: hisob admin tasdiqlaguncha faol emas, token berilmaydi.
// Forma muvaffaqiyatdan keyin "Ariza qabul qilindi" ekranini ko'rsatadi.
export const useRegisterFactory = () => {
  return useMutation({
    mutationFn: registerFactoryRequest,
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Xatolik yuz berdi');
    },
  });
};

export const useLoginFactory = () => {
  const setAuth = useFactoryAuthStore((state) => state.setAuth);
  const router = useRouter();

  return useMutation({
    mutationFn: loginFactoryRequest,
    onSuccess: (data) => {
      if (data.ok) {
        setAuth(data.token, data.factory);
        toast.success(data.message || 'Xush kelibsiz!');
        router.push('/uz/dashboard');
      }
    },
    // Xato matni (ariza kutilmoqda / rad etilgan / bloklangan) formada ko'rsatiladi
  });
};

export const useGetMeFactory = () => {
  const token = useFactoryAuthStore((state) => state.token);
  return useQuery<{
    ok: boolean;
    factory: FactoryProfile;
    profile_missing?: string[];
    verification?: FactoryVerification;
    stats?: FactoryStats;
    limits?: FactoryLimits;
  }>({
    queryKey: ['factoryMe'],
    queryFn: getMeFactoryRequest,
    enabled: !!token,
  });
};

type MeData = {
  ok: boolean;
  factory: FactoryProfile;
  profile_missing?: string[];
  verification?: FactoryVerification;
  stats?: FactoryStats;
  limits?: FactoryLimits;
};
const errText = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data
    ?.message || 'Xatolik yuz berdi';

export const useUpdateProfile = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateProfileRequest,
    onSuccess: (d) => {
      toast.success(d.message);
      qc.setQueryData<MeData>(['factoryMe'], (old) => ({
        ...old,
        ok: true,
        factory: d.factory,
        profile_missing: d.profile_missing,
        limits: d.limits,
      }));
    },
    onError: (e) => toast.error(errText(e)),
  });
};

export const useChangePassword = () => {
  const setAuth = useFactoryAuthStore((s) => s.setAuth);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: changePasswordRequest,
    onSuccess: (d) => {
      // eski token bekor bo'ldi — shu qurilmada yangisi bilan davom etamiz
      setAuth(d.token, useFactoryAuthStore.getState().factory);
      toast.success(d.message);
      qc.invalidateQueries({ queryKey: ['factoryMe'] });
    },
    onError: (e) => toast.error(errText(e)),
  });
};

export const useChangeLogin = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: changeLoginRequest,
    onSuccess: (d) => {
      toast.success(d.message);
      qc.setQueryData<MeData>(['factoryMe'], (old) => ({
        ...old,
        ok: true,
        factory: d.factory,
        limits: d.limits,
      }));
      const st = useFactoryAuthStore.getState();
      if (st.token && st.factory)
        st.setAuth(st.token, { ...st.factory, login: d.factory.login });
    },
    onError: (e) => toast.error(errText(e)),
  });
};

const day = 24 * 60 * 60_000;
export const useBtsRegions = () =>
  useQuery({
    queryKey: ['bts-regions'],
    queryFn: getBtsRegionsRequest,
    staleTime: day,
  });
export const useBtsCities = (region: string) =>
  useQuery({
    queryKey: ['bts-cities', region],
    queryFn: () => getBtsCitiesRequest(region),
    enabled: !!region,
    staleTime: day,
  });
export const useBtsBranches = (region: string, city: string) =>
  useQuery({
    queryKey: ['bts-branches', region, city],
    queryFn: () => getBtsBranchesRequest(region, city),
    enabled: !!region && !!city,
    staleTime: day,
  });

/** Verifikatsiya: AKBW dan Didox orqali şartnoma söraş */
export const useRequestContract = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: requestContractRequest,
    onSuccess: (d) => {
      toast.success(d.message);
      qc.invalidateQueries({ queryKey: ['factoryMe'] });
    },
    onError: (e) => toast.error(errText(e)),
  });
};
