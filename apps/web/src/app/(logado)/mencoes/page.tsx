'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Botao, Carregando, Painel, Selo } from '@/componentes/ui';
import { requisitarApi } from '@/lib/api';
import { formatarData } from '@/lib/formato';
import type { Alerta, Mencao } from '@/lib/tipos';

const NIVEIS = {
  alta: { cor: 'verde', texto: 'Confiança alta' },
  media: { cor: 'amarelo', texto: 'Possível: confira' },
  baixa: { cor: 'azul', texto: 'Menção encontrada' },
} as const;

const PRIORIDADES = { critica: 'vermelho', alta: 'amarelo', normal: 'azul' } as const;

export default function Mencoes() {
  const cliente = useQueryClient();
  const mencoes = useQuery({
    queryKey: ['mencoes'],
    queryFn: () => requisitarApi<Mencao[]>('/mencoes'),
  });
  const alertas = useQuery({
    queryKey: ['alertas'],
    queryFn: () => requisitarApi<Alerta[]>('/alertas'),
  });
  const confirmar = useMutation({
    mutationFn: ({ id, confirmado }: { id: string; confirmado: boolean }) =>
      requisitarApi(`/mencoes/${id}/confirmar`, { method: 'POST', json: { confirmado } }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['mencoes'] }),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Painel titulo="Seu nome nos diários oficiais">
        <p className="mb-4 text-xs text-zinc-500">
          O Radar é uma ajuda e não substitui a sua conferência na publicação oficial. Sempre abra o
          link e confira o ato.
        </p>
        {mencoes.isLoading && <Carregando />}
        {mencoes.data?.length === 0 && (
          <p className="text-sm text-zinc-600">Nenhuma menção encontrada até agora.</p>
        )}
        <ul className="flex flex-col gap-4">
          {mencoes.data?.map((m) => (
            <li
              key={m.id}
              className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 text-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Selo cor={NIVEIS[m.nivel].cor}>{NIVEIS[m.nivel].texto}</Selo>
                <span className="font-medium">{m.ato.titulo}</span>
              </div>
              <p className="text-xs text-zinc-500">
                {m.ato.documento.fonteId.toUpperCase()} · {formatarData(m.ato.documento.dataEdicao)}
              </p>
              <blockquote className="whitespace-pre-line border-l-2 border-zinc-300 pl-3 text-zinc-700">
                {m.trecho}
              </blockquote>
              <div className="flex flex-wrap items-center gap-2">
                {m.ato.url && (
                  <a
                    href={m.ato.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-700 underline"
                  >
                    Ver publicação oficial
                  </a>
                )}
                {m.confirmadoUsuario === null ? (
                  <>
                    <Botao
                      className="px-3 py-1"
                      onClick={() => confirmar.mutate({ id: m.id, confirmado: true })}
                    >
                      Sou eu
                    </Botao>
                    <Botao
                      variante="secundario"
                      className="px-3 py-1"
                      onClick={() => confirmar.mutate({ id: m.id, confirmado: false })}
                    >
                      Não sou eu
                    </Botao>
                  </>
                ) : (
                  <span className="text-xs text-zinc-500">
                    {m.confirmadoUsuario ? 'Confirmado por você' : 'Descartado por você'}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Painel>

      <Painel titulo="Alertas recentes">
        {alertas.isLoading && <Carregando />}
        {alertas.data?.length === 0 && (
          <p className="text-sm text-zinc-600">Nenhum alerta ainda.</p>
        )}
        <ul className="flex flex-col gap-3">
          {alertas.data?.map((a) => (
            <li key={a.id} className="flex flex-col gap-1 border-b border-zinc-100 pb-3 text-sm">
              <div className="flex items-center gap-2">
                <Selo cor={PRIORIDADES[a.prioridade]}>{formatarData(a.criadoEm)}</Selo>
                <span className="font-medium">{a.titulo}</span>
              </div>
              <p className="whitespace-pre-line text-zinc-600">{a.mensagem}</p>
              <p className="text-xs text-zinc-400">
                {a.enviadoEm
                  ? `Enviado por ${a.canaisEntregues.join(', ') || 'nenhum canal configurado'}`
                  : 'Aguardando envio'}
              </p>
            </li>
          ))}
        </ul>
      </Painel>
    </div>
  );
}
