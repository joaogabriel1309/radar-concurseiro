import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';

const VARIANTES = {
  primario: 'bg-emerald-600 text-white hover:bg-emerald-700',
  secundario: 'border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50',
  perigo: 'bg-red-600 text-white hover:bg-red-700',
};

export function Botao({
  variante = 'primario',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: keyof typeof VARIANTES }) {
  return (
    <button
      className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${VARIANTES[variante]} ${className}`}
      {...props}
    />
  );
}

export function Campo({
  rotulo,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { rotulo: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-zinc-700">{rotulo}</span>
      <input
        className="rounded-lg border border-zinc-300 px-3 py-2 focus:border-emerald-600 focus:outline-none"
        {...props}
      />
    </label>
  );
}

export function Selecao({
  rotulo,
  opcoes,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { rotulo: string; opcoes: Record<string, string> }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-zinc-700">{rotulo}</span>
      <select className="rounded-lg border border-zinc-300 bg-white px-3 py-2" {...props}>
        {Object.entries(opcoes).map(([valor, nome]) => (
          <option key={valor} value={valor}>
            {nome}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Painel({
  titulo,
  children,
  acao,
}: {
  titulo?: string;
  children: ReactNode;
  acao?: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      {(titulo || acao) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {titulo && <h2 className="text-lg font-semibold">{titulo}</h2>}
          {acao}
        </div>
      )}
      {children}
    </section>
  );
}

const CORES_SELO = {
  azul: 'bg-sky-100 text-sky-800',
  amarelo: 'bg-amber-100 text-amber-800',
  vermelho: 'bg-red-100 text-red-800',
  verde: 'bg-emerald-100 text-emerald-800',
};

export function Selo({ cor, children }: { cor: keyof typeof CORES_SELO; children: ReactNode }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CORES_SELO[cor]}`}>
      {children}
    </span>
  );
}

export function Carregando() {
  return <p className="p-6 text-sm text-zinc-500">Carregando…</p>;
}

export function Erro({ erro }: { erro: unknown }) {
  return (
    <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
      {erro instanceof Error ? erro.message : 'Algo deu errado.'}
    </p>
  );
}
