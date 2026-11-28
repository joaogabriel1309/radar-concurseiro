import { z } from 'zod';

/** Resposta da rota de saúde da API (GET /api/saude). */
export const esquemaSaude = z.object({
  status: z.enum(['ok', 'error', 'shutting_down']),
});

export type Saude = z.infer<typeof esquemaSaude>;
