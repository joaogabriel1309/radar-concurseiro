import type { NivelConfianca } from './dominio.js';

/**
 * Similaridade mínima para nomes não exatos (nível baixo). 0,85 aceita um erro de
 * digitação em nome de três partes e rejeita nomes diferentes como MARIA x MARIO SOUZA.
 */
export const LIMIAR_SIMILARIDADE = 0.85;

const PREPOSICOES = new Set(['DA', 'DE', 'DO', 'DOS', 'DAS', 'E']);

/** Maiúsculas, sem acento, sem pontuação e sem espaços duplicados (seção 9.1). */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Versão do nome sem preposições, para tolerar variações ("MARIA DA SILVA" = "MARIA SILVA"). */
export function nomeSemPreposicoes(nome: string): string {
  return normalizarTexto(nome)
    .split(' ')
    .filter((parte) => !PREPOSICOES.has(parte))
    .join(' ');
}

function trigramas(texto: string): Set<string> {
  const t = `  ${texto.toLowerCase()} `;
  const conjunto = new Set<string>();
  for (let i = 0; i < t.length - 2; i++) conjunto.add(t.slice(i, i + 3));
  return conjunto;
}

/** Similaridade por trigramas (mesma ideia do pg_trgm), de 0 a 1. */
export function similaridade(a: string, b: string): number {
  const ta = trigramas(nomeSemPreposicoes(a));
  const tb = trigramas(nomeSemPreposicoes(b));
  let comuns = 0;
  for (const t of ta) if (tb.has(t)) comuns++;
  return comuns / (ta.size + tb.size - comuns || 1);
}

/** "M. DA SILVA" é compatível com "MARIA DA SILVA": mesmas partes, aceitando iniciais. */
export function abreviacaoCompativel(nomeCompleto: string, nomeAto: string): boolean {
  const a = nomeSemPreposicoes(nomeCompleto).split(' ');
  const b = nomeSemPreposicoes(nomeAto).split(' ');
  if (a.length !== b.length || a.join() === b.join()) return false;
  return a.every((parte, i) => {
    const outra = b[i]!;
    if (outra.length === 1) return parte.startsWith(outra);
    if (parte.length === 1) return outra.startsWith(parte);
    return parte === outra;
  });
}

/**
 * Procura o nome dentro do texto normalizado, inteiro e sem preposições.
 * Limitação: "JOAO SILVA" também aparece em "JOAO SILVA SANTOS"; por isso o
 * nível de confiança sempre depende do contexto (concurso, cargo, inscrição).
 */
export function nomeAparece(nome: string, texto: string): boolean {
  const alvo = ` ${nomeSemPreposicoes(texto)} `;
  return alvo.includes(` ${nomeSemPreposicoes(nome)} `);
}

export interface DadosCandidato {
  nome: string;
  numeroInscricao?: string | null;
  cargo?: string | null;
  orgao?: string | null;
}

export interface DadosAto {
  texto: string;
  orgaoAto?: string | null;
  /** O ato foi ligado ao mesmo concurso do cartão do candidato. */
  mesmoConcurso: boolean;
  /** Nomes de pessoas extraídos do ato (lista de nomeados, classificados etc.). */
  pessoas?: string[];
}

/**
 * Classifica uma menção ao nome do candidato em um ato (seção 9.2).
 * Retorna null quando não há menção.
 */
export function classificarMencao(candidato: DadosCandidato, ato: DadosAto): NivelConfianca | null {
  const exato = nomeAparece(candidato.nome, ato.texto);
  const textoNormalizado = normalizarTexto(ato.texto);
  const mesmoOrgao =
    ato.mesmoConcurso ||
    (!!candidato.orgao && !!ato.orgaoAto && similaridade(candidato.orgao, ato.orgaoAto) >= 0.6);

  if (exato) {
    const inscricaoIgual =
      !!candidato.numeroInscricao &&
      textoNormalizado.includes(normalizarTexto(candidato.numeroInscricao));
    const cargoIgual =
      !!candidato.cargo && textoNormalizado.includes(normalizarTexto(candidato.cargo));

    if (ato.mesmoConcurso && (inscricaoIgual || cargoIgual)) return 'alta';
    if (mesmoOrgao) return 'media';
    return 'baixa';
  }

  const parecido = ato.pessoas?.some(
    (pessoa) =>
      similaridade(candidato.nome, pessoa) >= LIMIAR_SIMILARIDADE ||
      abreviacaoCompativel(candidato.nome, pessoa),
  );
  return parecido ? 'baixa' : null;
}
