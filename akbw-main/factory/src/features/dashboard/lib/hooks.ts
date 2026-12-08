import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getFactoryStatsRequest, type Period } from '../api/dashboard.requests';

export const useGetFactoryStats = (days: Period = 30) => {
  return useQuery({
    queryKey: ['factoryStats', days],
    queryFn: () => getFactoryStatsRequest(days),
    // yangi buyurtma kelsa — daqiqada bir yangilanadi (qo'ng'iroqcha esa 30 s da)
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    // davr almashganda eski raqamlar ko'rinib turadi, sakramaydi
    placeholderData: keepPreviousData,
  });
};
