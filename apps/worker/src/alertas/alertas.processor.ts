import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { TIPOS_ALERTA, type TipoAlerta, type TipoCanal } from '@radar/shared';
import type { Job } from 'bullmq';
import { FILAS } from '../config.js';
import { PRISMA, type Prisma } from '../infra/prisma.js';
import { CanaisService, DestinoInvalido } from './canais.service.js';

const MAX_TENTATIVAS = 3;

interface Entrega {
  canal: TipoCanal;
  ok: boolean;
  erro?: string;
  em: string;
  tentativa: number;
}

/** Etapa 7: envia os alertas pelos canais escolhidos (manual, seção 12). */
@Processor(FILAS.alertas)
export class AlertasProcessor extends WorkerHost {
  private readonly logger = new Logger(AlertasProcessor.name);

  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    private readonly canais: CanaisService,
  ) {
    super();
  }

  async process(job: Job) {
    if (job.name === 'enviar') return this.enviar(job.data.alertaId);
    if (job.name === 'enviar-pendentes') return this.enviarPendentes();
    if (job.name === 'resumo-diario') return this.resumoDiario();
  }

  private async enviarPendentes() {
    const pendentes = await this.prisma.alerta.findMany({
      where: { enviadoEm: null, enviarApos: { lte: new Date() } },
      select: { id: true },
      take: 500,
    });
    for (const { id } of pendentes) await this.enviar(id);
    return { enviados: pendentes.length };
  }

  private async enviar(alertaId: string) {
    const alerta = await this.prisma.alerta.findUnique({
      where: { id: alertaId },
      include: { usuario: { include: { canais: { where: { ativo: true } } } } },
    });
    if (!alerta || alerta.enviadoEm) return;

    const { usuario } = alerta;
    const preferencias = usuario.preferenciasAlerta as Partial<Record<TipoAlerta, TipoCanal[]>>;
    const escolhidos = preferencias[alerta.tipo as TipoAlerta] ??
      TIPOS_ALERTA[alerta.tipo as TipoAlerta]?.canais ?? ['email'];
    const destinos = [
      { canal: 'email' as const, destino: usuario.email, id: null as string | null },
      ...usuario.canais.map((c) => ({ canal: c.tipo, destino: c.destino, id: c.id })),
    ].filter((d) => this.canais.disponivel(d.canal));

    // Críticos vão por pelo menos dois canais: completa com os outros disponíveis.
    const critico = alerta.prioridade === 'critica';
    const ordenados = [
      ...destinos.filter((d) => escolhidos.includes(d.canal)),
      ...(critico ? destinos.filter((d) => !escolhidos.includes(d.canal)) : []),
    ];

    const anteriores = alerta.entregas as unknown as Entrega[];
    const entregues = new Set(alerta.canaisEntregues as TipoCanal[]);
    const novas: Entrega[] = [];
    const minimo = critico ? 2 : 1;
    const tentativa = Math.max(0, ...anteriores.map((e) => e.tentativa)) + 1;

    for (const d of ordenados) {
      if (entregues.has(d.canal) && d.canal !== 'push') continue;
      if (entregues.size >= minimo && !escolhidos.includes(d.canal)) break;
      try {
        await this.canais.enviar(d.canal, d.destino, {
          titulo: alerta.titulo,
          texto: alerta.mensagem,
          url: alerta.url,
        });
        entregues.add(d.canal);
        novas.push({ canal: d.canal, ok: true, em: new Date().toISOString(), tentativa });
      } catch (erro) {
        novas.push({
          canal: d.canal,
          ok: false,
          erro: String(erro),
          em: new Date().toISOString(),
          tentativa,
        });
        if (erro instanceof DestinoInvalido && d.id)
          await this.prisma.canalUsuario.update({ where: { id: d.id }, data: { ativo: false } });
      }
    }

    const concluido = entregues.size >= minimo || tentativa >= MAX_TENTATIVAS || !ordenados.length;
    await this.prisma.alerta.update({
      where: { id: alerta.id },
      data: {
        canaisEntregues: [...entregues],
        entregas: [...anteriores, ...novas] as never,
        enviadoEm: concluido ? new Date() : null,
      },
    });
    if (!concluido)
      this.logger.warn(
        `Alerta ${alerta.id} entregue em ${entregues.size} canal(is); nova tentativa em 5 min`,
      );
  }

  /** 19h: resumo por e-mail com concursos novos e tudo que mudou no dia. */
  private async resumoDiario() {
    if (!this.canais.disponivel('email')) return;
    const desde = new Date(Date.now() - 86_400_000);
    const usuarios = await this.prisma.usuario.findMany({
      where: {
        alertas: {
          some: { OR: [{ tipo: 'concurso_novo', enviadoEm: null }, { criadoEm: { gte: desde } }] },
        },
      },
      include: {
        alertas: {
          where: { OR: [{ tipo: 'concurso_novo', enviadoEm: null }, { criadoEm: { gte: desde } }] },
          orderBy: { criadoEm: 'asc' },
        },
      },
    });

    for (const usuario of usuarios) {
      const preferencias = usuario.preferenciasAlerta as Partial<Record<string, TipoCanal[]>>;
      const querResumo = (preferencias.concurso_novo ?? ['email']).includes('email');
      const novos = usuario.alertas.filter((a) => a.tipo === 'concurso_novo');
      const outros = usuario.alertas.filter((a) => a.tipo !== 'concurso_novo');
      if (querResumo && (novos.length || outros.length)) {
        const linhas = [
          novos.length ? `Concursos novos para o seu perfil (${novos.length}):` : '',
          ...novos.map((a) => `- ${a.titulo}: ${a.mensagem}`),
          outros.length ? `\nO que mudou nos seus concursos (${outros.length}):` : '',
          ...outros.map((a) => `- ${a.titulo}`),
        ].filter(Boolean);
        await this.canais
          .enviar('email', usuario.email, {
            titulo: 'Seu resumo do dia - Radar do Concurseiro',
            texto: linhas.join('\n'),
            url: '/quadro',
          })
          .catch((erro) => this.logger.error(`Resumo de ${usuario.id}: ${erro}`));
      }
      await this.prisma.alerta.updateMany({
        where: { id: { in: novos.map((a) => a.id) } },
        data: { enviadoEm: new Date(), canaisEntregues: querResumo ? ['email'] : [] },
      });
    }
    return { usuarios: usuarios.length };
  }
}
