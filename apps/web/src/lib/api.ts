export const URL_API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3333/api';
const CHAVE_TOKEN = 'radar:token';

export class ErroApi extends Error {
  constructor(
    public readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

export const sessao = {
  token: () => (typeof window === 'undefined' ? null : localStorage.getItem(CHAVE_TOKEN)),
  salvar: (token: string) => localStorage.setItem(CHAVE_TOKEN, token),
  sair: () => localStorage.removeItem(CHAVE_TOKEN),
};

/** Chama a API com o token da sessão; 401 encerra a sessão e leva ao login. */
export async function requisitarApi<T>(
  caminho: string,
  opcoes: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, ...init } = opcoes;
  const token = sessao.token();
  const resposta = await fetch(`${URL_API}${caminho}`, {
    ...init,
    body: json === undefined ? init.body : JSON.stringify(json),
    headers: {
      ...(json === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (resposta.status === 401 && token && typeof window !== 'undefined') {
    sessao.sair();
    // Fora do React não há router; recarregar limpa o estado da sessão expirada.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = '/entrar';
  }
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => null);
    const mensagem = Array.isArray(corpo?.message)
      ? corpo.message.join('; ')
      : (corpo?.message ?? resposta.statusText);
    throw new ErroApi(
      resposta.status,
      typeof mensagem === 'string' ? mensagem : JSON.stringify(mensagem),
    );
  }
  return resposta.status === 204 ? (undefined as T) : resposta.json();
}

/** Busca pública feita no servidor (páginas de SEO); falhas viram null. */
export async function buscarPublico<T>(caminho: string): Promise<T | null> {
  try {
    const resposta = await fetch(`${process.env.API_URL_INTERNA || URL_API}${caminho}`);
    return resposta.ok ? resposta.json() : null;
  } catch {
    return null;
  }
}
