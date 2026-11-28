'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Botao, Carregando, Erro, Painel, Selo } from '@/componentes/ui';
import { requisitarApi } from '@/lib/api';
import { formatarData } from '@/lib/formato';

interface AtoRevisao {
  id: string;
  titulo: string;
  orgaoTexto: string | null;
  texto: string;
  url: string | null;
  categorias: string[];
  confianca: string | null;
  extracaoJson: unknown;
  documento: { fonteId: string; dataEdicao: string };
}

interface Saude {
  fontes: { id: string; nome: string; ultimaColeta: string | null }[];
  porDia: {
    fonte: string;
    dia: string;
    edicoes: number;
    erros: number;
    atos: number;
    filtrados: number;
  }[];
  ia: {
    analisados: number;
    pendentes: number;
    corrigidos: number;
    tokens_entrada: number;
    tokens_saida: number;
  };
}

interface ConcursoAdmin {
  id: string;
  orgao: string;
  numeroEdital: string | null;
  ano: number;
  uf: string;
  _count: { eventos: number; inscricoes: number };
}

const MODELO_EXTRACAO = {
  tipo_ato: 'abertura',
  orgao: '',
  esfera: 'municipal',
  uf: 'MT',
  municipio: null,
  numero_edital: null,
  ano: new Date().getFullYear(),
  banca: null,
  cargos: [],
  inscricao_inicio: null,
  inscricao_fim: null,
  data_prova: null,
  taxa: null,
  validade_meses: null,
  pessoas: [],
  resumo: '',
  confianca: 1,
};

/** Revisar um item precisa levar menos de 30 segundos (F9). */
function ItemRevisao({ ato }: { ato: AtoRevisao }) {
  const cliente = useQueryClient();
  const [json, setJson] = useState(JSON.stringify(ato.extracaoJson ?? MODELO_EXTRACAO, null, 2));
  const [erroJson, setErroJson] = useState('');
  const revisar = useMutation({
    mutationFn: (dados: { acao: string; extracao?: unknown }) =>
      requisitarApi(`/admin/atos/${ato.id}`, { method: 'PATCH', json: dados }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['revisao'] }),
  });

  const corrigir = () => {
    try {
      revisar.mutate({ acao: 'corrigir', extracao: JSON.parse(json) });
      setErroJson('');
    } catch {
      setErroJson('JSON inválido');
    }
  };

  return (
    <div className="grid gap-3 border-b border-zinc-200 pb-4 lg:grid-cols-2">
      <div className="flex flex-col gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Selo cor="azul">
            {ato.documento.fonteId.toUpperCase()} {formatarData(ato.documento.dataEdicao)}
          </Selo>
          {ato.categorias.map((c) => (
            <Selo key={c} cor="amarelo">
              {c}
            </Selo>
          ))}
          {ato.confianca && (
            <span className="text-xs text-zinc-500">
              confiança {Number(ato.confianca).toFixed(2)}
            </span>
          )}
        </div>
        <strong>{ato.titulo}</strong>
        {ato.orgaoTexto && <span className="text-xs text-zinc-500">{ato.orgaoTexto}</span>}
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-50 p-2 text-xs">
          {ato.texto.slice(0, 4000)}
        </pre>
        {ato.url && (
          <a href={ato.url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
            Publicação original
          </a>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <textarea
          value={json}
          onChange={(e) => setJson(e.target.value)}
          className="h-64 rounded-lg border border-zinc-300 p-2 font-mono text-xs"
        />
        {(erroJson || revisar.isError) && <Erro erro={revisar.error ?? new Error(erroJson)} />}
        <div className="flex flex-wrap gap-2">
          {ato.extracaoJson != null && (
            <Botao onClick={() => revisar.mutate({ acao: 'aprovar' })}>Aprovar</Botao>
          )}
          <Botao variante="secundario" onClick={corrigir}>
            Salvar correção
          </Botao>
          <Botao variante="perigo" onClick={() => revisar.mutate({ acao: 'descartar' })}>
            Descartar
          </Botao>
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  const cliente = useQueryClient();
  const [busca, setBusca] = useState('');
  const revisao = useQuery({
    queryKey: ['revisao'],
    queryFn: () => requisitarApi<{ total: number; itens: AtoRevisao[] }>('/admin/revisao'),
  });
  const saude = useQuery({
    queryKey: ['saude'],
    queryFn: () => requisitarApi<Saude>('/admin/saude-fontes'),
  });
  const filas = useQuery({
    queryKey: ['filas'],
    queryFn: () =>
      requisitarApi<
        { nome: string; waiting: number; active: number; delayed: number; failed: number }[]
      >('/admin/filas'),
    refetchInterval: 10_000,
  });
  const concursos = useQuery({
    queryKey: ['admin-concursos', busca],
    queryFn: () =>
      requisitarApi<ConcursoAdmin[]>(`/admin/concursos?busca=${encodeURIComponent(busca)}`),
  });
  const mesclar = useMutation({
    mutationFn: ({ origem, destino }: { origem: string; destino: string }) =>
      requisitarApi(`/admin/concursos/${origem}/mesclar`, {
        method: 'POST',
        json: { destinoId: destino },
      }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['admin-concursos'] }),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Painel titulo="Saúde das fontes (14 dias)">
          {saude.isLoading && <Carregando />}
          <div className="mb-3 flex flex-wrap gap-3 text-xs text-zinc-600">
            {saude.data?.fontes.map((f) => (
              <span key={f.id}>
                {f.id.toUpperCase()}: última coleta{' '}
                {f.ultimaColeta ? new Date(f.ultimaColeta).toLocaleString('pt-BR') : 'nunca'}
              </span>
            ))}
          </div>
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-zinc-500">
              <tr>
                <th>Dia</th>
                <th>Fonte</th>
                <th>Edições</th>
                <th>Atos</th>
                <th>No filtro</th>
                <th>Erros</th>
              </tr>
            </thead>
            <tbody>
              {saude.data?.porDia.map((d) => (
                <tr key={d.fonte + d.dia} className={d.erros ? 'text-red-700' : ''}>
                  <td>{formatarData(d.dia)}</td>
                  <td>{d.fonte}</td>
                  <td>{d.edicoes}</td>
                  <td>{d.atos}</td>
                  <td>{d.filtrados}</td>
                  <td>{d.erros}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {saude.data && (
            <p className="mt-3 text-xs text-zinc-600">
              IA (24h): {saude.data.ia.analisados} analisados, {saude.data.ia.pendentes} em revisão,{' '}
              {saude.data.ia.corrigidos} corrigidos,{' '}
              {saude.data.ia.tokens_entrada.toLocaleString('pt-BR')} tokens de entrada e{' '}
              {saude.data.ia.tokens_saida.toLocaleString('pt-BR')} de saída.
            </p>
          )}
        </Painel>
        <Painel titulo="Filas">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-zinc-500">
              <tr>
                <th>Fila</th>
                <th>Esperando</th>
                <th>Rodando</th>
                <th>Agendados</th>
                <th>Falhas</th>
              </tr>
            </thead>
            <tbody>
              {filas.data?.map((f) => (
                <tr key={f.nome} className={f.failed ? 'text-red-700' : ''}>
                  <td>{f.nome}</td>
                  <td>{f.waiting}</td>
                  <td>{f.active}</td>
                  <td>{f.delayed}</td>
                  <td>{f.failed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Painel>
      </div>

      <Painel titulo={`Fila de revisão (${revisao.data?.total ?? 0})`}>
        {revisao.isLoading && <Carregando />}
        {revisao.data?.total === 0 && <p className="text-sm text-zinc-600">Nada para revisar.</p>}
        <div className="flex flex-col gap-4">
          {revisao.data?.itens.map((ato) => (
            <ItemRevisao key={ato.id} ato={ato} />
          ))}
        </div>
      </Painel>

      <Painel titulo="Concursos e duplicados">
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar órgão"
          className="mb-3 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <table className="w-full text-left text-sm">
          <tbody>
            {concursos.data?.map((c) => (
              <tr key={c.id} className="border-b border-zinc-100">
                <td className="py-2">
                  {c.orgao} · {c.numeroEdital ?? 'sem edital'} · {c.ano} · {c.uf}
                  <span className="ml-2 text-xs text-zinc-500">
                    {c._count.eventos} eventos, {c._count.inscricoes} cartões
                  </span>
                </td>
                <td className="text-right">
                  <button
                    className="text-xs text-emerald-700 underline"
                    onClick={() => {
                      const destino = prompt('Id do concurso que vai ficar (destino):');
                      if (destino) mesclar.mutate({ origem: c.id, destino: destino.trim() });
                    }}
                  >
                    Mesclar em…
                  </button>
                  <button
                    className="ml-3 text-xs text-zinc-500"
                    onClick={() => navigator.clipboard.writeText(c.id)}
                  >
                    Copiar id
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {mesclar.isError && <Erro erro={mesclar.error} />}
      </Painel>
    </div>
  );
}
