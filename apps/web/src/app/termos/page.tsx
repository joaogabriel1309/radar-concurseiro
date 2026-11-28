import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Termos de uso' };

export default function Termos() {
  return (
    <main className="prose mx-auto w-full max-w-3xl px-6 py-12 text-sm leading-relaxed">
      <Link href="/" className="font-bold text-emerald-700">
        Radar do Concurseiro
      </Link>
      <h1 className="mt-6 text-2xl font-bold">Termos de uso</h1>
      <p className="mt-4">
        O Radar do Concurseiro organiza informações publicadas em diários oficiais e envia alertas
        sobre os concursos que você acompanha.
      </p>
      <h2 className="mt-6 font-semibold">
        O Radar é uma ajuda, não substitui a conferência oficial
      </h2>
      <p>
        As informações são extraídas automaticamente e podem conter erros ou atrasos. Você continua
        responsável por acompanhar as publicações oficiais do seu concurso, inclusive nomeações e
        prazos de posse. Todo alerta traz o link da publicação oficial para conferência.
      </p>
      <h2 className="mt-6 font-semibold">Sua conta</h2>
      <p>
        Você pode exportar seus dados ou excluir sua conta a qualquer momento na página de perfil.
      </p>
      <p className="mt-6 text-zinc-500">
        Versão de rascunho para o beta. Revise com apoio jurídico antes do lançamento.
      </p>
    </main>
  );
}
