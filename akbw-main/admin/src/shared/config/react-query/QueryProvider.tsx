'use client';

import { ReactNode, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const QueryProvider = ({ children }: { children: ReactNode }) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: 1,
            // 1 daqiqa ichida qayta kirilsa — keshdan, so'rovsiz.
            // Hamma so'rovni 5 daqiqada qayta yuklash (polling) olib tashlandi:
            // faqat hisoblagichlar (use-badges) davriy yangilanadi.
            staleTime: 1000 * 60,
            refetchOnReconnect: true,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

export default QueryProvider;
