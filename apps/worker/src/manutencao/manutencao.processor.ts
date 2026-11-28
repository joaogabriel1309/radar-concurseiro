import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { diasAte, formatarData, transicaoPorPrazo } from '@radar/shared';
import type { Job } from 'bullmq';
import { AlertasService } from '../alertas/alertas.service.js';
import { CanaisService } from '../alertas/canais.service.js';
import { diaUtil, FILAS, hojeEmCuiaba } from '../config.js';
import { PRISMA, type Prisma } from '../infra/prisma.js';
import { QuadroService } from '../processamento/quadro.service.js';

@Processor(FILAS.manutencao)
export class ManutencaoProcessor extends WorkerHost {
  private readonly logger = new Logger(ManutencaoProcessor.name);

  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    private readonly quadro: QuadroService,
    private readonly alertas: AlertasService,
    private readonly canais: CanaisService,
    private readonly config: ConfigService,
  ) {
    super();
  }

  async process(job: Job) {
    if (job.name === 'vigiar-prazos') return this.vigiarPrazos();
    if (job.name === 'saude-fontes') return this.saudeFontes();
  }

  /** 8h: transições por calendário e avisos de prazo (seções 5.2 e 12). */
  private async vigiarPrazos() {
    const hoje = new Date(`${hojeEmCuiaba()}T00:00:00Z`);
    const cartoes = await this.prisma.inscricao.findMany({
      where: { coluna: { in: ['inscricoes', 'inscrito', 'aprovado', 'nomeado'] } },
      include: { concurso: true },
    });

    for (const cartao of cartoes) {
      const c = cartao.concurso;
      if (!cartao.sugestao) {
        const transicao = transicaoPorPrazo({
          coluna: cartao.coluna,
          hoje,
          inscricaoFim: c?.inscricaoFim,
          dataProva: c?.dataProva,
          validadeAte: c?.validadeAte,
        });
        if (transicao) await this.quadro.aplicar(cartao, transicao, null);
      }

      const avisar = (
        tipo: 'prazo_inscricao' | 'prazo_posse' | 'validade',
        data: Date,
        dias: number,
        texto: string,
      ) =>
        this.alertas.criar({
          usuarioId: cartao.usuarioId,
          tipo,
          chave: `${cartao.id}:${dias}d`,
          titulo: `${texto}: ${cartao.tituloCartao}`,
          mensagem: `${dias === 1 ? 'Falta 1 dia' : `Faltam ${dias} dias`} (${formatarData(data)}).`,
          url: `/quadro?cartao=${cartao.id}`,
        });

      if (cartao.coluna === 'inscricoes' && c?.inscricaoFim) {
        const dias = diasAte(c.inscricaoFim, hoje);
        if (dias === 3 || dias === 1)
          await avisar('prazo_inscricao', c.inscricaoFim, dias, 'Inscrições fecham');
      }
      if (cartao.coluna === 'nomeado' && cartao.prazoPosseAte) {
        const dias = diasAte(cartao.prazoPosseAte, hoje);
        if (dias === 7 || dias === 3 || dias === 1)
          await avisar('prazo_posse', cartao.prazoPosseAte, dias, 'Prazo de posse');
      }
      if (cartao.coluna === 'aprovado' && c?.validadeAte && diasAte(c.validadeAte, hoje) === 60) {
        await avisar('validade', c.validadeAte, 60, 'Validade do concurso termina');
      }
    }
    return { cartoes: cartoes.length };
  }

  /** 18h: avisa o administrador se uma fonte não trouxe edição em dia útil. */
  private async saudeFontes() {
    if (!diaUtil()) return;
    const hoje = new Date(`${hojeEmCuiaba()}T00:00:00Z`);
    const fontes = await this.prisma.fonte.findMany({
      where: { ativa: true },
      include: { documentos: { where: { dataEdicao: hoje }, select: { status: true } } },
    });
    const problemas = fontes.flatMap((f) => {
      if (!f.documentos.length) return [`${f.nome}: nenhuma edição coletada hoje`];
      const erros = f.documentos.filter((d) => d.status === 'erro').length;
      return erros ? [`${f.nome}: ${erros} edição(ões) com erro no processamento`] : [];
    });

    const chat = this.config.get<string>('ADMIN_TELEGRAM_CHAT_ID');
    if (problemas.length) {
      this.logger.warn(problemas.join(' | '));
      if (chat && this.canais.disponivel('telegram')) {
        await this.canais.enviar('telegram', chat, {
          titulo: 'Saúde das fontes',
          texto: problemas.join('\n'),
          url: '/admin',
        });
      }
    }
    return { problemas };
  }
}
