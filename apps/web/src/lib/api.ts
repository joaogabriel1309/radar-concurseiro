const URL_API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3333/api';

/** Faz uma requisição à API e devolve o corpo da resposta já convertido de JSON. */
export async function requisitarApi<T>(caminho: string, opcoes?: RequestInit): Promise<T> {
  const resposta = await fetch(`${URL_API}${caminho}`, {
    ...opcoes,
    headers: { 'Content-Type': 'application/json', ...opcoes?.headers },
  });
  if (!resposta.ok) {
    throw new Error(`Erro na API (${resposta.status}): ${await resposta.text()}`);
  }
  return resposta.json() as Promise<T>;
}
