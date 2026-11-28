'use client';

import { useMutation } from '@tanstack/react-query';
import { COLUNAS, NOMES_COLUNAS, normalizarTexto, type Coluna } from '@radar/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Botao, Campo, Erro, Painel, Selecao } from '@/componentes/ui';
import { requisitarApi } from '@/lib/api';

interface QuadroTrello {
  lists: { id: string; name: string; closed?: boolean }[];
  cards: { id: string; name: string; idList: string; closed?: boolean; desc?: string }[];
}

/** Sugere a coluna pelo nome da lista ("Inscrições", "Aprovado"...). */
function colunaSugerida(nomeLista: string): Coluna | '' {
  const nome = normalizarTexto(nomeLista);
  return COLUNAS.find((c) => nome.includes(normalizarTexto(NOMES_COLUNAS[c]))) ?? '';
}

export default function Importar() {
  const [quadro, setQuadro] = useState<QuadroTrello | null>(null);
  const [mapeamento, setMapeamento] = useState<Record<string, Coluna | ''>>({});
  const [conexao, setConexao] = useState({ chave: '', token: '', quadroId: '' });
  const [erroArquivo, setErroArquivo] = useState('');

  const carregar = (dados: QuadroTrello) => {
    setQuadro(dados);
    setMapeamento(
      Object.fromEntries(
        dados.lists.filter((l) => !l.closed).map((l) => [l.id, colunaSugerida(l.name)]),
      ),
    );
  };
  const buscar = useMutation({
    mutationFn: () =>
      requisitarApi<QuadroTrello>('/importacao/trello/quadro', { method: 'POST', json: conexao }),
    onSuccess: carregar,
  });
  const importar = useMutation({
    mutationFn: () =>
      requisitarApi<{ importados: number; vinculados: number; manuais: number }>(
        '/importacao/trello',
        {
          method: 'POST',
          json: {
            quadro: {
              lists: quadro!.lists,
              cards: quadro!.cards.map(({ id, name, idList, closed, desc }) => ({
                id,
                name,
                idList,
                closed,
                desc,
              })),
            },
            mapeamento: Object.fromEntries(Object.entries(mapeamento).filter(([, c]) => c)),
          },
        },
      ),
  });

  if (importar.data)
    return (
      <Painel titulo="Importação concluída">
        <p className="mb-4 text-sm">
          {importar.data.importados} cartões importados: {importar.data.vinculados} ligados a
          concursos que o Radar já acompanha e {importar.data.manuais} como cartões manuais.
        </p>
        <Link href="/quadro" className="text-emerald-700 underline">
          Ver meu quadro
        </Link>
      </Painel>
    );

  if (quadro) {
    const abertas = quadro.lists.filter((l) => !l.closed);
    return (
      <Painel titulo="Confirme onde cada lista vai entrar">
        <div className="flex flex-col gap-3">
          {abertas.map((lista) => (
            <div
              key={lista.id}
              className="flex flex-wrap items-end justify-between gap-2 border-b border-zinc-100 pb-2"
            >
              <span className="text-sm">
                <strong>{lista.name}</strong> (
                {quadro.cards.filter((c) => c.idList === lista.id && !c.closed).length} cartões)
              </span>
              <Selecao
                rotulo="Coluna do Radar"
                value={mapeamento[lista.id] ?? ''}
                opcoes={{ '': 'Não importar', ...NOMES_COLUNAS }}
                onChange={(e) =>
                  setMapeamento({ ...mapeamento, [lista.id]: e.target.value as Coluna })
                }
              />
            </div>
          ))}
          {importar.isError && <Erro erro={importar.error} />}
          <div className="flex gap-2">
            <Botao onClick={() => importar.mutate()} disabled={importar.isPending}>
              Importar
            </Botao>
            <Botao variante="secundario" onClick={() => setQuadro(null)}>
              Voltar
            </Botao>
          </div>
        </div>
      </Painel>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Painel titulo="Enviar o JSON exportado">
        <p className="mb-3 text-sm text-zinc-600">
          No Trello: menu do quadro → Imprimir, exportar e compartilhar → Exportar como JSON.
        </p>
        <input
          type="file"
          accept="application/json"
          onChange={async (e) => {
            setErroArquivo('');
            const arquivo = e.target.files?.[0];
            if (!arquivo) return;
            try {
              carregar(JSON.parse(await arquivo.text()));
            } catch {
              setErroArquivo('Arquivo inválido: envie o JSON exportado do Trello.');
            }
          }}
        />
        {erroArquivo && <p className="mt-2 text-sm text-red-700">{erroArquivo}</p>}
      </Painel>
      <Painel titulo="Ou conectar pela API do Trello">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            buscar.mutate();
          }}
        >
          <Campo
            rotulo="Chave da API"
            value={conexao.chave}
            onChange={(e) => setConexao({ ...conexao, chave: e.target.value })}
          />
          <Campo
            rotulo="Token"
            value={conexao.token}
            onChange={(e) => setConexao({ ...conexao, token: e.target.value })}
          />
          <Campo
            rotulo="Id do quadro (está na URL: trello.com/b/<id>)"
            value={conexao.quadroId}
            onChange={(e) => setConexao({ ...conexao, quadroId: e.target.value })}
          />
          {buscar.isError && <Erro erro={buscar.error} />}
          <Botao className="self-start" disabled={buscar.isPending}>
            Buscar quadro
          </Botao>
          <p className="text-xs text-zinc-500">
            A chave e o token são usados só nesta busca e não ficam salvos.
          </p>
        </form>
      </Painel>
    </div>
  );
}
