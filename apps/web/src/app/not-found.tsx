import Link from 'next/link';

export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <p className="text-zinc-600">
        O concurso ou a página que você procura não existe ou foi removido.
      </p>
      <Link href="/" className="text-emerald-700 underline">
        Voltar ao início
      </Link>
    </main>
  );
}
