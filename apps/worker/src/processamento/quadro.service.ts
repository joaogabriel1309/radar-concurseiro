import { Prisma as Db } from '@radar/db';
import { Inject, Injectable } from '@nestjs/common';
import {
  formatarData,
  NOMES_EVENTOS,
  transicaoPorEvento,
  type NivelConfianca,
  type TipoAlerta,
  type TipoEvento,
  type Transicao,
} from '@radar/shared';
import { AlertasService } from '../alertas/alertas.service.js';
import { PRISMA, type Prisma } from '../infra/prisma.js';

type InscricaoComConcurso = Awaited<ReturnType<QuadroService['inscricoesDoConcurso']>>[number];

/** Tipo de alerta gerado por cada evento de andamento (seção 12). */
const ALERTA_POR_EVENTO: Partial<Record<TipoEvento, TipoAlerta>> = {
  retificacao: 'andamento',
  gabarito: 'andamento',
  resultado_preliminar: 'andamento',
  resultado_final: 'andamento',
  homologacao: 'andamento',
  local_prova: 'local_prova',
  cancelamento: 'andamento',
  prorrogacao: 'validade',
  abertura: 'andamento',
};

@Injectable()
export class QuadroService {
  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    private readonly alertas: AlertasService,
  ) {}

  inscricoesDoConcurso(concursoId: string) {
    return this.prisma.inscricao.findMany({
      where: { concursoId, coluna: { not: 'arquivo' } },
      include: { concurso: true, cargo: true },
    });
  }

  /** Aplica uma transição ao cartão e registra o histórico. */
  async aplicar(
    inscricao: { id: string; coluna: string },
    transicao: Transicao,
    eventoId: string | null,
  ) {
    if (transicao.acao === 'mover') {
      await this.prisma.$transaction([
        this.prisma.inscricao.update({
          where: { id: inscricao.id },
          data: { coluna: transicao.para, sugestao: Db.DbNull },
        }),
        this.prisma.historicoStatus.create({
          data: {
            inscricaoId: inscricao.id,
            de: inscricao.coluna as never,
            para: transicao.para,
            origem: 'automatico',
            eventoId,
          },
        }),
      ]);
    } else if (transicao.acao === 'sugerir') {
      await this.prisma.inscricao.update({
        where: { id: inscricao.id },
        data: {
          sugestao: {
            para: transicao.para,
            motivo: transicao.motivo ?? null,
            texto: transicao.texto,
            eventoId,
          },
        },
      });
    }
  }

  /**
   * Leva um evento novo a todos os cartões do concurso.
   * `niveis` traz, por usuário, o nível com que o nome foi encontrado no ato (resultado/nomeação).
   */
  async distribuirEvento(eventoId: string, niveis: Map<string, NivelConfianca> = new Map()) {
    const evento = await this.prisma.evento.findUniqueOrThrow({
      where: { id: eventoId },
      include: { concurso: true },
    });
    const inscricoes = await this.inscricoesDoConcurso(evento.concursoId);

    for (const inscricao of inscricoes) {
      const nome = niveis.get(inscricao.usuarioId) ?? null;
      const transicao = transicaoPorEvento({ coluna: inscricao.coluna, tipo: evento.tipo, nome });
      if (transicao) await this.aplicar(inscricao, transicao, evento.id);

      const tipoAlerta = ALERTA_POR_EVENTO[evento.tipo];
      if (tipoAlerta) {
        await this.alertas.criar({
          usuarioId: inscricao.usuarioId,
          tipo: tipoAlerta,
          eventoId: evento.id,
          chave: evento.id,
          titulo: `${NOMES_EVENTOS[evento.tipo]}: ${inscricao.tituloCartao}`,
          mensagem: [evento.resumo, transicao?.acao === 'sugerir' ? transicao.texto : null]
            .filter(Boolean)
            .join('\n'),
          url: evento.url,
        });
      }
      if (evento.tipo === 'local_prova') await this.avisarConflito(inscricao, evento.id);
    }
  }

  /** F10: avisa quando duas provas acompanhadas caem no mesmo dia. */
  private async avisarConflito(inscricao: InscricaoComConcurso, eventoId: string) {
    const data = inscricao.concurso?.dataProva;
    if (!data) return;
    const conflitos = await this.prisma.inscricao.findMany({
      where: {
        usuarioId: inscricao.usuarioId,
        id: { not: inscricao.id },
        coluna: { in: ['inscricoes', 'inscrito'] },
        concurso: { dataProva: data },
      },
    });
    for (const outra of conflitos) {
      await this.alertas.criar({
        usuarioId: inscricao.usuarioId,
        tipo: 'local_prova',
        eventoId,
        chave: `conflito:${[inscricao.id, outra.id].sort().join(':')}`,
        titulo: `Conflito de datas em ${formatarData(data)}`,
        mensagem: `As provas de "${inscricao.tituloCartao}" e "${outra.tituloCartao}" caem no mesmo dia.`,
      });
    }
  }
}
