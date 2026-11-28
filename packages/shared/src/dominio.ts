import { z } from 'zod';

// Valores espelham os enums do schema Prisma (@radar/db).

export const ESFERAS = ['federal', 'estadual', 'municipal'] as const;
export const ESCOLARIDADES = ['fundamental', 'medio', 'tecnico', 'superior'] as const;

export const COLUNAS = [
  'previsao',
  'inscricoes',
  'inscrito',
  'resultado',
  'aprovado',
  'nomeado',
  'arquivo',
] as const;

export const NOMES_COLUNAS: Record<Coluna, string> = {
  previsao: 'Previsão',
  inscricoes: 'Inscrições',
  inscrito: 'Inscrito',
  resultado: 'Resultado',
  aprovado: 'Aprovado',
  nomeado: 'Nomeado',
  arquivo: 'Arquivo',
};

export const MOTIVOS_ARQUIVO = [
  'reprovado',
  'desistiu',
  'nao_inscrito',
  'expirado',
  'cancelado',
  'concluido',
] as const;

export const TIPOS_EVENTO = [
  'abertura',
  'retificacao',
  'local_prova',
  'gabarito',
  'resultado_preliminar',
  'resultado_final',
  'homologacao',
  'nomeacao',
  'convocacao',
  'prorrogacao',
  'cancelamento',
  'previsao',
  'outro',
] as const;

export const NOMES_EVENTOS: Record<TipoEvento, string> = {
  abertura: 'Edital de abertura',
  retificacao: 'Retificação',
  local_prova: 'Local de prova',
  gabarito: 'Gabarito',
  resultado_preliminar: 'Resultado preliminar',
  resultado_final: 'Resultado final',
  homologacao: 'Homologação',
  nomeacao: 'Nomeação',
  convocacao: 'Convocação',
  prorrogacao: 'Prorrogação de validade',
  cancelamento: 'Cancelamento',
  previsao: 'Previsão de concurso',
  outro: 'Outro',
};

export const TIPOS_CANAL = ['push', 'email', 'telegram'] as const;
export const NIVEIS_CONFIANCA = ['alta', 'media', 'baixa'] as const;
export const PRIORIDADES = ['critica', 'alta', 'normal'] as const;

/** Tipos de alerta e seus canais padrão (manual, seção 12). */
export const TIPOS_ALERTA = {
  nomeacao: {
    nome: 'Nomeação ou convocação',
    prioridade: 'critica',
    canais: ['push', 'email', 'telegram'],
  },
  prazo_posse: {
    nome: 'Prazo de posse',
    prioridade: 'critica',
    canais: ['push', 'email', 'telegram'],
  },
  possivel_nomeacao: { nome: 'Possível nomeação', prioridade: 'alta', canais: ['push', 'email'] },
  prazo_inscricao: { nome: 'Inscrições fechando', prioridade: 'alta', canais: ['push'] },
  local_prova: {
    nome: 'Local de prova / conflito de datas',
    prioridade: 'alta',
    canais: ['push', 'email'],
  },
  andamento: { nome: 'Retificação, gabarito, resultado', prioridade: 'normal', canais: ['push'] },
  concurso_novo: { nome: 'Concurso novo compatível', prioridade: 'normal', canais: ['email'] },
  validade: { nome: 'Validade do concurso', prioridade: 'normal', canais: ['email'] },
} as const satisfies Record<string, { nome: string; prioridade: Prioridade; canais: TipoCanal[] }>;

export type Esfera = (typeof ESFERAS)[number];
export type Escolaridade = (typeof ESCOLARIDADES)[number];
export type Coluna = (typeof COLUNAS)[number];
export type MotivoArquivo = (typeof MOTIVOS_ARQUIVO)[number];
export type TipoEvento = (typeof TIPOS_EVENTO)[number];
export type TipoCanal = (typeof TIPOS_CANAL)[number];
export type NivelConfianca = (typeof NIVEIS_CONFIANCA)[number];
export type Prioridade = (typeof PRIORIDADES)[number];
export type TipoAlerta = keyof typeof TIPOS_ALERTA;

export const UFS = [
  'AC',
  'AL',
  'AM',
  'AP',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PE',
  'PI',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SE',
  'SP',
  'TO',
] as const;

export const esquemaColuna = z.enum(COLUNAS);
