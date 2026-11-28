import { normalizarTexto } from '@radar/shared';

/** Palavras-chave do filtro barato, sem acento e em maiúsculas (manual, seção 8.3). */
export const PALAVRAS_CHAVE = {
  abertura: ['CONCURSO PUBLICO', 'PROCESSO SELETIVO', 'EDITAL DE ABERTURA', 'INSCRICOES'],
  fases: ['RETIFICACAO', 'LOCAL DE PROVA', 'GABARITO', 'RESULTADO', 'HOMOLOGA', 'CLASSIFICACAO'],
  pessoal: ['NOMEIA', 'NOMEAR', 'CONVOCA', 'CONVOCACAO', 'POSSE', 'TORNA SEM EFEITO'],
  previsao: ['COMISSAO ORGANIZADORA', 'AUTORIZA A REALIZACAO', 'CONTRATACAO DE BANCA'],
  validade: ['PRORROGA', 'PRAZO DE VALIDADE'],
} as const;

export type CategoriaFiltro = keyof typeof PALAVRAS_CHAVE;

/** Palavras que indicam contexto de concurso; sem elas, "NOMEAR" ou "RESULTADO" sozinhos não bastam. */
const CONTEXTO_CONCURSO = [
  'CONCURSO',
  'PROCESSO SELETIVO',
  'SELETIVO',
  'CANDIDAT',
  'APROVAD',
  'CLASSIFICAD',
  'CADASTRO RESERVA',
];

/** Categorias em que o ato se encaixa. Lista vazia = descartado antes da IA. */
export function filtrarAto(texto: string): CategoriaFiltro[] {
  const t = ` ${normalizarTexto(texto)} `;
  const temContexto = CONTEXTO_CONCURSO.some((p) => t.includes(p));
  // Licitações também têm "resultado" e "classificação", mas não são concurso.
  if (t.includes('LICITA') && !t.includes('CONCURSO') && !t.includes('SELETIVO')) return [];
  return (Object.keys(PALAVRAS_CHAVE) as CategoriaFiltro[]).filter((categoria) => {
    const encontrou = PALAVRAS_CHAVE[categoria].some((p) => t.includes(` ${p}`));
    return encontrou && (categoria === 'abertura' || categoria === 'previsao' || temContexto);
  });
}
