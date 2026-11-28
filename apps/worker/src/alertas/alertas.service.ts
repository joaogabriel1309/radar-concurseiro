import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable } from '@nestjs/common';
import { TIPOS_ALERTA, type TipoAlerta } from '@radar/shared';
import type { Queue } from 'bullmq';
import { FILAS, horaEmCuiaba } from '../config.js';
import { PRISMA, type Prisma } from '../infra/prisma.js';

export interface NovoAlerta {
  usuarioId: string;
  tipo: TipoAlerta;
  titulo: string;
  mensagem: string;
  url?: string | null;
  eventoId?: string | null;
  /** Diferencia alertas do mesmo tipo e evento (ex.: "7d", "3d" do prazo de posse). */
  chave: string;
}

/** Próximo horário em que um alerta pode sair, respeitando o silêncio das 22h às 7h. */
export function proximoEnvio(agora = new Date()): Date {
  const hora = horaEmCuiaba(agora);
  if (hora >= 7 && hora < 22) return agora;
  const horasAte7 = hora >= 22 ? 24 - hora + 7 : 7 - hora;
  const envio = new Date(agora.getTime() + horasAte7 * 3_600_000);
  envio.setUTCMinutes(0, 0, 0);
  return envio;
}

@Injectable()
export class AlertasService {
  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    @InjectQueue(FILAS.alertas) private readonly fila: Queue,
  ) {}

  /** Cria o alerta uma única vez (chave_dedupe = usuário + tipo + chave). */
  async criar(alerta: NovoAlerta) {
    const { prioridade } = TIPOS_ALERTA[alerta.tipo];
    const chaveDedupe = `${alerta.usuarioId}:${alerta.tipo}:${alerta.chave}`;
    const critico = prioridade === 'critica';

    const criado = await this.prisma.alerta
      .create({
        data: {
          usuarioId: alerta.usuarioId,
          tipo: alerta.tipo,
          prioridade,
          eventoId: alerta.eventoId ?? null,
          titulo: alerta.titulo,
          mensagem: alerta.mensagem,
          url: alerta.url ?? null,
          chaveDedupe,
          // Concursos novos vão no resumo diário; críticos saem na hora.
          enviarApos:
            alerta.tipo === 'concurso_novo'
              ? new Date('9999-12-31')
              : critico
                ? new Date()
                : proximoEnvio(),
        },
      })
      .catch((erro: { code?: string }) => {
        if (erro.code === 'P2002') return null; // já existe: não repete
        throw erro;
      });

    if (criado && critico)
      await this.fila.add('enviar', { alertaId: criado.id }, { jobId: `alerta-${criado.id}` });
    return criado;
  }
}
