'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { requisitarApi, sessao } from '@/lib/api';

const LINKS = [
  { href: '/quadro', nome: 'Quadro' },
  { href: '/feed', nome: 'Concursos' },
  { href: '/mencoes', nome: 'Menções e alertas' },
  { href: '/perfil', nome: 'Perfil' },
];

const assinarNada = () => () => {};

interface Eu {
  email: string;
  papel: 'usuario' | 'admin';
  nomeInscricao: string | null;
}

/** Exige login e mostra a navegação das páginas do usuário. */
export function AreaLogada({ children }: { children: ReactNode }) {
  const roteador = useRouter();
  const caminho = usePathname();
  const token = useSyncExternalStore(assinarNada, sessao.token, () => null);
  const eu = useQuery({
    queryKey: ['eu'],
    queryFn: () => requisitarApi<Eu>('/me'),
    enabled: !!token,
  });

  useEffect(() => {
    if (sessao.token()) return;
    localStorage.setItem('radar:voltar', caminho);
    roteador.replace('/entrar');
  }, [caminho, roteador]);

  if (!token) return null;
  const links = eu.data?.papel === 'admin' ? [...LINKS, { href: '/admin', nome: 'Admin' }] : LINKS;

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/quadro" className="font-bold text-emerald-700">
            Radar do Concurseiro
          </Link>
          <nav className="flex flex-1 flex-wrap gap-4 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={
                  caminho.startsWith(l.href)
                    ? 'font-semibold text-emerald-700'
                    : 'text-zinc-600 hover:text-zinc-900'
                }
              >
                {l.nome}
              </Link>
            ))}
          </nav>
          <span className="text-xs text-zinc-500">{eu.data?.email}</span>
          <button
            className="text-sm text-zinc-600 hover:text-zinc-900"
            onClick={() => {
              sessao.sair();
              roteador.replace('/');
            }}
          >
            Sair
          </button>
        </div>
      </header>
      {eu.data && !eu.data.nomeInscricao && !caminho.startsWith('/perfil') && (
        <div className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
          Informe seu nome como aparece nas inscrições em{' '}
          <Link href="/perfil" className="underline">
            Perfil
          </Link>{' '}
          para receber o alerta de nomeação.
        </div>
      )}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
