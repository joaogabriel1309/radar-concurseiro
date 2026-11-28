'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ESCOLARIDADES,
  ESFERAS,
  TIPOS_CANAL,
  UFS,
  type Perfil as DadosPerfil,
} from '@radar/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { NotificacoesPush } from '@/componentes/notificacoes-push';
import { Botao, Campo, Carregando, Erro, Painel } from '@/componentes/ui';
import { requisitarApi, sessao } from '@/lib/api';
import { ESCOLARIDADES_NOMES, ESFERAS_NOMES } from '@/lib/formato';

type Preferencias = Record<string, { nome: string; prioridade: string; canais: string[] }>;
const NOMES_CANAIS: Record<string, string> = {
  push: 'Push',
  email: 'E-mail',
  telegram: 'Telegram',
};

function alternar<T>(lista: T[], item: T) {
  return lista.includes(item) ? lista.filter((i) => i !== item) : [...lista, item];
}

function Opcoes<T extends string>({
  itens,
  nomes,
  marcados,
  aoMudar,
}: {
  itens: readonly T[];
  nomes?: Record<string, string>;
  marcados: T[];
  aoMudar: (v: T[]) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {itens.map((item) => (
        <button
          type="button"
          key={item}
          onClick={() => aoMudar(alternar(marcados, item))}
          className={`rounded-full border px-3 py-1 text-sm ${marcados.includes(item) ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-zinc-300 text-zinc-600'}`}
        >
          {nomes?.[item] ?? item}
        </button>
      ))}
    </div>
  );
}

function Grupo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-zinc-700">{rotulo}</span>
      {children}
    </div>
  );
}

function FormularioPerfil({ inicial }: { inicial: DadosPerfil }) {
  const cliente = useQueryClient();
  const [perfil, setPerfil] = useState(inicial);
  const [palavras, setPalavras] = useState(inicial.palavrasChave.join(', '));
  const salvar = useMutation({
    mutationFn: () =>
      requisitarApi('/me/perfil', {
        method: 'PUT',
        json: {
          ...perfil,
          palavrasChave: palavras
            .split(',')
            .map((p) => p.trim())
            .filter((p) => p.length >= 2),
        },
      }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['feed'] }),
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        salvar.mutate();
      }}
    >
      <Grupo rotulo="Estados (vazio = todos)">
        <Opcoes
          itens={UFS}
          marcados={perfil.ufs}
          aoMudar={(ufs) => setPerfil({ ...perfil, ufs })}
        />
      </Grupo>
      <Grupo rotulo="Esferas (vazio = todas)">
        <Opcoes
          itens={ESFERAS}
          nomes={ESFERAS_NOMES}
          marcados={perfil.esferas}
          aoMudar={(esferas) => setPerfil({ ...perfil, esferas })}
        />
      </Grupo>
      <Grupo rotulo="Escolaridade (vazio = todas)">
        <Opcoes
          itens={ESCOLARIDADES}
          nomes={ESCOLARIDADES_NOMES}
          marcados={perfil.escolaridades}
          aoMudar={(escolaridades) => setPerfil({ ...perfil, escolaridades })}
        />
      </Grupo>
      <Campo
        rotulo="Áreas e cargos (separe por vírgula; ex.: TI, analista de sistemas)"
        value={palavras}
        onChange={(e) => setPalavras(e.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          rotulo="Salário mínimo (R$)"
          type="number"
          value={perfil.salarioMinimo ?? ''}
          onChange={(e) =>
            setPerfil({ ...perfil, salarioMinimo: e.target.value ? Number(e.target.value) : null })
          }
        />
        <Campo
          rotulo="Cidade de prova preferida"
          value={perfil.cidadeProva ?? ''}
          onChange={(e) => setPerfil({ ...perfil, cidadeProva: e.target.value || null })}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={perfil.aceitaTemporario}
          onChange={(e) => setPerfil({ ...perfil, aceitaTemporario: e.target.checked })}
        />
        Aceito contratos temporários e processos seletivos
      </label>
      {salvar.isError && <Erro erro={salvar.error} />}
      <Botao className="self-start" disabled={salvar.isPending}>
        {salvar.isSuccess ? 'Salvo!' : 'Salvar perfil'}
      </Botao>
    </form>
  );
}

function FormularioNome({ inicial }: { inicial: string }) {
  const cliente = useQueryClient();
  const [nome, setNome] = useState(inicial);
  const salvarNome = useMutation({
    mutationFn: () =>
      requisitarApi('/me', { method: 'PUT', json: { nomeInscricao: nome.trim() || null } }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['eu'] }),
  });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        salvarNome.mutate();
      }}
    >
      <Campo
        rotulo="Nome completo exatamente como aparece nas inscrições"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
      />
      <p className="text-xs text-zinc-500">
        Usado só para procurar seu nome em nomeações, convocações e resultados.
      </p>
      {salvarNome.isError && <Erro erro={salvarNome.error} />}
      <Botao className="self-start">{salvarNome.isSuccess ? 'Salvo!' : 'Salvar nome'}</Botao>
    </form>
  );
}

export default function Perfil() {
  const cliente = useQueryClient();
  const roteador = useRouter();
  const eu = useQuery({
    queryKey: ['eu'],
    queryFn: () => requisitarApi<{ email: string; nomeInscricao: string | null }>('/me'),
  });
  const perfil = useQuery({
    queryKey: ['perfil'],
    queryFn: () => requisitarApi<DadosPerfil>('/me/perfil'),
  });
  const canais = useQuery({
    queryKey: ['canais'],
    queryFn: () => requisitarApi<{ id: string; tipo: string }[]>('/canais'),
  });
  const preferencias = useQuery({
    queryKey: ['preferencias'],
    queryFn: () => requisitarApi<Preferencias>('/alertas/preferencias'),
  });
  const telegram = useMutation({
    mutationFn: () =>
      requisitarApi<{ codigo: string; link: string | null }>('/canais/telegram', {
        method: 'POST',
      }),
  });
  const removerCanal = useMutation({
    mutationFn: (id: string) => requisitarApi(`/canais/${id}`, { method: 'DELETE' }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['canais'] }),
  });
  const salvarPreferencias = useMutation({
    mutationFn: (dados: Record<string, string[]>) =>
      requisitarApi('/alertas/preferencias', { method: 'PUT', json: dados }),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['preferencias'] }),
  });

  async function exportar() {
    const dados = await requisitarApi('/me/exportar');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }),
    );
    link.download = 'meus-dados-radar.json';
    link.click();
  }

  async function excluirConta() {
    if (!confirm('Excluir sua conta apaga seus dados, cartões e alertas. Continuar?')) return;
    await requisitarApi('/me', { method: 'DELETE' });
    sessao.sair();
    roteador.replace('/');
  }

  if (perfil.isLoading || eu.isLoading) return <Carregando />;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-6">
        <Painel titulo="Nome para o alerta de nomeação">
          <FormularioNome inicial={eu.data?.nomeInscricao ?? ''} />
        </Painel>
        <Painel titulo="Perfil de interesse">
          {perfil.data && <FormularioPerfil inicial={perfil.data} />}
        </Painel>
      </div>

      <div className="flex flex-col gap-6">
        <Painel titulo="Canais de alerta">
          <div className="flex flex-col gap-4 text-sm">
            <p>
              E-mail: <strong>{eu.data?.email}</strong>
            </p>
            <NotificacoesPush
              aoAtivar={() => cliente.invalidateQueries({ queryKey: ['canais'] })}
            />
            <div className="flex flex-col gap-2">
              <Botao variante="secundario" className="self-start" onClick={() => telegram.mutate()}>
                Conectar Telegram
              </Botao>
              {telegram.data &&
                (telegram.data.link ? (
                  <a
                    href={telegram.data.link}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-700 underline"
                  >
                    Abrir o bot no Telegram (o link vale 15 minutos)
                  </a>
                ) : (
                  <p>Envie ao bot do Radar a mensagem: /start {telegram.data.codigo}</p>
                ))}
            </div>
            {canais.data && canais.data.length > 0 && (
              <ul className="flex flex-col gap-1">
                {canais.data.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2"
                  >
                    {NOMES_CANAIS[c.tipo]} conectado
                    <button
                      className="text-xs text-red-700"
                      onClick={() => removerCanal.mutate(c.id)}
                    >
                      Desconectar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Painel>

        <Painel titulo="O que receber em cada canal">
          <table className="w-full text-sm">
            <tbody>
              {preferencias.data &&
                Object.entries(preferencias.data).map(([tipo, p]) => (
                  <tr key={tipo} className="border-b border-zinc-100">
                    <td className="py-2">
                      {p.nome}
                      {p.prioridade === 'critica' && (
                        <span className="ml-1 text-xs text-red-700">
                          (crítico: mínimo 2 canais)
                        </span>
                      )}
                    </td>
                    {TIPOS_CANAL.map((canal) => (
                      <td key={canal} className="px-2 text-center">
                        <label className="flex flex-col items-center text-xs text-zinc-500">
                          <input
                            type="checkbox"
                            checked={p.canais.includes(canal)}
                            onChange={() =>
                              salvarPreferencias.mutate({
                                ...Object.fromEntries(
                                  Object.entries(preferencias.data!).map(([t, v]) => [t, v.canais]),
                                ),
                                [tipo]: alternar(p.canais, canal),
                              })
                            }
                          />
                          {NOMES_CANAIS[canal]}
                        </label>
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </Painel>

        <Painel titulo="Sua conta">
          <div className="flex flex-wrap gap-2">
            <Link href="/importar" className="rounded-lg border border-zinc-300 px-4 py-2 text-sm">
              Importar do Trello
            </Link>
            <Botao variante="secundario" onClick={exportar}>
              Baixar meus dados
            </Botao>
            <Botao variante="perigo" onClick={excluirConta}>
              Excluir conta
            </Botao>
          </div>
        </Painel>
      </div>
    </div>
  );
}
