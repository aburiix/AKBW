import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userRequest } from '@/shared/config/api/user/user.request';
import type {
  IFamilyMember,
  IFamilyMemberInput,
} from '@/shared/config/api/user/user.model';
import { useUserStore } from '@/shared/store/user.store';
import { onError } from '@/shared/config/api/isAxiosError';
import { useTranslations } from 'next-intl';
import { useUser } from '@/features/user/lib/hooks';
import { useMemo } from 'react';
import { selfMember, type Member } from './view';

/** «Oilam» ro'yxati (faqat kirgan mijozga) */
export const useFamily = () => {
  const token = useUserStore((s) => s.token);
  return useQuery({
    queryKey: ['family'],
    queryFn: () => userRequest.getFamily(),
    enabled: !!token,
    staleTime: 60_000,
  });
};

/**
 * Tavsiya va filtr uchun a'zolar: «Men» (profil jinsi/tug'ilgan sanasi + o'z o'lchamlari) birinchi, keyin oila.
 * «Men» profilda jins bo'lmasa chiqmaydi.
 */
export const useMembers = () => {
  const { data: user } = useUser();
  const { data: fam, isLoading } = useFamily();
  return useMemo(() => {
    const rows: IFamilyMember[] = fam?.data ?? [];
    const self = selfMember(
      user?.data,
      rows.find((r) => r.is_self),
    );
    const others: Member[] = rows
      .filter((r) => !r.is_self)
      .map((r) => ({ ...r, key: String(r.id) }));
    return {
      self,
      others,
      all: self ? [self, ...others] : others,
      budget: user?.data?.budget_tiers ?? [],
      userName: user?.data?.name ?? '',
      loading: isLoading,
    };
  }, [user, fam, isLoading]);
};

export const useSaveMember = () => {
  const qc = useQueryClient();
  const t = useTranslations('Common');
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: IFamilyMemberInput }) =>
      id ? userRequest.updateMember(id, data) : userRequest.createMember(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['family'] }),
    onError: (err) => onError(err, t('error')),
  });
};

export const useDeleteMember = () => {
  const qc = useQueryClient();
  const t = useTranslations('Common');
  return useMutation({
    mutationFn: (id: number) => userRequest.deleteMember(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['family'] }),
    onError: (err) => onError(err, t('error')),
  });
};
