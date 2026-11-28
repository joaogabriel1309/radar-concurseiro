'use client';

import { useRouter } from 'next/navigation';
import { use, useEffect, useRef, useState } from 'react';
import { Carregando, Erro } from '@/componentes/ui';
import { requisitarApi } from '@/lib/api';

/** Destino do botão "Acompanhar no meu quadro" das páginas públicas (F8). */
export default function Acompanhar({ params }: PageProps<'/acompanhar/[id]'>) {
  const { id } = use(params);
  const roteador = useRouter();
  const [erro, setErro] = useState<unknown>(null);
  const feito = useRef(false);

  useEffect(() => {
    if (feito.current) return;
    feito.current = true;
    requisitarApi<{ id: string }>('/quadro/cartoes', { method: 'POST', json: { concursoId: id } })
      .then((cartao) => roteador.replace(`/quadro?cartao=${cartao.id}`))
      .catch(setErro);
  }, [id, roteador]);

  return erro ? <Erro erro={erro} /> : <Carregando />;
}
