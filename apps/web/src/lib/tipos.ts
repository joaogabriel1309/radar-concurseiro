import type { Coluna, MotivoArquivo, NivelConfianca, TipoEvento } from '@radar/shared';

export interface Cargo {
  id: string;
  nome: string;
  escolaridade: string | null;
  salario: string | null;
  vagas: number | null;
  cadastroReserva: boolean;
}

export interface Concurso {
  id: string;
  slug: string;
  orgao: string;
  uf: string;
  municipio: string | null;
  esfera: string;
  status: string;
  banca: string | null;
  numeroEdital: string | null;
  ano: number;
  inscricaoInicio: string | null;
  inscricaoFim: string | null;
  dataProva: string | null;
  validadeAte: string | null;
  taxa: string | null;
  urlEdital: string | null;
  cargos: Cargo[];
}

export interface Evento {
  id: string;
  tipo: TipoEvento;
  dataPublicacao: string;
  dataReferencia: string | null;
  resumo: string;
  trecho?: string | null;
  url: string | null;
}

export interface Selo {
  cor: 'azul' | 'amarelo' | 'vermelho' | 'verde';
  texto: string;
}

export interface Cartao {
  id: string;
  tituloCartao: string;
  coluna: Coluna;
  motivoArquivo: MotivoArquivo | null;
  numeroInscricao: string | null;
  taxaPaga: string | null;
  nota: string | null;
  classificacao: number | null;
  prazoPosseAte: string | null;
  observacoes: string | null;
  sugestao: { para: Coluna; motivo: MotivoArquivo | null; texto: string } | null;
  concurso: Pick<
    Concurso,
    | 'id'
    | 'slug'
    | 'uf'
    | 'orgao'
    | 'status'
    | 'banca'
    | 'inscricaoInicio'
    | 'inscricaoFim'
    | 'dataProva'
    | 'validadeAte'
    | 'urlEdital'
  > | null;
  cargo: Cargo | null;
  selos: Selo[];
}

export interface ItemLinhaDoTempo {
  tipo: 'evento' | 'mudanca' | 'mencao';
  data: string;
  evento?: Evento;
  mudanca?: {
    de: Coluna | null;
    para: Coluna;
    origem: 'automatico' | 'manual';
    observacao: string | null;
  };
  mencao?: { nivel: NivelConfianca; trecho: string; ato: { titulo: string; url: string | null } };
}

export interface Mencao {
  id: string;
  nivel: NivelConfianca;
  trecho: string;
  confirmadoUsuario: boolean | null;
  criadoEm: string;
  ato: { titulo: string; url: string | null; documento: { fonteId: string; dataEdicao: string } };
}

export interface Alerta {
  id: string;
  tipo: string;
  prioridade: 'critica' | 'alta' | 'normal';
  titulo: string;
  mensagem: string;
  url: string | null;
  criadoEm: string;
  enviadoEm: string | null;
  canaisEntregues: string[];
}
