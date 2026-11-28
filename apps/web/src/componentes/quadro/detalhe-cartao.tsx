'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLUNAS, MOTIVOS_ARQUIVO, NOMES_COLUNAS, NOMES_EVENTOS } from '@radar/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Botao, Campo, Carregando, Erro, Selecao, Selo } from '@/componentes/ui';
import { requisitarApi } from '@/lib/api';
import { formatarData, reais } from '@/lib/formato';
import type { Cartao, ItemLinhaDoTempo } from '@/lib/tipos';

const MOTIVOS: Record<string, string> = {
  reprovado: 'Reprovado',
  desistiu: 'Desisti',
  nao_inscrito: 'Não me inscrevi',
  expirado: 'Concurso expirado',
  cancelado: 'Concurso cancelado',
  concluido: 'Tomei posse (concluído)',
};

function descreverItem(item: ItemLinhaDoTempo) {
  if (item.evento)
    return {
      titulo: NOMES_EVENTOS[item.evento.tipo],
      texto: item.evento.resumo,
      url: item.evento.url,
      cor: 'azul' as const,
    };
  if (item.mencao)
    return {
      titulo: `Seu nome foi encontrado (confiança ${item.mencao.nivel})`,
      texto: item.mencao.trecho,
      url: item.mencao.ato.url,
      cor: 'verde' as const,
    };
  const m = item.mudanca!;
  return {
    titulo: `${m.de ? `${NOMES_COLUNAS[m.de]} → ` : ''}${NOMES_COLUNAS[m.para]}`,
    texto: [m.origem === 'automatico' ? 'Movido automaticamente' : 'Movido por você', m.observacao]
      .filter(Boolean)
      .join(' · '),
    url: null,
    cor: 'amarelo' as const,
  };
}

export function DetalheCartao({ cartao, aoFechar }: { cartao: Cartao; aoFechar: () => void }) {
  const cliente = useQueryClient();
  const historico = useQuery({
    queryKey: ['historico', cartao.id],
    queryFn: () =>
      requisitarApi<{ linha: ItemLinhaDoTempo[] }>(`/quadro/cartoes/${cartao.id}/historico`),
  });
  const [campos, setCampos] = useState({
    numeroInscricao: cartao.numeroInscricao ?? '',
    taxaPaga: cartao.taxaPaga ?? '',
    nota: cartao.nota ?? '',
    classificacao: cartao.classificacao?.toString() ?? '',
    prazoPosseAte: cartao.prazoPosseAte?.slice(0, 10) ?? '',
    observacoes: cartao.observacoes ?? '',
  });
  const [motivo, setMotivo] = useState<string>(cartao.motivoArquivo ?? 'reprovado');

  const atualizar = useMutation({
    mutationFn: (dados: Record<string, unknown>) =>
      requisitarApi(`/quadro/cartoes/${cartao.id}`, { method: 'PATCH', json: dados }),
    onSuccess: () => {
      cliente.invalidateQueries({ queryKey: ['quadro'] });
      cliente.invalidateQueries({ queryKey: ['historico', cartao.id] });
    },
  });
  const remover = useMutation({
    mutationFn: () => requisitarApi(`/quadro/cartoes/${cartao.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      cliente.invalidateQueries({ queryKey: ['quadro'] });
      aoFechar();
    },
  });

  const numero = (v: string) => (v === '' ? null : Number(v));
  const c = cartao.concurso;

  return (
    <div className="fixed inset-0 z-20 flex justify-end bg-black/30" onClick={aoFechar}>
      <aside
        className="flex h-full w-full max-w-lg flex-col gap-5 overflow-y-auto bg-white p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">{cartao.tituloCartao}</h2>
          <button onClick={aoFechar} className="text-zinc-500" aria-label="Fechar">
            ✕
          </button>
        </div>

        {cartao.selos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {cartao.selos.map((s) => (
              <Selo key={s.texto} cor={s.cor}>
                {s.texto}
              </Selo>
            ))}
          </div>
        )}

        {cartao.sugestao && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
            <p className="mb-3">{cartao.sugestao.texto}</p>
            <div className="flex gap-2">
              <Botao onClick={() => atualizar.mutate({ aceitarSugestao: true })}>
                Sim, mover para {NOMES_COLUNAS[cartao.sugestao.para]}
              </Botao>
              <Botao
                variante="secundario"
                onClick={() => atualizar.mutate({ aceitarSugestao: false })}
              >
                Não
              </Botao>
            </div>
          </div>
        )}

        {c && (
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-zinc-500">Inscrições</dt>
            <dd>{c.inscricaoFim ? `até ${formatarData(c.inscricaoFim)}` : '—'}</dd>
            <dt className="text-zinc-500">Prova</dt>
            <dd>{c.dataProva ? formatarData(c.dataProva) : '—'}</dd>
            <dt className="text-zinc-500">Banca</dt>
            <dd>{c.banca ?? '—'}</dd>
            <dt className="text-zinc-500">Validade</dt>
            <dd>{c.validadeAte ? `até ${formatarData(c.validadeAte)}` : '—'}</dd>
            <dd className="col-span-2 flex gap-4">
              <Link
                className="text-emerald-700 underline"
                href={`/concursos/${c.uf.toLowerCase()}/${c.slug}`}
              >
                Página do concurso
              </Link>
              {c.urlEdital && (
                <a
                  className="text-emerald-700 underline"
                  href={c.urlEdital}
                  target="_blank"
                  rel="noreferrer"
                >
                  Edital
                </a>
              )}
            </dd>
          </dl>
        )}

        <div className="flex flex-wrap items-end gap-2">
          <Selecao
            rotulo="Coluna"
            value={cartao.coluna}
            opcoes={Object.fromEntries(COLUNAS.map((col) => [col, NOMES_COLUNAS[col]]))}
            onChange={(e) =>
              atualizar.mutate({
                coluna: e.target.value,
                ...(e.target.value === 'arquivo' ? { motivoArquivo: motivo } : {}),
              })
            }
          />
          {cartao.coluna === 'arquivo' && (
            <Selecao
              rotulo="Motivo"
              value={motivo}
              opcoes={Object.fromEntries(MOTIVOS_ARQUIVO.map((m) => [m, MOTIVOS[m]]))}
              onChange={(e) => {
                setMotivo(e.target.value);
                atualizar.mutate({ motivoArquivo: e.target.value });
              }}
            />
          )}
          {cartao.coluna === 'inscricoes' && (
            <Botao
              onClick={() =>
                atualizar.mutate({
                  coluna: 'inscrito',
                  numeroInscricao: campos.numeroInscricao || null,
                })
              }
            >
              Me inscrevi
            </Botao>
          )}
        </div>

        <form
          className="grid grid-cols-2 gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            atualizar.mutate({
              numeroInscricao: campos.numeroInscricao || null,
              taxaPaga: numero(campos.taxaPaga),
              nota: numero(campos.nota),
              classificacao: numero(campos.classificacao),
              prazoPosseAte: campos.prazoPosseAte || null,
              observacoes: campos.observacoes || null,
            });
          }}
        >
          <Campo
            rotulo="Nº de inscrição"
            value={campos.numeroInscricao}
            onChange={(e) => setCampos({ ...campos, numeroInscricao: e.target.value })}
          />
          <Campo
            rotulo="Taxa paga (R$)"
            type="number"
            step="0.01"
            value={campos.taxaPaga}
            onChange={(e) => setCampos({ ...campos, taxaPaga: e.target.value })}
          />
          <Campo
            rotulo="Nota"
            type="number"
            step="0.01"
            value={campos.nota}
            onChange={(e) => setCampos({ ...campos, nota: e.target.value })}
          />
          <Campo
            rotulo="Classificação"
            type="number"
            value={campos.classificacao}
            onChange={(e) => setCampos({ ...campos, classificacao: e.target.value })}
          />
          <Campo
            rotulo="Prazo de posse"
            type="date"
            value={campos.prazoPosseAte}
            onChange={(e) => setCampos({ ...campos, prazoPosseAte: e.target.value })}
          />
          <Campo
            rotulo="Observações"
            value={campos.observacoes}
            onChange={(e) => setCampos({ ...campos, observacoes: e.target.value })}
          />
          <div className="col-span-2 flex justify-between">
            <Botao disabled={atualizar.isPending}>Salvar</Botao>
            <Botao
              type="button"
              variante="perigo"
              onClick={() => confirm('Remover este cartão?') && remover.mutate()}
            >
              Remover
            </Botao>
          </div>
        </form>
        {atualizar.isError && <Erro erro={atualizar.error} />}
        {cartao.taxaPaga && (
          <p className="text-xs text-zinc-500">Taxa registrada: {reais(cartao.taxaPaga)}</p>
        )}

        <section>
          <h3 className="mb-3 font-semibold">Linha do tempo</h3>
          {historico.isLoading && <Carregando />}
          <ol className="flex flex-col gap-3 border-l border-zinc-200 pl-4">
            {historico.data?.linha.map((item, i) => {
              const d = descreverItem(item);
              return (
                <li key={i} className="text-sm">
                  <div className="flex items-center gap-2">
                    <Selo cor={d.cor}>{formatarData(item.data)}</Selo>
                    <span className="font-medium">{d.titulo}</span>
                  </div>
                  {d.texto && <p className="mt-1 whitespace-pre-line text-zinc-600">{d.texto}</p>}
                  {d.url && (
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-emerald-700 underline"
                    >
                      Ver publicação oficial
                    </a>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </aside>
    </div>
  );
}
