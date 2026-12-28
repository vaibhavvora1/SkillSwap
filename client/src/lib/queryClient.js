import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15 * 1000,
      gcTime: 60 * 1000, // Keep personal data in memory briefly
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error?.status && [400, 401, 403, 404].includes(error.status)) return false;
        return failureCount < 1;
      },
    },
  },
});
