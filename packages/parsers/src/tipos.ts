export type IdFonte = 'dou' | 'iomat' | 'amm';

/** Um ato (edital, portaria, aviso...) recortado de uma edição. */
export interface AtoSegmentado {
  titulo: string;
  orgao: string | null;
  texto: string;
  pagina: number | null;
  url?: string | null;
}

/** Arquivo de uma edição disponível para download em uma data. */
export interface EdicaoDisponivel {
  fonte: IdFonte;
  /** Identificador da edição na fonte (número, seção, suplemento). */
  edicao: string;
  url: string;
  formato: 'pdf' | 'zip';
}

export const USER_AGENT =
  'RadarConcurseiro/0.1 (coletor de diarios oficiais; +https://github.com/joaogabriel1309/radar-concurseiro)';
