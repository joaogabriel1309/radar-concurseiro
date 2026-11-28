import { z } from 'zod';
import {
  COLUNAS,
  ESCOLARIDADES,
  ESFERAS,
  MOTIVOS_ARQUIVO,
  TIPOS_ALERTA,
  TIPOS_CANAL,
  UFS,
} from './dominio.js';

/** Resposta da rota de saúde da API (GET /api/saude). */
export const esquemaSaude = z.object({
  status: z.enum(['ok', 'error', 'shutting_down']),
});
export type Saude = z.infer<typeof esquemaSaude>;

// ---------- Autenticação ----------

export const esquemaLogin = z.object({ email: z.email() });
export const esquemaVerificarLogin = z.object({ token: z.string().min(20) });

// ---------- Usuário e perfil (F1) ----------

export const esquemaAtualizarUsuario = z.object({
  nomeInscricao: z.string().trim().min(3).max(200).nullable(),
  fuso: z.string().optional(),
});

export const esquemaPerfil = z.object({
  ufs: z.array(z.enum(UFS)),
  esferas: z.array(z.enum(ESFERAS)),
  escolaridades: z.array(z.enum(ESCOLARIDADES)),
  palavrasChave: z.array(z.string().trim().min(2)).max(30),
  salarioMinimo: z.number().nonnegative().nullable(),
  aceitaTemporario: z.boolean(),
  cidadeProva: z.string().trim().nullable(),
});
export type Perfil = z.infer<typeof esquemaPerfil>;

// ---------- Feed (F2) ----------

export const esquemaFiltroFeed = z.object({
  uf: z.enum(UFS).optional(),
  esfera: z.enum(ESFERAS).optional(),
  escolaridade: z.enum(ESCOLARIDADES).optional(),
  salarioMin: z.coerce.number().optional(),
  status: z.enum(['previsto', 'aberto']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
});

// ---------- Quadro (F3) ----------

export const esquemaCriarCartao = z.union([
  z.object({ concursoId: z.uuid(), cargoId: z.uuid().nullable().optional() }),
  z.object({ titulo: z.string().trim().min(3), coluna: z.enum(COLUNAS).default('previsao') }),
]);

export const esquemaAtualizarCartao = z
  .object({
    coluna: z.enum(COLUNAS),
    motivoArquivo: z.enum(MOTIVOS_ARQUIVO).nullable(),
    numeroInscricao: z.string().trim().nullable(),
    taxaPaga: z.number().nonnegative().nullable(),
    nota: z.number().nullable(),
    classificacao: z.number().int().positive().nullable(),
    prazoPosseAte: z.iso.date().nullable(),
    observacoes: z.string().nullable(),
    /** Aceita (true) ou recusa (false) a sugestão pendente do sistema. */
    aceitarSugestao: z.boolean(),
  })
  .partial();

// ---------- Menções (F5) ----------

export const esquemaConfirmarMencao = z.object({ confirmado: z.boolean() });

// ---------- Alertas e canais (F6) ----------

export const esquemaPreferenciasAlerta = z.record(
  z.enum(Object.keys(TIPOS_ALERTA) as [keyof typeof TIPOS_ALERTA]),
  z.array(z.enum(TIPOS_CANAL)),
);

export const esquemaCanalPush = z.object({
  endpoint: z.url(),
  keys: z.object({ p256dh: z.string(), auth: z.string() }),
});

// ---------- Importação do Trello (F7) ----------

/** Conexão pela API do Trello (chave e token do usuário). */
export const esquemaConexaoTrello = z.object({
  chave: z.string().min(10),
  token: z.string().min(10),
  quadroId: z.string().min(4),
});

export const esquemaImportarTrello = z.object({
  /** JSON exportado do quadro do Trello. */
  quadro: z.object({
    lists: z.array(z.object({ id: z.string(), name: z.string(), closed: z.boolean().optional() })),
    cards: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        idList: z.string(),
        closed: z.boolean().optional(),
        desc: z.string().optional(),
      }),
    ),
  }),
  /** Mapeamento id da lista do Trello -> coluna do Radar (tela de confirmação). */
  mapeamento: z.record(z.string(), z.enum(COLUNAS)),
});

// ---------- Admin (F9) ----------

export const esquemaRevisarAto = z.object({
  acao: z.enum(['aprovar', 'corrigir', 'descartar']),
  /** Extração corrigida (acao = corrigir), no formato de esquemaExtracao. */
  extracao: z.unknown().optional(),
});

/** Mescla um concurso duplicado no concurso de destino. */
export const esquemaMesclarConcursos = z.object({ destinoId: z.uuid() });
