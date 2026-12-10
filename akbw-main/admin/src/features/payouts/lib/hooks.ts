import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { extractError } from '@/shared/lib/extractError';
import {
  createPayoutRequest,
  deletePayoutRequest,
  getFactoryPayoutsRequest,
  getPayoutSummaryRequest,
} from '@/shared/config/api/factory/payout.requests';

export const usePayoutSummary = () =>
  useQuery({ queryKey: ['payoutSummary'], queryFn: getPayoutSummaryRequest });

export const useFactoryPayouts = (id: number | null) =>
  useQuery({
    queryKey: ['factoryPayouts', id],
    queryFn: () => getFactoryPayoutsRequest(id as number),
    enabled: !!id,
  });

const useRefresh = () => {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['payoutSummary'] });
    void qc.invalidateQueries({ queryKey: ['factoryPayouts'] });
  };
};

export const useCreatePayout = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: number;
      amount: number;
      note?: string;
      paid_at?: string;
    }) => createPayoutRequest(id, body),
    onSuccess: (d) => {
      toast.success(d.message);
      refresh();
    },
    onError: (e) => toast.error(extractError(e) || 'Tölovni saqlab bölmadi'),
  });
};

export const useDeletePayout = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (payoutId: number) => deletePayoutRequest(payoutId),
    onSuccess: (d) => {
      toast.success(d.message);
      refresh();
    },
    onError: (e) => toast.error(extractError(e) || 'Öçirib bölmadi'),
  });
};
