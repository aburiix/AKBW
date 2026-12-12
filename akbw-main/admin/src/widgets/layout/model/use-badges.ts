'use client';

import { useMemo } from 'react';
import { useOrders } from '@/features/orders/lib/hooks';
import { useQuery } from '@tanstack/react-query';
import { getChatCounts } from '@/shared/config/api/assistant/assistant.request';
import type { IOrder } from '@/shared/config/api/order/order.model';

const BADGE_POLL_MS = 2 * 60 * 1000;

/** Yon menyu va qo'ng'iroqcha uchun real hisoblagichlar */
export function useBadges() {
  // Yangi buyurtma/murojaat hisoblagichi — 2 daqiqada bir (faqat ochiq tabda)
  const { data: ordersData } = useOrders({ refetchInterval: BADGE_POLL_MS });
  // Chatlar: operator kutayotgan suhbatlar (30 s da bir)
  const { data: chatCounts } = useQuery({
    queryKey: ['admin-chat-counts'],
    queryFn: getChatCounts,
    refetchInterval: 30000,
  });

  return useMemo(() => {
    const orders: IOrder[] = ordersData?.data || [];
    const pendingOrders = orders
      .filter((o) => o.state === 'PENDING')
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

    return {
      orders: pendingOrders.length,
      support: chatCounts?.waiting ?? 0,
      pendingOrders,
    };
  }, [ordersData, chatCounts]);
}
