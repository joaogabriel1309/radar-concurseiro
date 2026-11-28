'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { diasAte, ESCOLARIDADES, ESFERAS, UFS } from '@radar/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Botao, Carregando, Erro, Painel, Selecao, Selo } from '@/componentes/ui';
import { requisitarApi } from '@/lib/api';
import {
  ESCOLARIDADES_NOMES,
  ESFERAS_NOMES,
  formatarData,
  reais,
  STATUS_NOMES,
} from '@/lib/formato';
import type { Concurso } from '@/lib/tipos';

const todas = (lista: readonly string[], nomes?: Record<string, string>) => ({
  '': 'Todas',
  ...Object.fromEntries(lista.map((v) => [v, nomes?.[v] ?? v])),
});

export default function Feed() {
  const cliente = useQueryClient();
  const [filtros, setFiltros] = useState({ uf: '', esfera: '', escolaridade: '', status: '' });
  const consulta = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v));
  const feed = useQuery({
    queryKey: ['feed', filtros],
    queryFn: () => requisitarApi<{ total: number; itens: Concurso[] }>(`/feed?${consulta}`),
  });
  const atualizar = () => cliente.invalidateQueries({ queryKey: ['feed'] });
  const acompanhar = useMutation({
    mutationFn: (dados: { concursoId: string; cargoId?: string }) =>
      requisitarApi('/quadro/cartoes', { method: 'POST', json: dados }),
    onSuccess: () => {
      atualizar();
      cliente.invalidateQueries({ queryKey: ['quadro'] });
    },
  });
  const ignorar = useMutation({
    mutationFn: (id: string) => requisitarApi(`/feed/${id}/ignorar`, { method: 'POST' }),
    onSuccess: atualizar,
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Concursos para você</h1>
          <p className="text-sm text-zinc-600">
            Filtrados pelo seu{' '}
            <Link href="/perfil" className="underline">
              perfil de interesse
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Selecao
            rotulo="UF"
            value={filtros.uf}
            opcoes={todas(UFS)}
            onChange={(e) => setFiltros({ ...filtros, uf: e.target.value })}
          />
          <Selecao
            rotulo="Esfera"
            value={filtros.esfera}
            opcoes={todas(ESFERAS, ESFERAS_NOMES)}
            onChange={(e) => setFiltros({ ...filtros, esfera: e.target.value })}
          />
          <Selecao
            rotulo="Escolaridade"
            value={filtros.escolaridade}
            opcoes={todas(ESCOLARIDADES, ESCOLARIDADES_NOMES)}
            onChange={(e) => setFiltros({ ...filtros, escolaridade: e.target.value })}
          />
          <Selecao
            rotulo="Situação"
            value={filtros.status}
            opcoes={{
              '': 'Abertos e previstos',
              aberto: 'Inscrições abertas',
              previsto: 'Previstos',
            }}
            onChange={(e) => setFiltros({ ...filtros, status: e.target.value })}
          />
        </div>
      </div>

      {feed.isLoading && <Carregando />}
      {feed.isError && <Erro erro={feed.error} />}
      {feed.data?.itens.length === 0 && (
        <p className="text-sm text-zinc-600">
          Nenhum concurso novo para o seu perfil por enquanto.
        </p>
      )}

      {feed.data?.itens.map((c) => {
        const dias = c.inscricaoFim ? diasAte(new Date(c.inscricaoFim)) : null;
        return (
          <Painel key={c.id}>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/concursos/${c.uf.toLowerCase()}/${c.slug}`}
                  className="text-lg font-semibold hover:underline"
                >
                  {c.orgao}
                </Link>
                <Selo cor={c.status === 'aberto' ? 'verde' : 'azul'}>{STATUS_NOMES[c.status]}</Selo>
                {dias !== null && dias <= 7 && (
                  <Selo cor="amarelo">Inscrições fecham em {dias} dia(s)</Selo>
                )}
              </div>
              <p className="text-sm text-zinc-600">
                {[c.municipio, c.uf, ESFERAS_NOMES[c.esfera], c.banca && `Banca: ${c.banca}`]
                  .filter(Boolean)
                  .join(' · ')}
                {c.inscricaoFim &&
                  ` · Inscrições ${c.inscricaoInicio ? `de ${formatarData(c.inscricaoInicio)} ` : ''}até ${formatarData(c.inscricaoFim)}`}
              </p>
              <ul className="flex flex-col gap-1 text-sm">
                {c.cargos.map((cargo) => (
                  <li
                    key={cargo.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2"
                  >
                    <span>
                      {cargo.nome} · {reais(cargo.salario)} · {cargo.vagas ?? 'CR'} vaga(s)
                      {cargo.escolaridade && ` · ${ESCOLARIDADES_NOMES[cargo.escolaridade]}`}
                    </span>
                    <Botao
                      className="px-3 py-1"
                      onClick={() => acompanhar.mutate({ concursoId: c.id, cargoId: cargo.id })}
                    >
                      Acompanhar
                    </Botao>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                {c.cargos.length === 0 && (
                  <Botao onClick={() => acompanhar.mutate({ concursoId: c.id })}>Acompanhar</Botao>
                )}
                {c.urlEdital && (
                  <a
                    href={c.urlEdital}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-zinc-300 px-4 py-2 text-sm"
                  >
                    Ver edital
                  </a>
                )}
                <Botao variante="secundario" onClick={() => ignorar.mutate(c.id)}>
                  Ignorar
                </Botao>
              </div>
            </div>
          </Painel>
        );
      })}
    </div>
  );
}
