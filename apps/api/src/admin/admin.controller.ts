import { getQueueToken, InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { esquemaExtracao, esquemaMesclarConcursos, esquemaRevisarAto } from '@radar/shared';
import { ModuleRef } from '@nestjs/core';
import type { Queue } from 'bullmq';
import { z } from 'zod';
import { SomenteAdmin } from '../auth/decoradores.js';
import {
  FILA_PROCESSAMENTO,
  FILAS_MONITORADAS,
  PRISMA,
  type Prisma,
} from '../infra/infra.module.js';

const id = { schema: z.uuid() };

/** Painel interno: revisão do que a IA extraiu e saúde das fontes (F9, seção 15). */
@SomenteAdmin()
@Controller('admin')
export class AdminController {
  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    @InjectQueue(FILA_PROCESSAMENTO) private readonly processamento: Queue,
    private readonly modulos: ModuleRef,
  ) {}

  /** Fila de itens com confiança baixa ou média. */
  @Get('revisao')
  async revisao(
    @Query('pagina', { schema: z.coerce.number().int().min(1).default(1) }) pagina: number,
  ) {
    const where = { revisao: 'pendente' as const };
    const [total, itens] = await Promise.all([
      this.prisma.ato.count({ where }),
      this.prisma.ato.findMany({
        where,
        select: {
          id: true,
          titulo: true,
          orgaoTexto: true,
          texto: true,
          url: true,
          categorias: true,
          confianca: true,
          extracaoJson: true,
          criadoEm: true,
          documento: { select: { fonteId: true, dataEdicao: true, urlOrigem: true } },
        },
        orderBy: { criadoEm: 'asc' },
        skip: (pagina - 1) * 20,
        take: 20,
      }),
    ]);
    return { total, itens };
  }

  @Patch('atos/:id')
  async revisar(
    @Param('id', id) atoId: string,
    @Body({ schema: esquemaRevisarAto }) dados: z.infer<typeof esquemaRevisarAto>,
  ) {
    if (dados.acao === 'descartar') {
      await this.prisma.ato.update({ where: { id: atoId }, data: { revisao: 'descartado' } });
      return { revisao: 'descartado' };
    }

    let extracaoJson: object | undefined;
    if (dados.acao === 'corrigir') {
      const resultado = esquemaExtracao.safeParse(dados.extracao);
      if (!resultado.success) throw new BadRequestException(resultado.error.issues);
      extracaoJson = resultado.data;
    } else {
      const ato = await this.prisma.ato.findUniqueOrThrow({ where: { id: atoId } });
      if (!esquemaExtracao.safeParse(ato.extracaoJson).success) {
        throw new BadRequestException(
          'O ato não tem extração válida: use "corrigir" informando os campos',
        );
      }
    }

    const revisao = dados.acao === 'corrigir' ? 'corrigido' : 'aprovado';
    await this.prisma.ato.update({ where: { id: atoId }, data: { revisao, extracaoJson } });
    // O worker liga o ato ao concurso e distribui o evento aos cartões.
    await this.processamento.add(
      'registrar-ato',
      { atoId },
      { jobId: `registrar-${atoId}-${Date.now()}` },
    );
    return { revisao };
  }

  @Get('concursos')
  concursos(@Query('busca') busca?: string) {
    return this.prisma.concurso.findMany({
      where: busca ? { orgao: { contains: busca, mode: 'insensitive' } } : undefined,
      select: {
        id: true,
        orgao: true,
        numeroEdital: true,
        ano: true,
        uf: true,
        status: true,
        slug: true,
        _count: { select: { eventos: true, inscricoes: true } },
      },
      orderBy: { criadoEm: 'desc' },
      take: 50,
    });
  }

  /** Mescla um concurso duplicado no destino: eventos, cargos e cartões passam para o destino. */
  @Post('concursos/:id/mesclar')
  async mesclar(
    @Param('id', id) origemId: string,
    @Body({ schema: esquemaMesclarConcursos })
    { destinoId }: z.infer<typeof esquemaMesclarConcursos>,
  ) {
    if (origemId === destinoId)
      throw new BadRequestException('Escolha outro concurso como destino');
    await this.prisma.$transaction([
      this.prisma.evento.updateMany({
        where: { concursoId: origemId },
        data: { concursoId: destinoId },
      }),
      this.prisma.cargo.updateMany({
        where: { concursoId: origemId },
        data: { concursoId: destinoId },
      }),
      this.prisma.inscricao.updateMany({
        where: { concursoId: origemId },
        data: { concursoId: destinoId },
      }),
      this.prisma.concurso.delete({ where: { id: origemId } }),
    ]);
    return { mesclado: true };
  }

  /** Por fonte e dia: edições, atos, quantos passaram no filtro e erros (últimos 14 dias). */
  @Get('saude-fontes')
  async saudeFontes() {
    const [fontes, porDia, ia] = await Promise.all([
      this.prisma.fonte.findMany(),
      this.prisma.$queryRaw<
        {
          fonte: string;
          dia: Date;
          edicoes: number;
          erros: number;
          atos: number;
          filtrados: number;
        }[]
      >`
        SELECT d.fonte_id AS fonte, d.data_edicao AS dia,
               count(DISTINCT d.id)::int AS edicoes,
               count(DISTINCT d.id) FILTER (WHERE d.status = 'erro')::int AS erros,
               count(a.id)::int AS atos,
               count(a.id) FILTER (WHERE a.passou_filtro)::int AS filtrados
        FROM documento d LEFT JOIN ato a ON a.documento_id = d.id
        WHERE d.data_edicao > current_date - 14
        GROUP BY 1, 2 ORDER BY 2 DESC, 1`,
      this.prisma.$queryRaw<
        {
          analisados: number;
          pendentes: number;
          corrigidos: number;
          tokens_entrada: number;
          tokens_saida: number;
        }[]
      >`
        SELECT count(*) FILTER (WHERE revisao IS NOT NULL)::int AS analisados,
               count(*) FILTER (WHERE revisao = 'pendente')::int AS pendentes,
               count(*) FILTER (WHERE revisao = 'corrigido')::int AS corrigidos,
               coalesce(sum((auditoria_ia->'uso'->>'input_tokens')::int), 0)::int AS tokens_entrada,
               coalesce(sum((auditoria_ia->'uso'->>'output_tokens')::int), 0)::int AS tokens_saida
        FROM ato WHERE created_at > now() - interval '1 day'`,
    ]);
    return { fontes, porDia, ia: ia[0] };
  }

  /** Situação das filas do BullMQ (pendentes, com falha, em execução). */
  @Get('filas')
  async filas() {
    return Promise.all(
      FILAS_MONITORADAS.map(async (nome) => {
        const fila = this.modulos.get<Queue>(getQueueToken(nome), { strict: false });
        return {
          nome,
          ...(await fila.getJobCounts('waiting', 'active', 'delayed', 'failed', 'completed')),
        };
      }),
    );
  }
}
