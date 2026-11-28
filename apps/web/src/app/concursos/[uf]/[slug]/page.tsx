import { NOMES_EVENTOS } from '@radar/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Carregando, Painel, Selo } from '@/componentes/ui';
import { buscarConcurso, type ConcursoPublico } from '@/lib/concursos-publicos';
import {
  ESCOLARIDADES_NOMES,
  ESFERAS_NOMES,
  formatarData,
  reais,
  STATUS_NOMES,
} from '@/lib/formato';

type Props = PageProps<'/concursos/[uf]/[slug]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await buscarConcurso(slug);
  // Roda antes do streaming: garante o status 404 para buscadores.
  if (!c) notFound();
  const cargos = c.cargos
    .map((g) => g.nome)
    .slice(0, 3)
    .join(', ');
  return {
    title: `${c.orgao} ${c.ano}${cargos ? ` - ${cargos}` : ''}`,
    description: `Edital, cargos, salários, datas e todas as publicações oficiais do concurso ${c.orgao} ${c.ano}.`,
  };
}

/** Dados estruturados (schema.org) para o Google mostrar as vagas. */
function jsonLd(c: ConcursoPublico) {
  return c.cargos.map((cargo) => ({
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: cargo.nome,
    description: `Concurso ${c.orgao} ${c.ano}: ${cargo.nome}.`,
    datePosted: c.inscricaoInicio ?? undefined,
    validThrough: c.inscricaoFim ?? undefined,
    employmentType: 'FULL_TIME',
    hiringOrganization: { '@type': 'GovernmentOrganization', name: c.orgao },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressRegion: c.uf,
        addressLocality: c.municipio ?? undefined,
        addressCountry: 'BR',
      },
    },
    baseSalary: cargo.salario
      ? {
          '@type': 'MonetaryAmount',
          currency: 'BRL',
          value: { '@type': 'QuantitativeValue', value: Number(cargo.salario), unitText: 'MONTH' },
        }
      : undefined,
  }));
}

async function Conteudo({ params }: { params: Props['params'] }) {
  const { slug } = await params;
  const c = await buscarConcurso(slug);
  if (!c) notFound();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(c)).replace(/</g, '\\u003c') }}
      />
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Selo
            cor={c.status === 'aberto' ? 'verde' : c.status === 'cancelado' ? 'vermelho' : 'azul'}
          >
            {STATUS_NOMES[c.status]}
          </Selo>
          <span className="text-sm text-zinc-500">
            {[ESFERAS_NOMES[c.esfera], c.municipio, c.uf].filter(Boolean).join(' · ')}
          </span>
        </div>
        <h1 className="text-3xl font-bold">
          {c.orgao} {c.ano}
        </h1>
        <Link
          href={`/acompanhar/${c.id}`}
          className="self-start rounded-lg bg-emerald-600 px-5 py-3 font-medium text-white hover:bg-emerald-700"
        >
          Acompanhar no meu quadro
        </Link>
      </div>

      <Painel titulo="Resumo">
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <dt className="text-zinc-500">Edital</dt>
          <dd>{c.numeroEdital ?? '—'}</dd>
          <dt className="text-zinc-500">Banca</dt>
          <dd>{c.banca ?? '—'}</dd>
          <dt className="text-zinc-500">Inscrições</dt>
          <dd>
            {c.inscricaoFim
              ? `${c.inscricaoInicio ? formatarData(c.inscricaoInicio) + ' a ' : 'até '}${formatarData(c.inscricaoFim)}`
              : '—'}
          </dd>
          <dt className="text-zinc-500">Taxa</dt>
          <dd>{reais(c.taxa)}</dd>
          <dt className="text-zinc-500">Prova</dt>
          <dd>{c.dataProva ? formatarData(c.dataProva) : '—'}</dd>
          <dt className="text-zinc-500">Validade</dt>
          <dd>{c.validadeAte ? `até ${formatarData(c.validadeAte)}` : '—'}</dd>
        </dl>
        {c.urlEdital && (
          <a
            href={c.urlEdital}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-sm text-emerald-700 underline"
          >
            Ver edital na publicação oficial
          </a>
        )}
      </Painel>

      {c.cargos.length > 0 && (
        <Painel titulo="Cargos">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-zinc-500">
              <tr>
                <th>Cargo</th>
                <th>Escolaridade</th>
                <th>Salário</th>
                <th>Vagas</th>
              </tr>
            </thead>
            <tbody>
              {c.cargos.map((g) => (
                <tr key={g.id} className="border-t border-zinc-100">
                  <td className="py-2">{g.nome}</td>
                  <td>{g.escolaridade ? ESCOLARIDADES_NOMES[g.escolaridade] : '—'}</td>
                  <td>{reais(g.salario)}</td>
                  <td>
                    {g.vagas ?? '—'}
                    {g.cadastroReserva ? ' + CR' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Painel>
      )}

      <Painel titulo="Linha do tempo">
        <ol className="flex flex-col gap-3 border-l border-zinc-200 pl-4 text-sm">
          {c.eventos.map((e) => (
            <li key={e.id}>
              <span className="font-medium">
                {formatarData(e.dataPublicacao)} · {NOMES_EVENTOS[e.tipo]}
              </span>
              <p className="text-zinc-600">{e.resumo}</p>
              {e.url && (
                <a
                  href={e.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-emerald-700 underline"
                >
                  Publicação oficial
                </a>
              )}
            </li>
          ))}
        </ol>
      </Painel>
    </>
  );
}

export default function PaginaConcurso({ params }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10">
      <Link href="/" className="font-bold text-emerald-700">
        Radar do Concurseiro
      </Link>
      <Suspense fallback={<Carregando />}>
        <Conteudo params={params} />
      </Suspense>
      <p className="text-xs text-zinc-500">
        Informações extraídas automaticamente dos diários oficiais. Confira sempre a publicação
        oficial.
      </p>
    </main>
  );
}
