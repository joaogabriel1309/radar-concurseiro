import Link from 'next/link';

const PASSOS = [
  {
    titulo: 'Descubra',
    texto: 'Concursos de MT e federais, incluindo prefeituras pequenas, filtrados pelo seu perfil.',
  },
  {
    titulo: 'Acompanhe',
    texto:
      'Seu quadro se move sozinho: edital, local de prova, gabarito e resultado, com link da fonte.',
  },
  {
    titulo: 'Seja avisado',
    texto: 'Procuramos seu nome nos diários todos os dias e avisamos da nomeação por dois canais.',
  },
];

export default function PaginaInicial() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-6 py-16">
      <section className="flex flex-col items-start gap-6">
        <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-800">
          Mato Grosso + federal
        </span>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Do edital à posse, sem abrir o diário oficial.
        </h1>
        <p className="max-w-2xl text-lg text-zinc-600">
          O Radar do Concurseiro lê o DOU, o Diário Oficial de MT e o Jornal dos Municípios todos os
          dias, atualiza o seu quadro de concursos e avisa quando sai a sua nomeação.
        </p>
        <div className="flex gap-3">
          <Link
            href="/entrar"
            className="rounded-lg bg-emerald-600 px-5 py-3 font-medium text-white hover:bg-emerald-700"
          >
            Criar meu quadro grátis
          </Link>
          <Link
            href="/entrar"
            className="rounded-lg border border-zinc-300 px-5 py-3 font-medium hover:bg-white"
          >
            Já tenho conta
          </Link>
        </div>
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        {PASSOS.map((p) => (
          <div key={p.titulo} className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="mb-2 font-semibold">{p.titulo}</h2>
            <p className="text-sm text-zinc-600">{p.texto}</p>
          </div>
        ))}
      </section>
      <footer className="flex gap-4 text-sm text-zinc-500">
        <Link href="/termos">Termos de uso</Link>
        <Link href="/privacidade">Privacidade</Link>
      </footer>
    </main>
  );
}
