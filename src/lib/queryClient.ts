import { QueryClient } from '@tanstack/react-query';

// Único cliente do react-query do painel. Mora fora do App.tsx para o
// interceptor do axios (services/api.ts) avisá-lo a cada gravação — ver
// lib/gravouAtualiza.ts.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});
