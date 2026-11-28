'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Carregando, Erro } from '@/componentes/ui';
import { requisitarApi, sessao } from '@/lib/api';

function Verificar() {
  const parametros = useSearchParams();
  const roteador = useRouter();
  const [erro, setErro] = useState<unknown>(null);
  const enviado = useRef(false);

  useEffect(() => {
    if (enviado.current) return;
    enviado.current = true;
    requisitarApi<{ token: string }>('/auth/verify', {
      method: 'POST',
      json: { token: parametros.get('token') },
    })
      .then(({ token }) => {
        sessao.salvar(token);
        roteador.replace(localStorage.getItem('radar:voltar') ?? '/quadro');
        localStorage.removeItem('radar:voltar');
      })
      .catch(setErro);
  }, [parametros, roteador]);

  return erro ? <Erro erro={erro} /> : <Carregando />;
}

export default function PaginaVerificar() {
  return (
    <main className="mx-auto w-full max-w-md px-6 py-16">
      <Suspense fallback={<Carregando />}>
        <Verificar />
      </Suspense>
    </main>
  );
}
