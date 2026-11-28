import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Política de privacidade' };

const DADOS = [
  ['E-mail', 'Login e envio de alertas', 'Obrigatório'],
  [
    'Nome completo de inscrição',
    'Procurar seu nome em nomeações e resultados',
    'Só se você ativar o alerta de nomeação',
  ],
  ['Número de inscrição', 'Aumentar a precisão do alerta', 'Opcional'],
  ['Notas, classificações e taxas', 'Suas estatísticas pessoais', 'Opcional, visível só para você'],
  ['Chat do Telegram e inscrição de push', 'Enviar alertas', 'Apagados ao desconectar o canal'],
];

export default function Privacidade() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12 text-sm leading-relaxed">
      <Link href="/" className="font-bold text-emerald-700">
        Radar do Concurseiro
      </Link>
      <h1 className="mt-6 text-2xl font-bold">Política de privacidade</h1>
      <p className="mt-4">
        Coletamos apenas o necessário para o serviço funcionar (LGPD, minimização de dados). Não
        pedimos CPF.
      </p>
      <table className="mt-4 w-full text-left">
        <thead className="text-xs text-zinc-500">
          <tr>
            <th>Dado</th>
            <th>Para quê</th>
            <th>Tratamento</th>
          </tr>
        </thead>
        <tbody>
          {DADOS.map(([dado, uso, tratamento]) => (
            <tr key={dado} className="border-t border-zinc-200">
              <td className="py-2">{dado}</td>
              <td>{uso}</td>
              <td>{tratamento}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 className="mt-6 font-semibold">Base legal e seus direitos</h2>
      <p>
        Tratamos seus dados para executar o serviço que você contratou e, para comunicações, com o
        seu consentimento. Você pode baixar todos os seus dados em JSON ou excluir a conta na página
        de perfil. Publicações dos diários oficiais podem conter nomes de terceiros: mostramos
        apenas os trechos ligados a você e aos seus concursos.
      </p>
      <p className="mt-6 text-zinc-500">
        Versão de rascunho para o beta. Revise com apoio jurídico antes do lançamento.
      </p>
    </main>
  );
}
