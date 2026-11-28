import { z } from 'zod';
import { ESCOLARIDADES, ESFERAS, TIPOS_EVENTO } from './dominio.js';

const dataIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable();

/** JSON que a IA devolve para cada ato filtrado (manual, seção 8.4). */
export const esquemaExtracao = z.object({
  tipo_ato: z.enum(TIPOS_EVENTO),
  orgao: z.string(),
  esfera: z.enum(ESFERAS),
  uf: z.string().length(2),
  municipio: z.string().nullable(),
  numero_edital: z.string().nullable(),
  ano: z.number().int().nullable(),
  banca: z.string().nullable(),
  cargos: z.array(
    z.object({
      nome: z.string(),
      escolaridade: z.enum(ESCOLARIDADES).nullable(),
      salario: z.number().nullable(),
      vagas: z.number().int().nullable(),
      cadastro_reserva: z.boolean(),
    }),
  ),
  inscricao_inicio: dataIso,
  inscricao_fim: dataIso,
  data_prova: dataIso,
  taxa: z.number().nullable(),
  validade_meses: z.number().int().nullable(),
  pessoas: z.array(
    z.object({
      nome: z.string(),
      cargo: z.string().nullable(),
      classificacao: z.number().int().nullable(),
      inscricao: z.string().nullable(),
    }),
  ),
  resumo: z.string(),
  confianca: z.number().min(0).max(1),
});

export type Extracao = z.infer<typeof esquemaExtracao>;

/** Abaixo disso o item vai para a fila de revisão manual (F9). */
export const CONFIANCA_MINIMA = 0.8;

/** Diz se a extração precisa de revisão humana antes de afetar usuários. */
export function precisaRevisao(extracao: Extracao): boolean {
  return extracao.confianca < CONFIANCA_MINIMA || !extracao.orgao.trim() || !extracao.ano;
}
