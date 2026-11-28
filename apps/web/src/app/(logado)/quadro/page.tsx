'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLUNAS, NOMES_COLUNAS, type Coluna } from '@radar/shared';
import Link from 'next/link';
import { useState } from 'react';
import { DetalheCartao } from '@/componentes/quadro/detalhe-cartao';
import { Botao, Carregando, Erro, Selo } from '@/componentes/ui';
import { requisitarApi } from '@/lib/api';
import { reais } from '@/lib/formato';
import type { Cartao } from '@/lib/tipos';

interface Estatisticas {
  gastoInscricoesAno: number;
  taxaAprovacao: number | null;
}

export default function Quadro() {
  const cliente = useQueryClient();
  const quadro = useQuery({
    queryKey: ['quadro'],
    queryFn: () => requisitarApi<Record<Coluna, Cartao[]>>('/quadro'),
  });
  const estatisticas = useQuery({
    queryKey: ['estatisticas'],
    queryFn: () => requisitarApi<Estatisticas>('/quadro/estatisticas'),
  });
  // Alertas levam a /quadro?cartao=<id> para abrir o cartão direto.
  const [aberto, setAberto] = useState<string | null>(() =>
    typeof window === 'undefined'
      ? null
      : new URLSearchParams(window.location.search).get('cartao'),
  );
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [novo, setNovo] = useState('');

  const mover = useMutation({
    mutationFn: ({ id, coluna }: { id: string; coluna: Coluna }) =>
      requisitarApi(`/quadro/cartoes/${id}`, {
        method: 'PATCH',
        json: { coluna, ...(coluna === 'arquivo' ? { motivoArquivo: 'desistiu' } : {}) },
      }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['quadro'] }),
  });
  const criar = useMutation({
    mutationFn: () =>
      requisitarApi('/quadro/cartoes', {
        method: 'POST',
        json: { titulo: novo, coluna: 'previsao' },
      }),
    onSuccess: () => {
      setNovo('');
      cliente.invalidateQueries({ queryKey: ['quadro'] });
    },
  });

  if (quadro.isLoading) return <Carregando />;
  if (quadro.isError) return <Erro erro={quadro.error} />;
  const cartoes = Object.values(quadro.data!).flat();
  const cartaoAberto = cartoes.find((c) => c.id === aberto);
  const vazio = cartoes.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Meu quadro</h1>
        <div className="flex gap-4 text-sm text-zinc-600">
          <span>
            Gasto com inscrições no ano:{' '}
            <strong>{reais(estatisticas.data?.gastoInscricoesAno ?? 0)}</strong>
          </span>
          {estatisticas.data?.taxaAprovacao != null && (
            <span>
              Aprovação: <strong>{Math.round(estatisticas.data.taxaAprovacao * 100)}%</strong>
            </span>
          )}
        </div>
      </div>

      {vazio && (
        <p className="rounded-lg bg-white p-4 text-sm text-zinc-600">
          Seu quadro está vazio. Veja os{' '}
          <Link href="/feed" className="text-emerald-700 underline">
            concursos compatíveis
          </Link>
          , crie um cartão abaixo ou{' '}
          <Link href="/importar" className="text-emerald-700 underline">
            importe do Trello
          </Link>
          .
        </p>
      )}

      <div className="flex gap-3 overflow-x-auto pb-4">
        {COLUNAS.map((coluna) => (
          <section
            key={coluna}
            className="flex w-72 shrink-0 flex-col gap-2 rounded-xl bg-zinc-100 p-3"
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => arrastando && mover.mutate({ id: arrastando, coluna })}
          >
            <h2 className="flex justify-between text-sm font-semibold text-zinc-700">
              {NOMES_COLUNAS[coluna]}
              <span className="text-zinc-400">{quadro.data![coluna].length}</span>
            </h2>
            {quadro.data![coluna].map((cartao) => (
              <button
                key={cartao.id}
                draggable
                onDragStart={() => setArrastando(cartao.id)}
                onDragEnd={() => setArrastando(null)}
                onClick={() => setAberto(cartao.id)}
                className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-white p-3 text-left text-sm shadow-sm hover:border-emerald-400"
              >
                <span className="font-medium">{cartao.tituloCartao}</span>
                {(cartao.selos.length > 0 || cartao.sugestao) && (
                  <span className="flex flex-wrap gap-1">
                    {cartao.sugestao && <Selo cor="amarelo">Confirmação pendente</Selo>}
                    {cartao.selos.map((s) => (
                      <Selo key={s.texto} cor={s.cor}>
                        {s.texto}
                      </Selo>
                    ))}
                  </span>
                )}
              </button>
            ))}
            {coluna === 'previsao' && (
              <form
                className="flex gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (novo.trim().length >= 3) criar.mutate();
                }}
              >
                <input
                  value={novo}
                  onChange={(e) => setNovo(e.target.value)}
                  placeholder="Órgão - Cargo - Salário"
                  className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-2 py-1 text-sm"
                />
                <Botao className="px-2 py-1">+</Botao>
              </form>
            )}
          </section>
        ))}
      </div>
      {cartaoAberto && (
        <DetalheCartao
          key={cartaoAberto.id}
          cartao={cartaoAberto}
          aoFechar={() => setAberto(null)}
        />
      )}
    </div>
  );
}
