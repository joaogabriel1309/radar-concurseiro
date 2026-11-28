import { USER_AGENT, type EdicaoDisponivel } from './tipos.js';

async function requisitar(url: string, init: RequestInit = {}): Promise<Response> {
  const resposta = await fetch(url, {
    ...init,
    headers: { 'User-Agent': USER_AGENT, ...init.headers },
    signal: AbortSignal.timeout(120_000),
  });
  if (!resposta.ok) throw new Error(`${resposta.status} ao acessar ${url}`);
  return resposta;
}

/** Baixa um arquivo da fonte (PDF ou ZIP). */
export async function baixarArquivo(
  url: string,
  cabecalhos: Record<string, string> = {},
): Promise<Uint8Array> {
  const resposta = await requisitar(url, { headers: cabecalhos });
  return new Uint8Array(await resposta.arrayBuffer());
}

// ---------- IOMAT (Diário Oficial de MT) ----------

const IOMAT = 'https://www.iomat.mt.gov.br';

/** Edições do IOMAT em uma data (AAAA-MM-DD), pela API usada no próprio portal. */
export async function listarEdicoesIomat(data: string): Promise<EdicaoDisponivel[]> {
  const resposta = await requisitar(
    `${IOMAT}/apifront/portal/edicoes/edicoes_from_data/${data}.json`,
  );
  const json = (await resposta.json()) as {
    erro: boolean;
    itens?: { id: number; numero: number; suplemento: number }[];
  };
  if (json.erro || !json.itens) return [];
  return json.itens.map((item) => ({
    fonte: 'iomat',
    edicao: `${item.numero}${item.suplemento ? `-suplemento-${item.suplemento}` : ''}`,
    url: `${IOMAT}/portal/edicoes/download/${item.id}`,
    formato: 'pdf',
  }));
}

// ---------- AMM (Jornal Oficial dos Municípios de MT) ----------

const AMM = 'https://amm.diariomunicipal.org';

/** Edições da AMM em uma data, lidas da página de listagem (links para o CDN). */
export async function listarEdicoesAmm(data: string): Promise<EdicaoDisponivel[]> {
  const html = await (await requisitar(`${AMM}/edicoes/?dates=${data}`)).text();
  const [ano, mes, dia] = data.split('-');
  const padrao = new RegExp(
    `https://cdn-amm\\.diariomunicipal\\.org/edicoes/${ano}/${mes}/${dia}/[\\w.-]+\\.pdf`,
    'g',
  );
  const urls = [...new Set(html.match(padrao) ?? [])];
  return urls.map((url) => ({
    fonte: 'amm',
    edicao: url.split('/').pop()!.replace('.pdf', ''),
    url,
    formato: 'pdf',
  }));
}

// ---------- DOU via INLABS (Imprensa Nacional) ----------

const INLABS = 'https://inlabs.in.gov.br';

/** Seções do DOU: 1 (atos normativos), 2 (atos de pessoal), 3 (editais) e edições extras. */
export const SECOES_DOU = ['DO1', 'DO2', 'DO3', 'DO1E', 'DO2E', 'DO3E'] as const;

/** Faz login no INLABS e devolve os cabeçalhos para baixar as edições. */
export async function entrarInlabs(email: string, senha: string): Promise<Record<string, string>> {
  const resposta = await fetch(`${INLABS}/logar.php`, {
    method: 'POST',
    headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email, password: senha }),
    redirect: 'manual',
  });
  const cookie = resposta.headers
    .getSetCookie()
    .map((c) => c.split(';')[0]!)
    .find((c) => c.startsWith('inlabs_session_cookie='));
  if (!cookie) throw new Error('Falha no login do INLABS: confira INLABS_EMAIL e INLABS_SENHA');
  return { Cookie: `${cookie}; origem=736372697074` };
}

/** URLs dos ZIPs (um por seção) do DOU em uma data. Seções sem edição retornam 404 no download. */
export function listarEdicoesDou(data: string): EdicaoDisponivel[] {
  return SECOES_DOU.map((secao) => ({
    fonte: 'dou',
    edicao: secao,
    url: `${INLABS}/index.php?p=${data}&dl=${data}-${secao}.zip`,
    formato: 'zip',
  }));
}
