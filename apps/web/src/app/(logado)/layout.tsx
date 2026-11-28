import { Suspense } from 'react';
import { AreaLogada } from '@/componentes/area-logada';
import { Carregando } from '@/componentes/ui';

/** Páginas do usuário: só existem no navegador (sessão no localStorage). */
export default function LayoutLogado({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={<Carregando />}>
      <AreaLogada>{children}</AreaLogada>
    </Suspense>
  );
}
