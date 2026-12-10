import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getFactoriesRequest,
  createFactoryRequest,
  updateFactoryRequest,
  deleteFactoryRequest,
  setFactoryStatusRequest,
  resendCredentialsRequest,
  setFactoryContractRequest,
} from '@/shared/config/api/factory/factory.requests';
import type {
  FactoryStatus,
  ICreateFactory,
  IssuedCredentials,
} from '@/shared/config/api/factory/factory.model';
import {
  getRegionsRequest,
  getCitiesRequest,
  getBranchesRequest,
} from '@/shared/config/api/bts/bts.requests';
import type { IGetBranchesRequest } from '@/shared/config/api/bts/bts.model';
import { toast } from 'sonner';
import { extractError } from '@/shared/lib/extractError';

export const useFactories = () => {
  return useQuery({
    queryKey: ['factories'],
    queryFn: getFactoriesRequest,
  });
};

export const useCreateFactory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (factory: ICreateFactory) => createFactoryRequest(factory),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['factories'] });
      toast.success('Zavod muvaffaqiyatli qo‘shildi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Zavod qo‘shishda xatolik yuz berdi');
    },
  });
};

export const useUpdateFactory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, factory }: { id: number; factory: ICreateFactory }) =>
      updateFactoryRequest(id, factory),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['factories'] });
      toast.success('Zavod muvaffaqiyatli yangilandi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Zavod yangilashda xatolik yuz berdi');
    },
  });
};

/**
 * Login-parol natijasi: SMS ketgan bo'lsa — xabar; ketmagan bo'lsa parol shu yerda BIR MARTA
 * ko'rsatiladi (bazada faqat hash) — admin brendga o'zi yetkazadi.
 */
function reportCredentials(c: IssuedCredentials, title: string) {
  if (c.sms_sent) {
    toast.success(
      `${title}. Login-parol ${c.phone} raqamiga SMS bilan yuborildi (login: ${c.login})`,
    );
    return;
  }
  window.alert(
    `${title}, lekin SMS yuborilmadi${c.sms_error ? ` (${c.sms_error})` : ''}.\n\n` +
      `Brendga özingiz yetkazing (${c.phone}):\nLogin: ${c.login}\nParol: ${c.password ?? '—'}\n\n` +
      'Parol faqat hozir körinadi. Keyin «Login-parolni SMS qiliş» bilan yangisini yuboriş mumkin.',
  );
}

export const useResendCredentials = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => resendCredentialsRequest(id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['factories'] });
      reportCredentials(data.credentials, 'Yangi parol yaratildi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Login-parolni yuborib bölmadi');
    },
  });
};

export const useSetFactoryContract = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      signed,
      number,
    }: {
      id: number;
      signed: boolean;
      number?: string;
    }) => setFactoryContractRequest(id, { signed, number }),
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ['factories'] });
      toast.success(
        vars.signed
          ? 'Şartnoma imzolandi — brend verifikatsiyadan ötdi, mahsulotlarini sotuvga çiqariş mumkin'
          : 'Şartnoma belgisi olib taşlandi',
      );
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Saqlab bölmadi');
    },
  });
};

const STATUS_TOAST: Record<FactoryStatus, string> = {
  ACTIVE: 'Brend faollashtirildi',
  REJECTED: 'Ariza rad etildi',
  BLOCKED: 'Brend bloklandi',
  PENDING: 'Brend kutish holatiga qaytarildi',
};

export const useSetFactoryStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
      reason,
    }: {
      id: number;
      status: FactoryStatus;
      reason?: string;
    }) => setFactoryStatusRequest(id, status, reason),
    onSuccess: (data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['factories'] });
      if (data.credentials)
        reportCredentials(data.credentials, 'Ariza tasdiqlandi');
      else toast.success(STATUS_TOAST[vars.status]);
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Holatni o‘zgartirib bo‘lmadi');
    },
  });
};

export const useDeleteFactory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteFactoryRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['factories'] });
      toast.success('Zavod muvaffaqiyatli o‘chirildi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Zavod o‘chirishda xatolik yuz berdi');
    },
  });
};
export const useBtsRegions = () => {
  return useQuery({
    queryKey: ['bts-regions'],
    queryFn: getRegionsRequest,
  });
};

export const useBtsCities = (regionCode: string) => {
  return useQuery({
    queryKey: ['bts-cities', regionCode],
    queryFn: () => getCitiesRequest(regionCode),
    enabled: !!regionCode,
  });
};

export const useGetBranches = (body: IGetBranchesRequest) => {
  return useQuery({
    queryKey: ['bts-branches', body],
    queryFn: () => getBranchesRequest(body),
    enabled: !!body.regionCode && !!body.cityCode,
  });
};
