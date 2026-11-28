'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

const UM_MINUTO = 60_000;

/** Provedores globais do lado do cliente (React Query etc.). */
export function Provedores({ children }: { children: ReactNode }) {
  const [clienteQuery] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: UM_MINUTO } } }),
  );
  return <QueryClientProvider client={clienteQuery}>{children}</QueryClientProvider>;
}
